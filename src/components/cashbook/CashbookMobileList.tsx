import { useEffect, useMemo, useState } from 'react';
import { ArrowUp, Paperclip } from 'lucide-react';
import type { Transaction } from '../../types/domain';
import { formatRupiah } from '../../theme/tokens';
import { formatIndonesianDateFull } from '../../utils/invitationText';

interface CashbookMobileListProps {
  items: Transaction[];
  totalFilteredCount: number;
  fundMap: Map<string, string>;
  accountMap: Map<string, string>;
  receiptTxIds: Set<string>;
  onSelectTransaction: (tx: Transaction) => void;
  onLoadMore: () => void;
  onShowAll: () => void;
}

export function CashbookMobileList({
  items,
  totalFilteredCount,
  fundMap,
  accountMap,
  receiptTxIds,
  onSelectTransaction,
  onLoadMore,
  onShowAll,
}: CashbookMobileListProps) {
  const [showScrollTop, setShowScrollTop] = useState(false);

  useEffect(() => {
    const onScroll = () => setShowScrollTop(window.scrollY > 420);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const groupedByDate = useMemo(() => {
    const groups: { date: string; label: string; net: number; rows: Transaction[] }[] = [];
    const map = new Map<string, { date: string; label: string; net: number; rows: Transaction[] }>();

    for (const tx of items) {
      let g = map.get(tx.date);
      if (!g) {
        g = {
          date: tx.date,
          label: formatIndonesianDateFull(tx.date),
          net: 0,
          rows: [],
        };
        map.set(tx.date, g);
        groups.push(g);
      }
      g.rows.push(tx);
      if (tx.status !== 'void') {
        if (tx.type === 'income') g.net += tx.amount;
        else if (tx.type === 'expense') g.net -= tx.amount;
      }
    }
    return groups;
  }, [items]);

  const remaining = Math.max(0, totalFilteredCount - items.length);

  return (
    <div className="space-y-4">
      {groupedByDate.map((group) => (
        <section key={group.date} className="space-y-2">
          <div className="sticky top-13 z-10 rounded-lg bg-[#F2EFE9] border border-[#D5DCE4] px-3 py-1.5 flex items-center justify-between text-xs">
            <span className="font-bold text-[#1C2421]">{group.label}</span>
            <span
              className={`font-bold tabular-nums ${
                group.net >= 0 ? 'text-[#0F5C4C]' : 'text-red-700'
              }`}
            >
              {group.net >= 0 ? '+' : ''}
              {formatRupiah(group.net)}
            </span>
          </div>

          <div className="space-y-2">
            {group.rows.map((tx) => {
              const isVoid = tx.status === 'void';
              const hasReceipt = receiptTxIds.has(tx.id);
              return (
                <button
                  key={tx.id}
                  type="button"
                  onClick={() => onSelectTransaction(tx)}
                  className={`w-full text-left rounded-xl border border-[#D5DCE4] bg-white p-3.5 shadow-2xs transition-opacity cursor-pointer ${
                    isVoid ? 'opacity-60' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <p className="text-sm font-semibold text-[#1C2421] truncate">{tx.category}</p>
                      {tx.notes && (
                        <p className="text-xs text-[#5B6B7C] truncate">{tx.notes}</p>
                      )}
                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        <span className="rounded bg-[#FAF8F3] border border-[#D5DCE4] px-1.5 py-0.5 text-[10px] font-medium text-[#5B6B7C]">
                          {tx.type === 'transfer'
                            ? `${accountMap.get(tx.accountId) ?? '-'} → ${accountMap.get(tx.toAccountId ?? '') ?? '-'}`
                            : `${fundMap.get(tx.fundId) ?? '-'} • ${accountMap.get(tx.accountId) ?? '-'}`}
                        </span>
                        {tx.type === 'transfer' && (
                          <span className="rounded bg-[#B68D40]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#7E5E22]">
                            Mutasi
                          </span>
                        )}
                        {isVoid && (
                          <span className="rounded bg-red-100 px-1.5 py-0.5 text-[10px] font-bold text-red-800">
                            VOID
                          </span>
                        )}
                        {hasReceipt && (
                          <Paperclip className="h-3 w-3 text-[#0F5C4C]" aria-label="Ada lampiran nota" />
                        )}
                      </div>
                    </div>

                    <span
                      className={`shrink-0 text-sm font-bold tabular-nums ${
                        isVoid
                          ? 'line-through text-[#5B6B7C]'
                          : tx.type === 'income'
                            ? 'text-[#0F5C4C]'
                            : tx.type === 'expense'
                              ? 'text-red-700'
                              : 'text-[#7E5E22]'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : tx.type === 'expense' ? '-' : ''}
                      {formatRupiah(tx.amount)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      ))}

      {/* Progressive Load More Controls */}
      <div className="pt-2 space-y-2 text-center">
        <p className="text-xs text-[#5B6B7C] tabular-nums">
          Menampilkan <strong>{items.length}</strong> dari <strong>{totalFilteredCount}</strong> transaksi
        </p>

        {remaining > 0 && (
          <div className="flex flex-col sm:flex-row gap-2">
            <button
              type="button"
              onClick={onLoadMore}
              className="w-full rounded-xl bg-[#0F5C4C] py-3 text-xs font-semibold text-white hover:bg-[#0B493C] cursor-pointer"
            >
              Muat 20 Berikutnya ({remaining} tersisa)
            </button>
            {remaining <= 100 && (
              <button
                type="button"
                onClick={onShowAll}
                className="w-full sm:w-auto rounded-xl border border-[#D5DCE4] bg-white px-4 py-3 text-xs font-semibold text-[#1C2421] cursor-pointer"
              >
                Tampilkan Semua
              </button>
            )}
          </div>
        )}
      </div>

      {showScrollTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="Ke Atas"
          className="fixed bottom-22 right-4 z-30 inline-flex items-center gap-1 rounded-full bg-[#0F5C4C] text-white px-3.5 py-2 text-xs font-semibold shadow-lg border border-white/25 cursor-pointer"
        >
          <ArrowUp className="h-3.5 w-3.5" />
          <span>Ke Atas</span>
        </button>
      )}
    </div>
  );
}
