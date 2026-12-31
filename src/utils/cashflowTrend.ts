import type { Transaction } from '../types/domain';
import { addDaysIso, parseIsoDate, toIsoDate } from './calendarRecurrence';

export type TrendPreset = '4w' | '8w' | '3m' | '6m' | '12m' | 'custom';
export type TrendGranularity = 'day' | 'week' | 'month';
export type TrendGranularityChoice = 'auto' | TrendGranularity;
export type WeekCycleMode = 'fri_thu' | 'mon_sun';

const WEEK_CYCLE_KEY = 'mosque_peace_trend_week_cycle_v1';

const ID_MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
] as const;

export interface TrendBucket {
  key: string;
  label: string;
  detailLabel: string;
  startDate: string;
  endDate: string;
  income: number;
  expense: number;
  net: number;
}

export interface CashflowTrendResult {
  granularity: TrendGranularity;
  buckets: TrendBucket[];
  totalIncome: number;
  totalExpense: number;
  totalNet: number;
  averageIncome: number;
  averageExpense: number;
  averageNet: number;
  hasAnyData: boolean;
  rangeStart: string;
  rangeEnd: string;
}

export function loadWeekCyclePreference(): WeekCycleMode {
  try {
    return window.localStorage.getItem(WEEK_CYCLE_KEY) === 'mon_sun' ? 'mon_sun' : 'fri_thu';
  } catch {
    return 'fri_thu';
  }
}

export function saveWeekCyclePreference(mode: WeekCycleMode): void {
  try {
    window.localStorage.setItem(WEEK_CYCLE_KEY, mode);
  } catch {
    // ignore
  }
}

export function formatCompactRupiahId(value: number): string {
  const sign = value < 0 ? '-' : '';
  const abs = Math.abs(Math.trunc(value));
  if (abs === 0) return 'Rp 0';
  if (abs >= 1_000_000_000) {
    const m = (abs / 1_000_000_000).toFixed(abs % 1_000_000_000 === 0 ? 0 : 1).replace('.', ',');
    return `${sign}Rp ${m} M`;
  }
  if (abs >= 1_000_000) {
    const jt = (abs / 1_000_000).toFixed(abs % 1_000_000 === 0 ? 0 : 1).replace('.', ',');
    return `${sign}Rp ${jt} jt`;
  }
  if (abs >= 1_000) {
    const rb = Math.round(abs / 1_000);
    return `${sign}Rp ${rb} rb`;
  }
  return `${sign}Rp ${abs}`;
}

function getWeekStart(isoDate: string, cycle: WeekCycleMode): string {
  const d = parseIsoDate(isoDate);
  const utcDay = d.getUTCDay(); // 0=Sun .. 5=Fri .. 6=Sat
  const startDay = cycle === 'fri_thu' ? 5 : 1;
  const diff = (utcDay - startDay + 7) % 7;
  d.setUTCDate(d.getUTCDate() - diff);
  return toIsoDate(d);
}

function formatWeekLabel(startIso: string, endIso: string): { short: string; detail: string } {
  const s = parseIsoDate(startIso);
  const e = parseIsoDate(endIso);
  const sD = s.getUTCDate();
  const eD = e.getUTCDate();
  const sM = ID_MONTHS_SHORT[s.getUTCMonth()];
  const eM = ID_MONTHS_SHORT[e.getUTCMonth()];
  const sY = s.getUTCFullYear();
  const eY = e.getUTCFullYear();

  const short = sM === eM ? `${sD}–${eD} ${eM}` : `${sD} ${sM}–${eD} ${eM}`;
  const detail =
    sY === eY
      ? `${sD} ${sM} – ${eD} ${eM} ${eY}`
      : `${sD} ${sM} ${sY} – ${eD} ${eM} ${eY}`;

  return { short, detail };
}

function formatMonthLabel(year: number, monthIdx0: number, includeYear: boolean): {
  short: string;
  detail: string;
} {
  const m = ID_MONTHS_SHORT[monthIdx0];
  const short = includeYear ? `${m} '${String(year).slice(2)}` : m;
  return { short, detail: `${m} ${year}` };
}

export function resolveTrendGranularity(
  preset: TrendPreset,
  rangeStart: string,
  rangeEnd: string,
  customChoice: TrendGranularityChoice = 'auto',
): TrendGranularity {
  if (preset === '4w' || preset === '8w') return 'week';
  if (preset === '3m' || preset === '6m' || preset === '12m') return 'month';
  if (customChoice !== 'auto') return customChoice;

  const s = parseIsoDate(rangeStart).getTime();
  const e = parseIsoDate(rangeEnd).getTime();
  const days = Math.max(1, Math.round((e - s) / 86_400_000) + 1);
  if (days <= 14) return 'day';
  if (days <= 90) return 'week';
  return 'month';
}

export function computeCashflowTrend(params: {
  transactions: Transaction[];
  preset: TrendPreset;
  fundId: string; // 'all' | fundId
  weekCycle: WeekCycleMode;
  customStart?: string;
  customEnd?: string;
  customGranularity?: TrendGranularityChoice;
  todayIso?: string;
}): CashflowTrendResult {
  const {
    transactions,
    preset,
    fundId,
    weekCycle,
    customStart,
    customEnd,
    customGranularity = 'auto',
    todayIso = toIsoDate(new Date()),
  } = params;

  const buckets: TrendBucket[] = [];

  if (preset === '4w' || preset === '8w') {
    const count = preset === '4w' ? 4 : 8;
    const currentWeekStart = getWeekStart(todayIso, weekCycle);
    const firstWeekStart = addDaysIso(currentWeekStart, -(count - 1) * 7);
    for (let i = 0; i < count; i += 1) {
      const ws = addDaysIso(firstWeekStart, i * 7);
      const we = addDaysIso(ws, 6);
      const lbl = formatWeekLabel(ws, we);
      buckets.push({
        key: ws,
        label: lbl.short,
        detailLabel: lbl.detail,
        startDate: ws,
        endDate: we,
        income: 0,
        expense: 0,
        net: 0,
      });
    }
  } else if (preset === '3m' || preset === '6m' || preset === '12m') {
    const count = preset === '3m' ? 3 : preset === '6m' ? 6 : 12;
    const todayObj = parseIsoDate(todayIso);
    const startYear = todayObj.getUTCFullYear();
    const startMonth = todayObj.getUTCMonth() - (count - 1);

    let prevYear: number | null = null;
    for (let i = 0; i < count; i += 1) {
      const d = new Date(Date.UTC(startYear, startMonth + i, 1));
      const y = d.getUTCFullYear();
      const m = d.getUTCMonth();
      const lastD = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
      const pad = (n: number) => String(n).padStart(2, '0');
      const ms = `${y}-${pad(m + 1)}-01`;
      const me = `${y}-${pad(m + 1)}-${pad(lastD)}`;
      const showYr = prevYear === null || prevYear !== y;
      prevYear = y;
      const lbl = formatMonthLabel(y, m, showYr);
      buckets.push({
        key: `${y}-${pad(m + 1)}`,
        label: lbl.short,
        detailLabel: lbl.detail,
        startDate: ms,
        endDate: me,
        income: 0,
        expense: 0,
        net: 0,
      });
    }
  } else {
    // Custom range
    const rStart = customStart && /^\d{4}-\d{2}-\d{2}$/.test(customStart)
      ? customStart
      : addDaysIso(todayIso, -29);
    const rEnd = customEnd && /^\d{4}-\d{2}-\d{2}$/.test(customEnd) && customEnd >= rStart
      ? customEnd
      : rStart > todayIso
        ? rStart
        : todayIso;

    const gran = resolveTrendGranularity('custom', rStart, rEnd, customGranularity);

    if (gran === 'day') {
      let cur = rStart;
      let guard = 0;
      while (cur <= rEnd && guard < 120) {
        guard += 1;
        const d = parseIsoDate(cur);
        const m = ID_MONTHS_SHORT[d.getUTCMonth()];
        const lbl = `${d.getUTCDate()} ${m}`;
        buckets.push({
          key: cur,
          label: lbl,
          detailLabel: `${lbl} ${d.getUTCFullYear()}`,
          startDate: cur,
          endDate: cur,
          income: 0,
          expense: 0,
          net: 0,
        });
        cur = addDaysIso(cur, 1);
      }
    } else if (gran === 'week') {
      let ws = getWeekStart(rStart, weekCycle);
      let guard = 0;
      while (ws <= rEnd && guard < 104) {
        guard += 1;
        const we = addDaysIso(ws, 6);
        const lbl = formatWeekLabel(ws, we);
        buckets.push({
          key: ws,
          label: lbl.short,
          detailLabel: lbl.detail,
          startDate: ws,
          endDate: we,
          income: 0,
          expense: 0,
          net: 0,
        });
        ws = addDaysIso(ws, 7);
      }
    } else {
      const sObj = parseIsoDate(rStart);
      const eObj = parseIsoDate(rEnd);
      let y = sObj.getUTCFullYear();
      let m = sObj.getUTCMonth();
      const endKey = `${eObj.getUTCFullYear()}-${String(eObj.getUTCMonth() + 1).padStart(2, '0')}`;
      let guard = 0;
      let prevYear: number | null = null;
      while (guard < 60) {
        guard += 1;
        const pad = (n: number) => String(n).padStart(2, '0');
        const key = `${y}-${pad(m + 1)}`;
        if (key > endKey) break;
        const lastD = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
        const showYr = prevYear === null || prevYear !== y;
        prevYear = y;
        const lbl = formatMonthLabel(y, m, showYr);
        buckets.push({
          key,
          label: lbl.short,
          detailLabel: lbl.detail,
          startDate: `${key}-01`,
          endDate: `${key}-${pad(lastD)}`,
          income: 0,
          expense: 0,
          net: 0,
        });
        m += 1;
        if (m > 11) {
          m = 0;
          y += 1;
        }
      }
    }
  }

  const rangeStart = buckets[0]?.startDate ?? todayIso;
  const rangeEnd = buckets[buckets.length - 1]?.endDate ?? todayIso;
  const granularity = resolveTrendGranularity(preset, rangeStart, rangeEnd, customGranularity);

  // Aggregate transactions strictly excluding transfer, void, and deletedAt
  for (const tx of transactions) {
    if (tx.deletedAt || tx.status === 'void' || tx.type === 'transfer') continue;
    if (fundId !== 'all' && tx.fundId !== fundId) continue;
    if (tx.date < rangeStart || tx.date > rangeEnd) continue;

    const bucket = buckets.find((b) => tx.date >= b.startDate && tx.date <= b.endDate);
    if (!bucket) continue;

    const amt = Math.trunc(tx.amount);
    if (tx.type === 'income') bucket.income += amt;
    else if (tx.type === 'expense') bucket.expense += amt;
  }

  let totalIncome = 0;
  let totalExpense = 0;
  let hasAnyData = false;
  for (const b of buckets) {
    b.net = b.income - b.expense;
    totalIncome += b.income;
    totalExpense += b.expense;
    if (b.income > 0 || b.expense > 0) hasAnyData = true;
  }

  const totalNet = totalIncome - totalExpense;
  const denom = Math.max(1, buckets.length);

  return {
    granularity,
    buckets,
    totalIncome,
    totalExpense,
    totalNet,
    averageIncome: Math.round(totalIncome / denom),
    averageExpense: Math.round(totalExpense / denom),
    averageNet: Math.round(totalNet / denom),
    hasAnyData,
    rangeStart,
    rangeEnd,
  };
}
