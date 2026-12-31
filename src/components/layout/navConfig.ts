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
  group: 'Utama' | 'Pelaporan & Dana' | 'Sistem';
  icon: LucideIcon;
}

export const PRIMARY_NAV_ITEMS: NavItem[] = [
  {
    to: '/',
    label: 'Beranda',
    shortLabel: 'Beranda',
    group: 'Utama',
    icon: LayoutDashboard,
  },
  {
    to: '/transaksi',
    label: 'Buku Kas',
    shortLabel: 'Kas',
    group: 'Utama',
    icon: BookOpenText,
  },
  {
    to: '/kegiatan',
    label: 'Kegiatan & RAB',
    shortLabel: 'Kegiatan',
    group: 'Utama',
    icon: CalendarHeart,
  },
  {
    to: '/laporan',
    label: 'Laporan WA & PDF',
    shortLabel: 'Laporan',
    group: 'Pelaporan & Dana',
    icon: FileBarChart2,
  },
  {
    to: '/dana',
    label: 'Kantong Dana',
    shortLabel: 'Dana',
    group: 'Pelaporan & Dana',
    icon: WalletCards,
  },
  {
    to: '/backup',
    label: 'Backup & Sync',
    shortLabel: 'Backup',
    group: 'Sistem',
    icon: CloudCog,
  },
  {
    to: '/panduan',
    label: 'Panduan (ID/EN)',
    shortLabel: 'Panduan',
    group: 'Sistem',
    icon: BookOpen,
  },
  {
    to: '/pengaturan',
    label: 'Profil & DKM',
    shortLabel: 'Profil',
    group: 'Sistem',
    icon: Settings,
  },
];

export const NAV_GROUPS: NavItem['group'][] = ['Utama', 'Pelaporan & Dana', 'Sistem'];
