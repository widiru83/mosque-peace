export const THEME_COLORS = {
  bgPrimary: '#FAF8F3', // Warm Marble White
  bgSecondary: '#F2EFE9', // Soft Travertine
  surfaceCard: '#FFFFFF',
  accentEmerald: '#0F5C4C', // Nabawi Emerald
  accentEmeraldHover: '#0B493C',
  accentGold: '#B68D40', // Haramain Gold (decorative/border/icons)
  accentGoldText: '#7E5E22', // WCAG AA high-contrast gold text on light bg
  textPrimary: '#1C2421',
  textMuted: '#53605B',
  borderSubtle: '#E3DDD0',
} as const;

export function formatRupiah(amount: number): string {
  const safeInt = Math.trunc(amount);
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(safeInt);
}
