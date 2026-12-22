import { Eye, ArrowLeft } from 'lucide-react';
import { motion } from 'motion/react';
import { useAuth } from '../../context/AuthContext';
import { useCmsData } from '../../context/CmsDataContext';
import { PublicSectionId } from '../../lib/pointerState';
import { LampThemeToggle } from '../common/LampThemeToggle';

interface PublicNavbarProps {
  activeSection?: PublicSectionId;
  onOpenMenu: () => void;
  onNavigateSection: (sectionId: string) => void;
  onOpenAdmin?: () => void;
  onReturnToAdmin: () => void;
}

export function PublicNavbar({
  activeSection = 'hero',
  onOpenMenu,
  onNavigateSection,
  onOpenAdmin,
  onReturnToAdmin,
}: PublicNavbarProps) {
  const { isAdmin } = useAuth();
  const { previewMode, setPreviewMode, publicProjects } = useCmsData();

  return (
    <>
      {previewMode && isAdmin && (
        <div className="sticky top-0 z-50 bg-[#FF7138] text-[#07070B] px-4 sm:px-6 py-2 flex items-center justify-between gap-4 border-b border-[#07070B]/20">
          <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold truncate">
            <Eye className="w-4 h-4 shrink-0" />
            <span className="truncate">
              Draft Preview Mode — Showing unpublished settings, services, and draft projects
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setPreviewMode(false);
              onReturnToAdmin();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#07070B] text-[#F5F0E8] text-xs font-semibold rounded hover:bg-[#07070B]/90 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Admin
          </button>
        </div>
      )}

      {/* Floating glassmorphic stepped studio header */}
      <header className="fixed top-0 left-0 right-0 z-40 pointer-events-none" data-block="">
        <div className="w-full px-4 sm:px-6 flex items-start justify-between gap-6">
          {/* Zone 1: Brand Wordmark */}
          <a
            href="#top"
            data-b="text"
            data-magnetic="true"
            data-magnetic-strength="5"
            data-cursor-dock="header"
            onClick={(e) => {
              e.preventDefault();
              onNavigateSection('top');
            }}
            className="pointer-events-auto relative mt-3 px-3.5 py-2 bg-[#0D0E16]/85 backdrop-blur-md border border-[#F5F0E8]/12 text-[#F5F0E8] hover:border-[#FF7138]/60 transition-colors whitespace-nowrap shrink-0 flex items-center gap-2.5"
          >
            <span className="font-display text-base sm:text-xl font-extrabold tracking-tight text-[#F5F0E8]">
              ZOHAIR
            </span>
            <span className="hidden lg:inline text-[10px] font-mono uppercase tracking-[0.18em] text-[#22D3EE] border-l border-[#F5F0E8]/15 pl-2.5">
              Kre-Zoher
            </span>
          </a>

          {/* Zone 2: Clean single-line navigation bar */}
          <nav
            aria-label="Primary navigation"
            data-cursor-dock="header"
            className="pointer-events-auto hidden md:flex items-start bg-[#0D0E16]/85 backdrop-blur-md text-[#F5F0E8] border-x border-b border-[#F5F0E8]/14"
          >
            {[
              { id: 'about', label: 'About' },
              { id: 'services', label: 'Services' },
              { id: 'work', label: `Work (${publicProjects.length})` },
              { id: 'skills', label: 'Skills' },
              { id: 'contact', label: 'Contact' },
            ].map((item) => {
              const isActive = activeSection === item.id;
              return (
                <a
                  key={item.id}
                  data-b="box"
                  data-ripple="true"
                  href={`#${item.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigateSection(item.id);
                  }}
                  className="relative overflow-hidden px-3.5 lg:px-5 pt-2.5 pb-4 text-xs font-bold tracking-wide border-r border-[#F5F0E8]/12 group whitespace-nowrap shrink-0"
                >
                  <span className="absolute inset-0 bg-gradient-to-r from-[#FF7138] to-[#FF8A54] -translate-y-full group-hover:translate-y-0 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]" />
                  <span
                    className={`relative z-10 transition-colors duration-200 ${
                      isActive ? 'text-[#FF7138] group-hover:text-[#07070B]' : 'group-hover:text-[#07070B]'
                    }`}
                  >
                    {item.label}
                  </span>
                  {isActive && (
                    <motion.span
                      layoutId="nav-active-indicator"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#FF7138]"
                    />
                  )}
                </a>
              );
            })}
            {onOpenAdmin && (
              <button
                type="button"
                data-ripple="true"
                onClick={onOpenAdmin}
                className="relative overflow-hidden px-3.5 lg:px-5 pt-2.5 pb-4 text-xs font-bold tracking-wide text-[#22D3EE] group whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span className="absolute inset-0 bg-[#22D3EE] -translate-y-full group-hover:translate-y-0 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]" />
                <span className="relative z-10 group-hover:text-[#07070B] transition-colors duration-200">
                  Admin
                </span>
              </button>
            )}
          </nav>

          {/* Zone 3: Hanging pull-cord lamp + MENU trigger */}
          <div className="flex items-start gap-2 sm:gap-3 shrink-0">
            <LampThemeToggle />

            <button
              type="button"
              data-b="box"
              data-magnetic="true"
              data-magnetic-strength="6"
              data-ripple="true"
              data-cursor-dock="header"
              onClick={onOpenMenu}
              className="pointer-events-auto relative overflow-hidden bg-[#0D0E16]/90 backdrop-blur-md text-[#F5F0E8] border-x border-b border-[#F5F0E8]/14 px-6 sm:px-9 pt-3 pb-5 text-xs font-extrabold tracking-wider group whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="absolute inset-0 bg-[#22D3EE] -translate-y-full group-hover:translate-y-0 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]" />
              <span className="relative z-10 flex items-center gap-3 group-hover:text-[#07070B] transition-colors duration-200">
                <span>MENU</span>
                <span className="flex flex-col gap-1 w-5">
                  <span className="h-[2px] w-full bg-current" />
                  <span className="h-[2px] w-3.5 bg-current ml-auto group-hover:w-full transition-all duration-200" />
                </span>
              </span>
            </button>
          </div>
        </div>
      </header>
    </>
  );
}
