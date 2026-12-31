export interface GuideSection {
  title: string;
  items: string[];
}

export interface GuideCopy {
  eyebrow: string;
  title: string;
  description: string;
  sections: GuideSection[];
  transparencyTitle: string;
  transparencyBody: string;
}

export const USER_GUIDE_CONTENT: Record<'id' | 'en', GuideCopy> = {
  id: {
    eyebrow: 'Panduan Pengguna • Dwibahasa',
    title: 'Panduan Tata Kelola Mosque Peace',
    description:
      'Referensi ringkas untuk pengurus DKM dan bendahara masjid dalam mencatat kas, mengelola kegiatan, dan menyusun laporan amanah.',
    sections: [
      {
        title: '1. Alur Kerja Bendahara & Pemisahan Dana',
        items: [
          'Pemasukan (income): Menambah saldo Kantong Dana yang dipilih dan Akun Kas tujuan (Tunai, Bank, atau QRIS).',
          'Pengeluaran (expense): Mengurangi saldo Kantong Dana dan Akun Kas sumber. Lampirkan foto nota (maks. 5 MB) sebagai bukti audit.',
          'Mutasi Antar-Akun (transfer): Memindahkan dana antar Akun Kas (misal setor Kas Tunai ke Rekening Bank) TANPA menambah total pemasukan atau pengeluaran sehingga bebas double counting.',
          'Kantong Dana Terpisah: Pisahkan Kas Operasional, Dana Terikat/Pembangunan, dan Dana ZIS agar amanah jamaah tidak tercampur.',
        ],
      },
      {
        title: '2. Pembatalan (Void) & Tutup Buku (Kunci Periode)',
        items: [
          'Transaksi yang sudah dicatat tidak pernah dihapus permanen. Gunakan aksi Void dengan alasan wajib agar jejak audit tetap utuh.',
          'Transaksi berstatus void otomatis dikeluarkan dari perhitungan saldo dan laporan.',
          'Gunakan fitur Kunci Bulan setelah laporan bulanan diverifikasi. Bulan yang terkunci menolak penambahan, perubahan, atau void transaksi hingga dibuka kembali.',
        ],
      },
      {
        title: '3. Pencarian Cepat Spotlight (Cmd/Ctrl + K)',
        items: [
          'Tekan Cmd+K (Mac) atau Ctrl+K (Windows/Linux), atau ketuk ikon Cari di header untuk membuka Spotlight.',
          'Gunakan tombol panah ↑ ↓ dan Enter untuk melompat cepat ke transaksi, kegiatan, pengurus, atau aksi cepat seperti Catat Infaq dan Buat Laporan Jumat.',
        ],
      },
      {
        title: '4. Pelaporan WhatsApp & PDF Siap Cetak',
        items: [
          'Buka menu Laporan untuk memilih preset Pekanan Jumat (Jumat–Kamis), Bulanan, Per Event Khusus, atau rentang tanggal custom.',
          'Filter berdasarkan Kantong Dana agar laporan ZIS atau Pembangunan dapat dilaporkan secara terpisah.',
          'Teks WhatsApp dapat disalin 1-klik; Laporan PDF A4 otomatis mengecilkan (downscale) foto dokumentasi hingga lebar maks 1200px agar ringan di HP.',
        ],
      },
      {
        title: '5. Penyimpanan Lokal, Backup & Sync Google Drive',
        items: [
          'Seluruh data transaksi, profil, pengurus, dan foto tersimpan lokal di IndexedDB browser perangkat Anda.',
          'Gunakan menu Backup & Sync untuk Export JSON (data cepat) atau Export ZIP (lengkap beserta folder media/ foto tanpa Base64).',
          'Untuk Zero-Server Google Drive Sync: buat OAuth 2.0 Web Client ID di Google Cloud Console, tambahkan origin https://widiru83.github.io, aktifkan Google Drive API, lalu masukkan Client ID di VITE_GOOGLE_CLIENT_ID atau kolom Pengaturan Sync.',
          'Aktifkan PIN 6 Digit di menu Backup & Sync dan simpan Recovery Code sekali pakai di tempat aman.',
        ],
      },
    ],
    transparencyTitle: 'Catatan Transparansi & Keamanan',
    transparencyBody:
      'Data operasional Mosque Peace tersimpan sepenuhnya di perangkat lokal Anda (IndexedDB) dan tidak dikirim ke server pihak ketiga. Perlindungan domain (client-side domain guard) berfungsi sebagai pencegah dasar (deterrent) agar aplikasi berjalan pada alamat resmi, bukan sebagai DRM mutlak untuk repositori kode terbuka.',
  },
  en: {
    eyebrow: 'User Guide • Bilingual',
    title: 'Mosque Peace Governance Guide',
    description:
      'A concise handbook for mosque committees (DKM) and treasurers to record cashflows, manage programs, and publish transparent reports.',
    sections: [
      {
        title: '1. Treasurer Workflow & Fund Segregation',
        items: [
          'Income: Increases both the selected Fund balance and target Cash Account (Cash, Bank, or QRIS).',
          'Expense: Decreases the selected Fund and source Cash Account. Attach receipt photos (max 5 MB) for auditability.',
          'Account Transfer (Mutasi): Moves money between Cash Accounts (e.g., Cash drawer to Bank) WITHOUT inflating total income or expense, preventing double counting.',
          'Segregated Funds: Keep Operational, Restricted/Construction, and ZIS (Zakat) funds strictly separated.',
        ],
      },
      {
        title: '2. Voiding Transactions & Period Locking',
        items: [
          'Recorded transactions are never hard-deleted. Use Void with a mandatory reason so the audit trail remains intact.',
          'Voided transactions are automatically excluded from balances and financial reports.',
          'Lock a closed month once verified. Locked periods reject new entries, edits, or voids until explicitly unlocked (recorded in audit logs).',
        ],
      },
      {
        title: '3. Spotlight Quick Search (Cmd/Ctrl + K)',
        items: [
          'Press Cmd+K (Mac) or Ctrl+K (Windows/Linux), or tap the Search icon in the header to open Spotlight.',
          'Use ↑ ↓ arrow keys and Enter to jump straight to transactions, activities, committee members, or quick actions.',
        ],
      },
      {
        title: '4. WhatsApp & Print-Ready PDF Reporting',
        items: [
          'Open Reports to choose Friday Weekly (Fri–Thu), Monthly, Special Event, or Custom Date Range presets.',
          'Filter by Fund so ZIS or Construction funds can be reported independently.',
          'Copy formatted WhatsApp summaries in 1 click, or export A4 PDF reports with automatic photo downscaling (max 1200px width) to keep file sizes light on mobile.',
        ],
      },
      {
        title: '5. Local Storage, Backup & Google Drive Sync',
        items: [
          'All transactions, mosque profiles, committee records, and media files are stored locally in your device browser IndexedDB.',
          'Use Backup & Sync to export JSON (fast data) or full ZIP (including the media/ folder without Base64 memory bloat).',
          'For Zero-Server Google Drive Sync: create an OAuth 2.0 Web Client ID in Google Cloud Console, add https://widiru83.github.io as an authorized JavaScript origin, enable the Drive API, and set VITE_GOOGLE_CLIENT_ID or paste it in Sync Settings.',
          'Enable the optional 6-digit PIN lock and store the one-time Recovery Code in a safe place.',
        ],
      },
    ],
    transparencyTitle: 'Transparency & Security Notice',
    transparencyBody:
      'Mosque Peace stores all operational data locally on your device (IndexedDB) without sending records to third-party servers. The client-side domain guard acts as a basic deterrent so the app runs on its official host, not as absolute DRM for a public repository.',
  },
};
