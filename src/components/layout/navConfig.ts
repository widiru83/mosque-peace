import {
  LayoutDashboard,
  BookOpenText,
  CalendarHeart,
  WalletCards,
  FileBarChart2,
  CloudCog,
  BookOpen,
  Settings,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  to: string;
  label: string;
  shortLabel: string;
  icon: LucideIcon;
}

export const PRIMARY_NAV_ITEMS: NavItem[] = [
  {
    to: '/',
    label: 'Beranda',
    shortLabel: 'Beranda',
    icon: LayoutDashboard,
  },
  {
    to: '/transaksi',
    label: 'Buku Kas',
    shortLabel: 'Kas',
    icon: BookOpenText,
  },
  {
    to: '/kegiatan',
    label: 'Kegiatan & RAB',
    shortLabel: 'Kegiatan',
    icon: CalendarHeart,
  },
  {
    to: '/laporan',
    label: 'Laporan WA & PDF',
    shortLabel: 'Laporan',
    icon: FileBarChart2,
  },
  {
    to: '/dana',
    label: 'Kantong Dana',
    shortLabel: 'Dana',
    icon: WalletCards,
  },
  {
    to: '/backup',
    label: 'Backup & Sync',
    shortLabel: 'Backup',
    icon: CloudCog,
  },
  {
    to: '/panduan',
    label: 'Panduan (ID/EN)',
    shortLabel: 'Panduan',
    icon: BookOpen,
  },
  {
    to: '/pengaturan',
    label: 'Profil & DKM',
    shortLabel: 'Profil',
    icon: Settings,
  },
];
