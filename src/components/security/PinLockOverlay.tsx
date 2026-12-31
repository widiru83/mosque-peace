import { useState, type FormEvent } from 'react';
import { KeyRound, Lock, AlertCircle } from 'lucide-react';
import { MosqueDomeBadge } from '../../theme/IslamicPattern';
import { verifyAndConsumeRecoveryCode, verifyPin } from '../../security/pinLockService';

interface PinLockOverlayProps {
  mosqueName: string;
  onUnlocked: () => void;
}

export function PinLockOverlay({ mosqueName, onUnlocked }: PinLockOverlayProps) {
  const [mode, setMode] = useState<'pin' | 'recovery'>('pin');
  const [pin, setPin] = useState('');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (mode === 'pin') {
        const ok = await verifyPin(pin);
        if (!ok) {
          setError('PIN salah. Silakan coba lagi atau gunakan Recovery Code.');
          return;
        }
        setPin('');
        onUnlocked();
      } else {
        const ok = await verifyAndConsumeRecoveryCode(recoveryCode);
        if (!ok) {
          setError('Recovery Code tidak cocok.');
          return;
        }
        setRecoveryCode('');
        onUnlocked();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="fixed inset-0 z-50 bg-[#FAF8F3] text-[#1C2421] flex items-center justify-center p-4">
      <section className="w-full max-w-sm rounded-2xl border border-[#B68D40]/50 bg-white p-6 sm:p-7 shadow-lg space-y-5">
        <div className="flex flex-col items-center text-center">
          <MosqueDomeBadge className="h-12 w-12" />
          <p className="mt-3 text-xs font-semibold uppercase tracking-wider text-[#7E5E22]">
            Aplikasi Terkunci
          </p>
          <h1 className="mt-1 text-lg font-bold text-[#1C2421]">{mosqueName}</h1>
          <p className="mt-1 text-xs text-[#53605B]">
            {mode === 'pin'
              ? 'Masukkan PIN 6 digit untuk membuka data masjid.'
              : 'Masukkan Recovery Code sekali pakai untuk membuka & mereset PIN.'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'pin' ? (
            <div>
              <label htmlFor="unlock-pin" className="sr-only">
                PIN 6 Digit
              </label>
              <input
                id="unlock-pin"
                type="password"
                inputMode="numeric"
                maxLength={6}
                autoFocus
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="••••••"
                className="w-full rounded-xl border border-[#E3DDD0] bg-[#FAF8F3] px-4 py-3 text-center text-xl font-bold tracking-[0.5em] text-[#1C2421] focus:border-[#0F5C4C] focus:outline-none"
              />
            </div>
          ) : (
            <div>
              <label htmlFor="unlock-recovery" className="sr-only">
                Recovery Code
              </label>
              <input
                id="unlock-recovery"
                type="text"
                autoFocus
                value={recoveryCode}
                onChange={(e) => setRecoveryCode(e.target.value.toUpperCase())}
                placeholder="MP-XXXX-XXXX-XXXX"
                className="w-full rounded-xl border border-[#E3DDD0] bg-[#FAF8F3] px-4 py-3 text-center font-mono text-sm font-bold text-[#1C2421] focus:border-[#0F5C4C] focus:outline-none"
              />
            </div>
          )}

          {error && (
            <div role="alert" className="flex items-start gap-2 rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-800">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={busy || (mode === 'pin' ? pin.length !== 6 : !recoveryCode.trim())}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F5C4C] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0B493C] disabled:opacity-50 cursor-pointer"
          >
            {mode === 'pin' ? (
              <Lock className="h-4 w-4" aria-hidden="true" />
            ) : (
              <KeyRound className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{busy ? 'Memeriksa...' : 'Buka Kunci'}</span>
          </button>
        </form>

        <div className="text-center">
          <button
            type="button"
            onClick={() => {
              setError(null);
              setMode((m) => (m === 'pin' ? 'recovery' : 'pin'));
            }}
            className="text-xs font-semibold text-[#7E5E22] hover:underline cursor-pointer"
          >
            {mode === 'pin' ? 'Lupa PIN? Gunakan Recovery Code' : 'Kembali ke input PIN'}
          </button>
        </div>
      </section>
    </main>
  );
}
