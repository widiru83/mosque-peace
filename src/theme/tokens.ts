export const THEME_COLORS = {
  bgPrimary: '#ECEFF4', // Sencha Modern Crisp Canvas
  bgSecondary: '#F6F8FB', // Toolbar & Panel Header
  surfaceCard: '#FFFFFF',
  accentPrimary: '#1565C0', // Sencha Ext JS Crisp Blue
  accentHover: '#0D47A1',
  accentSoft: '#E8F1FB',
  slateDark: '#25313E',
  textPrimary: '#1E293B',
  textMuted: '#5B6B7C',
  borderSubtle: '#D5DCE4',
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
