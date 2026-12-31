import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Search,
  ArrowRight,
  PlusCircle,
  ArrowLeftRight,
  CalendarHeart,
  Users,
  BookOpenText,
  FileText,
  X,
} from 'lucide-react';
import { db } from '../../db/database';
import { PRIMARY_NAV_ITEMS } from '../layout/navConfig';
import { formatRupiah } from '../../theme/tokens';

interface SpotlightModalProps {
  open: boolean;
  onClose: () => void;
}

interface SpotlightItem {
  id: string;
  group: 'Aksi Cepat' | 'Halaman' | 'Transaksi' | 'Kegiatan' | 'Pengurus';
  title: string;
  subtitle: string;
  to: string;
  kind: 'action' | 'nav' | 'tx' | 'activity' | 'member';
}

export function SpotlightModal({ open, onClose }: SpotlightModalProps) {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const transactions = useLiveQuery(
    () => db.transactions.orderBy('date').reverse().limit(60).toArray(),
    [],
    [],
  );
  const activities = useLiveQuery(() => db.activities.toArray(), [], []);
  const members = useLiveQuery(() => db.committeeMembers.toArray(), [], []);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 10);
    }
  }, [open]);

  const items = useMemo<SpotlightItem[]>(() => {
    const q = query.trim().toLowerCase();

    const quickActions: SpotlightItem[] = [
      {
        id: 'act-infaq',
        group: 'Aksi Cepat',
        title: 'Catat Infaq / Pemasukan',
        subtitle: 'Buka form pemasukan kas masjid',
        to: '/catat?type=income',
        kind: 'action',
      },
      {
        id: 'act-expense',
        group: 'Aksi Cepat',
        title: 'Catat Pengeluaran',
        subtitle: 'Buka form pengeluaran & lampiran nota',
        to: '/catat?type=expense',
        kind: 'action',
      },
      {
        id: 'act-transfer',
        group: 'Aksi Cepat',
        title: 'Catat Mutasi Antar-Akun',
        subtitle: 'Pindah dana Tunai ↔ Bank ↔ QRIS tanpa double counting',
        to: '/catat?type=transfer',
        kind: 'action',
      },
      {
        id: 'act-jumat',
        group: 'Aksi Cepat',
        title: 'Buat Laporan Jumat',
        subtitle: 'Buka generator laporan WhatsApp & PDF pekanan Jumat–Kamis',
        to: '/laporan?preset=weekly_jumat',
        kind: 'action',
      },
    ];

    const navItems: SpotlightItem[] = PRIMARY_NAV_ITEMS.map((nav) => ({
      id: `nav-${nav.to}`,
      group: 'Halaman',
      title: nav.label,
      subtitle: `Pindah ke halaman ${nav.label}`,
      to: nav.to,
      kind: 'nav',
    }));

    const txItems: SpotlightItem[] = transactions
      .filter((t) => !t.deletedAt)
      .map((t) => ({
        id: `tx-${t.id}`,
        group: 'Transaksi',
        title: `${t.category} • ${formatRupiah(t.amount)}`,
        subtitle: `${t.date} • ${t.receiptNumber} • ${t.status === 'void' ? 'VOID' : t.type}`,
        to: '/transaksi',
        kind: 'tx',
      }));

    const activityItems: SpotlightItem[] = activities
      .filter((a) => !a.deletedAt)
      .map((a) => {
        const timePart = a.startTime ? ` • ${a.startTime}` : '';
        const locPart = a.location ? ` • ${a.location}` : '';
        return {
          id: `actv-${a.id}`,
          group: 'Kegiatan',
          title: a.title,
          subtitle: `${a.type === 'routine' ? 'Rutin' : 'Event Khusus'} • ${a.startDate}${timePart}${locPart}`,
          to: `/kegiatan?activityId=${a.id}`,
          kind: 'activity',
        };
      });

    const memberItems: SpotlightItem[] = members
      .filter((m) => !m.deletedAt)
      .map((m) => ({
        id: `mem-${m.id}`,
        group: 'Pengurus',
        title: m.name,
        subtitle: `${m.role}${m.isSigner ? ' • Penandatangan' : ''}`,
        to: '/pengaturan',
        kind: 'member',
      }));

    const all = [...quickActions, ...navItems, ...txItems, ...activityItems, ...memberItems];
    if (!q) {
      return [...quickActions, ...navItems].slice(0, 10);
    }

    return all
      .filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          item.subtitle.toLowerCase().includes(q) ||
          item.group.toLowerCase().includes(q),
      )
      .slice(0, 14);
  }, [query, transactions, activities, members]);

  useEffect(() => {
    setActiveIndex(0);
  }, [items.length, query]);

  if (!open) return null;

  function selectItem(item: SpotlightItem) {
    onClose();
    navigate(item.to);
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (items.length ? (prev + 1) % items.length : 0));
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (items.length ? (prev - 1 + items.length) % items.length : 0));
      return;
    }
    if (e.key === 'Enter' && items[activeIndex]) {
      e.preventDefault();
      selectItem(items[activeIndex]);
    }
  }

  function renderIcon(kind: SpotlightItem['kind'], id: string) {
    if (id === 'act-transfer') return <ArrowLeftRight className="h-4 w-4 text-[#1565C0]" />;
    if (id === 'act-jumat') return <FileText className="h-4 w-4 text-[#1565C0]" />;
    if (kind === 'action') return <PlusCircle className="h-4 w-4 text-[#1565C0]" />;
    if (kind === 'tx') return <BookOpenText className="h-4 w-4 text-[#1565C0]" />;
    if (kind === 'activity') return <CalendarHeart className="h-4 w-4 text-[#1565C0]" />;
    if (kind === 'member') return <Users className="h-4 w-4 text-[#1565C0]" />;
    return <ArrowRight className="h-4 w-4 text-[#1565C0]" />;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Pencarian Cepat Spotlight"
      className="fixed inset-0 z-50 flex items-start justify-center bg-[#1E293B]/45 backdrop-blur-xs p-4 pt-16 sm:pt-24"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-xl border border-[#1976D2]/45 bg-[#F6F8FB] shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-[#D5DCE4] bg-white px-4 py-3.5">
          <Search className="h-4 w-4 text-[#1565C0] shrink-0" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Cari transaksi, kegiatan, pengurus, atau aksi cepat..."
            className="flex-1 bg-transparent text-sm text-[#1E293B] placeholder:text-[#5B6B7C]/70 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Spotlight"
            className="rounded-lg p-1 text-[#5B6B7C] hover:bg-[#ECEFF4] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <ul className="max-h-80 overflow-y-auto divide-y divide-[#D5DCE4]/60 p-2 space-y-0.5">
          {items.length === 0 ? (
            <li className="px-4 py-8 text-center text-sm text-[#5B6B7C]">
              Tidak ditemukan hasil untuk "{query}".
            </li>
          ) : (
            items.map((item, idx) => {
              const isActive = idx === activeIndex;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => selectItem(item)}
                    onMouseEnter={() => setActiveIndex(idx)}
                    className={`w-full flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition-colors cursor-pointer ${
                      isActive ? 'bg-[#1565C0] text-white' : 'hover:bg-[#ECEFF4] text-[#1E293B]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                          isActive ? 'bg-white/15 text-white' : 'bg-white border border-[#D5DCE4]'
                        }`}
                      >
                        {renderIcon(item.kind, item.id)}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">{item.title}</p>
                        <p
                          className={`truncate text-xs ${
                            isActive ? 'text-white/80' : 'text-[#5B6B7C]'
                          }`}
                        >
                          {item.subtitle}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                        isActive
                          ? 'bg-white/15 text-white'
                          : 'bg-[#ECEFF4] text-[#1565C0] border border-[#D5DCE4]'
                      }`}
                    >
                      {item.group}
                    </span>
                  </button>
                </li>
              );
            })
          )}
        </ul>

        <div className="flex items-center justify-between border-t border-[#D5DCE4] bg-[#ECEFF4] px-4 py-2 text-[11px] text-[#5B6B7C]">
          <span>Navigasi: ↑ ↓ • Pilih: Enter • Tutup: Esc</span>
          <span className="font-mono text-[#1565C0]">⌘K / Ctrl+K</span>
        </div>
      </div>
    </div>
  );
}
