import { useEffect, useState, type ReactNode } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { Plus, Search, ShieldCheck } from 'lucide-react';
import { PRIMARY_NAV_ITEMS } from './navConfig';
import { IslamicGeometricAccent, MosqueDomeBadge } from '../../theme/IslamicPattern';
import { SpotlightModal } from '../search/SpotlightModal';

import type { SyncStatusType } from '../../sync/googleDriveSync';

interface AppShellProps {
  mosqueName: string;
  syncStatus: SyncStatusType;
  children: ReactNode;
}

export function AppShell({ mosqueName, syncStatus, children }: AppShellProps) {
  const navigate = useNavigate();
  const [spotlightOpen, setSpotlightOpen] = useState(false);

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

  const mobileLeftItems = PRIMARY_NAV_ITEMS.slice(0, 2);
  const mobileRightItems = PRIMARY_NAV_ITEMS.slice(2, 4);

  return (
    <div className="min-h-screen bg-[#FAF8F3] text-[#1C2421] flex flex-col md:flex-row">
      {/* Desktop & Tablet Sidebar */}
      <aside className="hidden md:flex md:w-64 lg:w-72 md:flex-col md:fixed md:inset-y-0 bg-[#F2EFE9] border-r border-[#E3DDD0]">
        <div className="relative px-5 pt-6 pb-5 border-b border-[#E3DDD0] overflow-hidden">
          <IslamicGeometricAccent className="absolute -right-6 -top-2 w-40 h-24 opacity-70" />
          <div className="relative flex items-center gap-3">
            <MosqueDomeBadge className="h-10 w-10 shrink-0" />
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#7E5E22]">
                Mosque Peace
              </p>
              <h1 className="truncate text-sm font-bold text-[#1C2421]">{mosqueName}</h1>
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate('/catat')}
            className="relative mt-4 w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F5C4C] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#0B493C] focus:outline-none focus:ring-2 focus:ring-[#0F5C4C]/40 cursor-pointer"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Catat Transaksi</span>
          </button>

          <button
            type="button"
            onClick={() => setSpotlightOpen(true)}
            className="relative mt-2.5 w-full flex items-center justify-between rounded-xl border border-[#E3DDD0] bg-white/90 px-3 py-2 text-xs text-[#53605B] hover:border-[#B68D40] transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <Search className="h-3.5 w-3.5 text-[#7E5E22]" aria-hidden="true" />
              <span>Cari cepat...</span>
            </span>
            <kbd className="rounded bg-[#F2EFE9] px-1.5 py-0.5 font-mono text-[10px] text-[#7E5E22] border border-[#E3DDD0]">
              ⌘K
            </kbd>
          </button>
        </div>

        <nav aria-label="Navigasi Utama" className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {PRIMARY_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-[#0F5C4C] text-white shadow-xs'
                      : 'text-[#1C2421] hover:bg-[#FAF8F3] hover:text-[#0F5C4C]'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon
                      className={`h-4 w-4 shrink-0 ${isActive ? 'text-[#FAF8F3]' : 'text-[#7E5E22]'}`}
                      aria-hidden="true"
                    />
                    <span>{item.label}</span>
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#E3DDD0] text-xs text-[#53605B]">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-[#0F5C4C] font-medium">
              <ShieldCheck className="h-4 w-4 text-[#B68D40]" aria-hidden="true" />
              <span>Status Sync</span>
            </span>
            <span className="rounded-full bg-white border border-[#E3DDD0] px-2 py-0.5 text-[10px] font-semibold text-[#7E5E22]">
              {syncStatus}
            </span>
          </div>
          <p className="mt-1 text-[11px] leading-relaxed">
            IndexedDB lokal aman • Siap backup &amp; sync Drive.
          </p>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 md:pl-64 lg:pl-72 flex flex-col min-h-screen">
        {/* Mobile Top Header */}
        <header className="md:hidden sticky top-0 z-20 bg-[#FAF8F3]/95 backdrop-blur-xs border-b border-[#E3DDD0] px-4 py-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <MosqueDomeBadge className="h-9 w-9 shrink-0" />
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#7E5E22]">
                  Mosque Peace
                </p>
                <p className="truncate text-sm font-bold text-[#1C2421]">{mosqueName}</p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setSpotlightOpen(true)}
                aria-label="Buka Pencarian Cepat"
                className="rounded-lg p-2 bg-[#F2EFE9] border border-[#E3DDD0] text-[#0F5C4C]"
              >
                <Search className="h-4 w-4" aria-hidden="true" />
              </button>
              <NavLink
                to="/panduan"
                className={({ isActive }) =>
                  `rounded-lg px-2 py-1.5 text-xs font-medium border transition-colors ${
                    isActive
                      ? 'bg-[#0F5C4C] text-white border-[#0F5C4C]'
                      : 'bg-[#F2EFE9] text-[#1C2421] border-[#E3DDD0]'
                  }`
                }
              >
                Panduan
              </NavLink>
              <NavLink
                to="/pengaturan"
                className={({ isActive }) =>
                  `rounded-lg px-2 py-1.5 text-xs font-medium border transition-colors ${
                    isActive
                      ? 'bg-[#0F5C4C] text-white border-[#0F5C4C]'
                      : 'bg-[#F2EFE9] text-[#1C2421] border-[#E3DDD0]'
                  }`
                }
              >
                Profil
              </NavLink>
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 py-5 sm:px-6 lg:px-8 pb-24 md:pb-8 max-w-6xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Thumb-Friendly Bottom Navigation + Quick "+ Catat" */}
      <nav
        aria-label="Navigasi Mobile"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-[#FAF8F3]/95 backdrop-blur-md border-t border-[#E3DDD0] px-2 pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-5 items-center h-16 max-w-lg mx-auto">
          {mobileLeftItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `flex flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-medium ${
                    isActive ? 'text-[#0F5C4C] font-semibold' : 'text-[#53605B]'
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
              className="-mt-5 flex flex-col items-center justify-center h-14 w-14 rounded-2xl bg-[#0F5C4C] text-white shadow-md border-2 border-[#B68D40]/70 active:scale-95 transition-transform cursor-pointer"
            >
              <Plus className="h-5 w-5" aria-hidden="true" />
              <span className="text-[10px] font-semibold leading-none mt-0.5">Catat</span>
            </button>
          </div>

          {mobileRightItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-medium ${
                    isActive ? 'text-[#0F5C4C] font-semibold' : 'text-[#53605B]'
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
