import { useEffect, useState, type ReactNode } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Plus, Search, ShieldCheck, PanelLeft, PanelLeftClose, X } from 'lucide-react';
import { NAV_GROUPS, PRIMARY_NAV_ITEMS } from './navConfig';
import { MosqueDomeBadge } from '../../theme/IslamicPattern';
import { SpotlightModal } from '../search/SpotlightModal';
import type { SyncStatusType } from '../../sync/googleDriveSync';

const SIDEBAR_PREF_KEY = 'mosque_peace_sidebar_open_v1';

function loadSidebarOpenPref(): boolean {
  try {
    const raw = window.localStorage.getItem(SIDEBAR_PREF_KEY);
    return raw === null ? true : raw === 'true';
  } catch {
    return true;
  }
}

interface AppShellProps {
  mosqueName: string;
  syncStatus: SyncStatusType;
  children: ReactNode;
}

export function AppShell({ mosqueName, syncStatus, children }: AppShellProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const [spotlightOpen, setSpotlightOpen] = useState(false);
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState<boolean>(() =>
    loadSidebarOpenPref(),
  );
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSpotlightOpen((prev) => !prev);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Close mobile slide-over drawer when route changes
  useEffect(() => {
    setMobileDrawerOpen(false);
  }, [location.pathname]);

  function toggleDesktopSidebar() {
    setDesktopSidebarOpen((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_PREF_KEY, String(next));
      } catch {
        // ignore
      }
      return next;
    });
  }

  const currentItem =
    PRIMARY_NAV_ITEMS.find((i) =>
      i.to === '/' ? location.pathname === '/' : location.pathname.startsWith(i.to),
    ) ?? PRIMARY_NAV_ITEMS[0];

  const mobileLeftItems = PRIMARY_NAV_ITEMS.slice(0, 2);
  const mobileRightItems = PRIMARY_NAV_ITEMS.slice(2, 4);

  const renderSidebarNav = (onItemClick?: () => void) => (
    <nav aria-label="Navigasi Utama" className="flex-1 px-2.5 py-3 space-y-4 overflow-y-auto">
      {NAV_GROUPS.map((groupName) => {
        const groupItems = PRIMARY_NAV_ITEMS.filter((item) => item.group === groupName);
        return (
          <div key={groupName} className="space-y-0.5">
            <p className="px-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-[#5B6B7C]">
              {groupName}
            </p>
            {groupItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  onClick={onItemClick}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] font-medium transition-colors ${
                      isActive
                        ? 'bg-[#1565C0] text-white shadow-2xs'
                        : 'text-[#1E293B] hover:bg-white/60 hover:text-[#1565C0]'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <Icon
                        className={`h-4 w-4 shrink-0 ${isActive ? 'text-white' : 'text-[#5B6B7C]'}`}
                        aria-hidden="true"
                      />
                      <span className="truncate">{item.label}</span>
                    </>
                  )}
                </NavLink>
              );
            })}
          </div>
        );
      })}
    </nav>
  );

  const renderSyncFooter = () => (
    <div className="p-3 border-t border-[#CFD7E3] bg-[#DFE4EC]/70 text-xs text-[#5B6B7C]">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-[#1E293B] font-medium">
          <ShieldCheck className="h-3.5 w-3.5 text-[#1565C0]" aria-hidden="true" />
          <span className="text-[11px]">Status Sync</span>
        </span>
        <span className="rounded-md bg-white border border-[#CFD7E3] px-2 py-0.5 text-[10px] font-semibold text-[#1565C0]">
          {syncStatus}
        </span>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#ECEFF4] text-[#1E293B] flex flex-col md:flex-row">
      {/* Desktop / Landscape Source-List Sidebar (collapsible) */}
      {desktopSidebarOpen && (
        <aside className="hidden md:flex md:w-64 lg:w-68 md:flex-col md:fixed md:inset-y-0 bg-[#E5E9F0]/90 backdrop-blur-xl border-r border-[#CFD7E3] z-30">
          <div className="px-4 py-3.5 border-b border-[#CFD7E3] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <MosqueDomeBadge className="h-9 w-9 shrink-0" />
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#1565C0]">
                  Mosque Peace
                </p>
                <h1 className="truncate text-xs font-bold text-[#1E293B]">{mosqueName}</h1>
              </div>
            </div>
            <button
              type="button"
              onClick={toggleDesktopSidebar}
              aria-label="Sembunyikan Sidebar"
              title="Sembunyikan Sidebar"
              className="rounded-lg p-1.5 text-[#5B6B7C] hover:bg-white/70 hover:text-[#1E293B] transition-colors cursor-pointer shrink-0"
            >
              <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {renderSidebarNav()}
          {renderSyncFooter()}
        </aside>
      )}

      {/* Mobile / Portrait Slide-Over Sidebar Drawer */}
      {mobileDrawerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Menu Navigasi Sidebar"
          className="md:hidden fixed inset-0 z-50 flex bg-black/35 backdrop-blur-xs"
          onClick={() => setMobileDrawerOpen(false)}
        >
          <aside
            className="w-72 max-w-[82vw] h-full bg-[#E5E9F0]/95 backdrop-blur-xl border-r border-[#CFD7E3] flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3.5 border-b border-[#CFD7E3] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <MosqueDomeBadge className="h-9 w-9 shrink-0" />
                <div className="min-w-0">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[#1565C0]">
                    Mosque Peace
                  </p>
                  <h2 className="truncate text-xs font-bold text-[#1E293B]">{mosqueName}</h2>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                aria-label="Tutup Sidebar"
                className="rounded-lg p-1.5 text-[#5B6B7C] hover:bg-white/70 cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {renderSidebarNav(() => setMobileDrawerOpen(false))}
            {renderSyncFooter()}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div
        className={`flex-1 flex flex-col min-h-screen transition-[padding] duration-200 ${
          desktopSidebarOpen ? 'md:pl-64 lg:pl-68' : 'md:pl-0'
        }`}
      >
        {/* Unified Window Toolbar */}
        <header className="sticky top-0 z-20 bg-[#F6F8FB]/90 backdrop-blur-md border-b border-[#D5DCE4] px-3 sm:px-6 h-13 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            {/* Desktop/Landscape Toggle Button */}
            <button
              type="button"
              onClick={toggleDesktopSidebar}
              aria-label={desktopSidebarOpen ? 'Sembunyikan Sidebar' : 'Tampilkan Sidebar'}
              title={desktopSidebarOpen ? 'Sembunyikan Sidebar' : 'Tampilkan Sidebar'}
              className="hidden md:inline-flex items-center justify-center rounded-lg border border-[#D5DCE4] bg-white p-1.5 text-[#5B6B7C] hover:border-[#1565C0] hover:text-[#1565C0] transition-colors cursor-pointer shrink-0"
            >
              {desktopSidebarOpen ? (
                <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
              ) : (
                <PanelLeft className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            {/* Mobile/Portrait Toggle Button */}
            <button
              type="button"
              onClick={() => setMobileDrawerOpen((o) => !o)}
              aria-label="Tampilkan / Sembunyikan Sidebar"
              title="Tampilkan / Sembunyikan Sidebar"
              className="md:hidden inline-flex items-center justify-center rounded-lg border border-[#D5DCE4] bg-white p-1.5 text-[#5B6B7C] hover:border-[#1565C0] hover:text-[#1565C0] transition-colors cursor-pointer shrink-0"
            >
              <PanelLeft className="h-4 w-4" aria-hidden="true" />
            </button>

            <div className="md:hidden">
              <MosqueDomeBadge className="h-7 w-7 shrink-0" />
            </div>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-bold text-[#1E293B] truncate">
                {location.pathname === '/catat' ? 'Catat Transaksi' : currentItem.label}
              </p>
              <p className="md:hidden text-[10px] text-[#5B6B7C] truncate">{mosqueName}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSpotlightOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg border border-[#D5DCE4] bg-white px-2.5 py-1.5 text-xs text-[#5B6B7C] hover:border-[#1565C0] hover:text-[#1E293B] transition-colors cursor-pointer"
            >
              <Search className="h-3.5 w-3.5 text-[#1565C0]" aria-hidden="true" />
              <span className="hidden sm:inline">Spotlight...</span>
              <kbd className="hidden sm:inline rounded bg-[#ECEFF4] px-1.5 py-0.5 font-mono text-[10px] text-[#5B6B7C] border border-[#D5DCE4]">
                ⌘K
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => navigate('/catat')}
              className="hidden md:inline-flex items-center gap-1.5 rounded-lg bg-[#1565C0] px-3 py-1.5 text-xs font-semibold text-white shadow-2xs hover:bg-[#0D47A1] transition-colors cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Catat</span>
            </button>

            <NavLink
              to="/panduan"
              className={({ isActive }) =>
                `md:hidden rounded-lg px-2 py-1.5 text-[11px] font-medium border transition-colors ${
                  isActive
                    ? 'bg-[#1565C0] text-white border-[#1565C0]'
                    : 'bg-white text-[#1E293B] border-[#D5DCE4]'
                }`
              }
            >
              Panduan
            </NavLink>
            <NavLink
              to="/pengaturan"
              className={({ isActive }) =>
                `md:hidden rounded-lg px-2 py-1.5 text-[11px] font-medium border transition-colors ${
                  isActive
                    ? 'bg-[#1565C0] text-white border-[#1565C0]'
                    : 'bg-white text-[#1E293B] border-[#D5DCE4]'
                }`
              }
            >
              Profil
            </NavLink>
          </div>
        </header>

        <main className="flex-1 px-4 py-5 sm:px-6 lg:px-8 pb-28 md:pb-8 max-w-6xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Floating Translucent Dock */}
      <nav
        aria-label="Dock Navigasi Mobile"
        className="md:hidden fixed bottom-3 inset-x-3 z-30 rounded-2xl bg-[#F6F8FB]/92 backdrop-blur-xl border border-[#CFD7E3] shadow-lg px-2 pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-5 items-center h-15 max-w-lg mx-auto">
          {mobileLeftItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `flex flex-col items-center justify-center gap-0.5 py-1 text-[10px] font-medium ${
                    isActive ? 'text-[#1565C0] font-semibold' : 'text-[#5B6B7C]'
                  }`
                }
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span>{item.shortLabel}</span>
              </NavLink>
            );
          })}

          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => navigate('/catat')}
              aria-label="Catat Transaksi Cepat"
              className="-mt-4 flex flex-col items-center justify-center h-12 w-12 rounded-xl bg-[#1565C0] text-white shadow-md border border-white/40 active:scale-95 transition-transform cursor-pointer"
            >
              <Plus className="h-5 w-5" aria-hidden="true" />
              <span className="text-[9px] font-semibold leading-none mt-0.5">Catat</span>
            </button>
          </div>

          {mobileRightItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex flex-col items-center justify-center gap-0.5 py-1 text-[10px] font-medium ${
                    isActive ? 'text-[#1565C0] font-semibold' : 'text-[#5B6B7C]'
                  }`
                }
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span>{item.shortLabel}</span>
              </NavLink>
            );
          })}
        </div>
      </nav>

      <SpotlightModal open={spotlightOpen} onClose={() => setSpotlightOpen(false)} />
    </div>
  );
}
