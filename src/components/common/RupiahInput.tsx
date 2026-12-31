import type { ChangeEvent } from 'react';

interface RupiahInputProps {
  id?: string;
  value: number;
  onChange: (value: number) => void;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  className?: string;
}

export function RupiahInput({
  id,
  value,
  onChange,
  placeholder = '0',
  disabled = false,
  required = false,
  className = '',
}: RupiahInputProps) {
  const formatted = value > 0 ? Math.trunc(value).toLocaleString('id-ID') : '';

  function handleChange(e: ChangeEvent<HTMLInputElement>) {
    const digitsOnly = e.target.value.replace(/\D/g, '');
    if (!digitsOnly) {
      onChange(0);
      return;
    }
    const parsed = Number.parseInt(digitsOnly, 10);
    onChange(Number.isFinite(parsed) && parsed >= 0 ? parsed : 0);
  }

  return (
    <div className={`relative flex items-center ${className}`}>
      <span className="pointer-events-none absolute left-3.5 text-sm font-semibold text-[#1565C0]">
        Rp
      </span>
      <input
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        value={formatted}
        onChange={handleChange}
        placeholder={placeholder}
        disabled={disabled}
        required={required}
        className="w-full rounded-xl border border-[#D5DCE4] bg-white pl-10 pr-3.5 py-2.5 text-sm font-semibold text-[#1E293B] tabular-nums placeholder:font-normal placeholder:text-[#5B6B7C]/60 focus:border-[#1565C0] focus:outline-none focus:ring-2 focus:ring-[#1565C0]/20 disabled:bg-[#ECEFF4] disabled:text-[#5B6B7C]"
      />
    </div>
  );
}
