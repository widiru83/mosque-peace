import type { Activity } from '../types/domain';

export interface CalendarOccurrence {
  occurrenceKey: string;
  activity: Activity;
  date: string; // YYYY-MM-DD (the day cell this occurrence falls on)
  isAllDay: boolean;
  startTime?: string;
  endTime?: string;
  isMultiDaySpan: boolean;
  spanStartDate: string;
  spanEndDate: string;
}

export function parseIsoDate(dateStr: string): Date {
  const clean = dateStr.slice(0, 10);
  const [y, m, d] = clean.split('-').map(Number);
  return new Date(Date.UTC(y || 2026, (m || 1) - 1, d || 1));
}

export function toIsoDate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysIso(dateStr: string, deltaDays: number): string {
  const d = parseIsoDate(dateStr);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return toIsoDate(d);
}

/**
 * Returns Monday-based week start (Senin) for a given YYYY-MM-DD date.
 */
export function getWeekStartMonday(dateStr: string): string {
  const d = parseIsoDate(dateStr);
  const day = d.getUTCDay(); // 0=Sun, 1=Mon...
  const diffToMonday = (day + 6) % 7;
  d.setUTCDate(d.getUTCDate() - diffToMonday);
  return toIsoDate(d);
}

export function getMonthGridRange(year: number, monthIndex0: number): {
  monthStart: string;
  monthEnd: string;
  gridStart: string;
  gridEnd: string;
} {
  const first = new Date(Date.UTC(year, monthIndex0, 1));
  const last = new Date(Date.UTC(year, monthIndex0 + 1, 0));
  const monthStart = toIsoDate(first);
  const monthEnd = toIsoDate(last);
  const gridStart = getWeekStartMonday(monthStart);
  // Always 42 cells (6 weeks) or up to Sunday of last week
  const lastWeekStart = getWeekStartMonday(monthEnd);
  const gridEnd = addDaysIso(lastWeekStart, 6);
  return { monthStart, monthEnd, gridStart, gridEnd };
}

/**
 * Projects activities (both recurring Routine and single/multi-day Special Events)
 * into a visible [rangeStart, rangeEnd] calendar window without duplicating IndexedDB records.
 */
export function projectActivitiesToRange(
  activities: Activity[],
  rangeStart: string,
  rangeEnd: string,
): CalendarOccurrence[] {
  const results: CalendarOccurrence[] = [];

  for (const act of activities) {
    if (act.deletedAt) continue;
    const baseStart = (act.startDate || rangeStart).slice(0, 10);
    const isAllDay = act.isAllDay ?? (!act.startTime && !act.endTime);
    const rec = act.recurrence;

    if (rec && rec.frequency !== 'none') {
      const until = rec.untilDate?.slice(0, 10) || rangeEnd;
      const effectiveStart = baseStart > rangeStart ? baseStart : rangeStart;
      const effectiveEnd = until < rangeEnd ? until : rangeEnd;

      if (effectiveStart > effectiveEnd) continue;

      let cursor = effectiveStart;
      const baseDateObj = parseIsoDate(baseStart);
      const targetDays =
        rec.daysOfWeek && rec.daysOfWeek.length > 0
          ? rec.daysOfWeek
          : [baseDateObj.getUTCDay()];
      const targetDayOfMonth = rec.dayOfMonth ?? baseDateObj.getUTCDate();

      let safety = 0;
      while (cursor <= effectiveEnd && safety < 400) {
        safety += 1;
        const cDate = parseIsoDate(cursor);
        let matches = false;

        if (rec.frequency === 'daily') {
          matches = true;
        } else if (rec.frequency === 'weekly') {
          matches = targetDays.includes(cDate.getUTCDay());
        } else if (rec.frequency === 'monthly') {
          matches = cDate.getUTCDate() === targetDayOfMonth;
        }

        if (matches) {
          results.push({
            occurrenceKey: `${act.id}::${cursor}`,
            activity: act,
            date: cursor,
            isAllDay,
            startTime: act.startTime,
            endTime: act.endTime,
            isMultiDaySpan: false,
            spanStartDate: cursor,
            spanEndDate: cursor,
          });
        }
        cursor = addDaysIso(cursor, 1);
      }
      continue;
    }

    // Non-recurring: single-day or multi-day span
    const spanEnd = act.endDate ? act.endDate.slice(0, 10) : baseStart;
    const effectiveEndSpan = spanEnd >= baseStart ? spanEnd : baseStart;
    const isMultiDaySpan = effectiveEndSpan > baseStart;

    if (effectiveEndSpan < rangeStart || baseStart > rangeEnd) continue;

    const visStart = baseStart > rangeStart ? baseStart : rangeStart;
    const visEnd = effectiveEndSpan < rangeEnd ? effectiveEndSpan : rangeEnd;

    let cursor = visStart;
    let safety = 0;
    while (cursor <= visEnd && safety < 400) {
      safety += 1;
      results.push({
        occurrenceKey: `${act.id}::${cursor}`,
        activity: act,
        date: cursor,
        isAllDay: isMultiDaySpan ? true : isAllDay,
        startTime: isMultiDaySpan ? undefined : act.startTime,
        endTime: isMultiDaySpan ? undefined : act.endTime,
        isMultiDaySpan,
        spanStartDate: baseStart,
        spanEndDate: effectiveEndSpan,
      });
      cursor = addDaysIso(cursor, 1);
    }
  }

  // Sort by date, then all-day first, then startTime
  results.sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    if (a.isAllDay !== b.isAllDay) return a.isAllDay ? -1 : 1;
    return (a.startTime ?? '').localeCompare(b.startTime ?? '');
  });

  return results;
}

export function buildActivityIcsContent(activity: Activity, mosqueName?: string): string {
  const startClean = activity.startDate.slice(0, 10).replaceAll('-', '');
  const endBase = (activity.endDate || activity.startDate).slice(0, 10);
  const isAllDay = activity.isAllDay ?? (!activity.startTime && !activity.endTime);

  let dtStartLine: string;
  let dtEndLine: string;

  if (isAllDay || !activity.startTime) {
    const endExclusive = addDaysIso(endBase, 1).replaceAll('-', '');
    dtStartLine = `DTSTART;VALUE=DATE:${startClean}`;
    dtEndLine = `DTEND;VALUE=DATE:${endExclusive}`;
  } else {
    const sTime = activity.startTime.replace(':', '') + '00';
    const eTime = (activity.endTime || activity.startTime).replace(':', '') + '00';
    dtStartLine = `DTSTART:${startClean}T${sTime}`;
    dtEndLine = `DTEND:${endBase.replaceAll('-', '')}T${eTime}`;
  }

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Mosque Peace PWA//ID',
    'BEGIN:VEVENT',
    `UID:${activity.id}@mosque-peace`,
    dtStartLine,
    dtEndLine,
    `SUMMARY:${activity.title}`,
    activity.location || mosqueName
      ? `LOCATION:${activity.location || mosqueName}`
      : null,
    activity.description ? `DESCRIPTION:${activity.description.replace(/\n/g, '\\n')}` : null,
    'END:VEVENT',
    'END:VCALENDAR',
  ].filter(Boolean);

  return lines.join('\r\n');
}

export function downloadActivityIcs(activity: Activity, mosqueName?: string): void {
  const content = buildActivityIcsContent(activity, mosqueName);
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${activity.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
