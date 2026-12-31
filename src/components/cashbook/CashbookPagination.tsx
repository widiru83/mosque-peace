import { useState, type FormEvent } from 'react';

interface CashbookPaginationProps {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  onPageChange: (nextPage: number) => void;
  onPageSizeChange: (nextSize: number) => void;
}

export function buildPageNumbers(current: number, total: number): (number | 'ellipsis')[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages: (number | 'ellipsis')[] = [1];
  const left = Math.max(2, current - 1);
  const right = Math.min(total - 1, current + 1);

  if (left > 2) pages.push('ellipsis');
  for (let p = left; p <= right; p += 1) pages.push(p);
  if (right < total - 1) pages.push('ellipsis');
  pages.push(total);
  return pages;
}

export function CashbookPagination({
  page,
  pageSize,
  totalItems,
  totalPages,
  onPageChange,
  onPageSizeChange,
}: CashbookPaginationProps) {
  const [jumpInput, setJumpInput] = useState('');

  const startNum = totalItems === 0 ? 0 : (page - 1) * pageSize + 1;
  const endNum = Math.min(totalItems, page * pageSize);
  const pageButtons = buildPageNumbers(page, totalPages);

  function handleJump(e: FormEvent) {
    e.preventDefault();
    const target = Number.parseInt(jumpInput, 10);
    if (Number.isFinite(target) && target >= 1 && target <= totalPages) {
      onPageChange(target);
      setJumpInput('');
    }
  }

  return (
    <div className="bg-[#F6F8FB] border-t border-[#D5DCE4] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-[#5B6B7C]">
      <div className="flex items-center gap-3">
        <span className="tabular-nums">
          Menampilkan <strong className="text-[#1C2421]">{startNum}–{endNum}</strong> dari{' '}
          <strong className="text-[#1C2421]">{totalItems}</strong> transaksi
        </span>

        <label className="inline-flex items-center gap-1.5">
          <span>Baris:</span>
          <select
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            className="rounded-md border border-[#D5DCE4] bg-white px-2 py-1 text-xs font-semibold text-[#1C2421]"
          >
            <option value={25}>25</option>
            <option value={50}>50</option>
            <option value={100}>100</option>
          </select>
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-1">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(1)}
          className="rounded-md border border-[#D5DCE4] bg-white px-2 py-1 font-medium text-[#1C2421] disabled:opacity-40 cursor-pointer"
        >
          Pertama
        </button>
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="rounded-md border border-[#D5DCE4] bg-white px-2 py-1 font-medium text-[#1C2421] disabled:opacity-40 cursor-pointer"
        >
          Sebelumnya
        </button>

        {pageButtons.map((item, idx) =>
          item === 'ellipsis' ? (
            <span key={`el-${idx}`} className="px-1.5">
              …
            </span>
          ) : (
            <button
              key={item}
              type="button"
              onClick={() => onPageChange(item)}
              className={`min-w-[28px] rounded-md px-2 py-1 font-semibold tabular-nums cursor-pointer ${
                item === page
                  ? 'bg-[#0F5C4C] text-white'
                  : 'border border-[#D5DCE4] bg-white text-[#1C2421] hover:bg-[#F2EFE9]'
              }`}
            >
              {item}
            </button>
          ),
        )}

        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="rounded-md border border-[#D5DCE4] bg-white px-2 py-1 font-medium text-[#1C2421] disabled:opacity-40 cursor-pointer"
        >
          Berikutnya
        </button>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(totalPages)}
          className="rounded-md border border-[#D5DCE4] bg-white px-2 py-1 font-medium text-[#1C2421] disabled:opacity-40 cursor-pointer"
        >
          Terakhir
        </button>

        {totalPages > 5 && (
          <form onSubmit={handleJump} className="inline-flex items-center gap-1 ml-2">
            <span>Ke hal.</span>
            <input
              type="number"
              min={1}
              max={totalPages}
              value={jumpInput}
              onChange={(e) => setJumpInput(e.target.value)}
              className="w-12 rounded-md border border-[#D5DCE4] bg-white px-1.5 py-1 text-xs tabular-nums"
            />
          </form>
        )}
      </div>
    </div>
  );
}
