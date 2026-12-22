import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import { useCmsData } from '../../context/CmsDataContext';
import { DEFAULT_IMAGES } from '../../lib/seedData';
import { SafeImage } from '../common/SafeImage';
import { AgentAssemblyStage } from '../common/AgentAssemblyStage';

interface KineticMenuOverlayProps {
  open: boolean;
  onClose: () => void;
  onNavigateSection: (sectionId: string) => void;
  onOpenAdmin?: () => void;
}

export function KineticMenuOverlay({
  open,
  onClose,
  onNavigateSection,
  onOpenAdmin,
}: KineticMenuOverlayProps) {
  const { publicSettings, publicProjects, publicServices } = useCmsData();
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [curtainFinished, setCurtainFinished] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open) {
      setCurtainFinished(false);
      const t = window.setTimeout(() => setCurtainFinished(true), 760);
      return () => window.clearTimeout(t);
    } else {
      setCurtainFinished(false);
    }
  }, [open]);

  const thumbA = publicProjects[0]?.thumbnailUrl || publicSettings.heroVisualUrl || DEFAULT_IMAGES.heroStudio;
  const thumbB = publicServices[0]?.thumbnailUrl || DEFAULT_IMAGES.webDesign;
  const thumbC = publicProjects[1]?.thumbnailUrl || DEFAULT_IMAGES.brandIdentity;

  const menuRows = [
    {
      id: 'about',
      label: 'About Zohair',
      marquee: 'Creative Designer · Developer · AI Specialist',
      thumb: thumbC,
      accent: 'bg-[#FF7138]',
      action: () => onNavigateSection('about'),
    },
    {
      id: 'services',
      label: 'My Services',
      marquee: 'Graphic Design · CGI · Motion · Web & AI',
      thumb: thumbB,
      accent: 'bg-[#22D3EE]',
      action: () => onNavigateSection('services'),
    },
    {
      id: 'work',
      label: 'Portfolio',
      marquee:
        publicProjects.length > 0
          ? `Explore ${publicProjects.length} Curated Works`
          : 'Curated Studio Showcase',
      thumb: thumbA,
      accent: 'bg-[#FF7138]',
      action: () => onNavigateSection('work'),
    },
    {
      id: 'skills',
      label: 'Skills & Tools',
      marquee: 'Photoshop · Illustrator · Figma · Blender · Three.js',
      thumb: thumbB,
      accent: 'bg-[#22D3EE]',
      action: () => onNavigateSection('skills'),
    },
    {
      id: 'contact',
      label: "Let's Work Together",
      marquee: 'Send Inquiry · Connect on WhatsApp',
      thumb: thumbA,
      accent: 'bg-[#FF7138]',
      action: () => onNavigateSection('contact'),
    },
    ...(onOpenAdmin
      ? [
          {
            id: 'admin',
            label: 'Admin Panel',
            marquee: 'Kre-Zoher CMS · Direct Dashboard Access',
            thumb: thumbC,
            accent: 'bg-[#22D3EE]',
            action: () => onOpenAdmin(),
          },
        ]
      : []),
  ];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          ref={menuRef}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, y: '-5%' }}
          transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
          className="fixed inset-0 z-[80] bg-[#07070B] text-[#F5F0E8] flex flex-col justify-between overflow-y-auto overflow-x-hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Full screen navigation"
        >
          {/* Distinct Menu Opening Curtain */}
          {!curtainFinished && (
            <div
              aria-hidden="true"
              className="pointer-events-none fixed inset-0 z-40 flex flex-col"
            >
              {[0, 1, 2, 3, 4].map((strip) => (
                <motion.div
                  key={strip}
                  initial={{ x: '0%' }}
                  animate={{ x: strip % 2 === 0 ? '-104%' : '104%' }}
                  transition={{
                    duration: 0.56,
                    delay: 0.06 + strip * 0.045,
                    ease: [0.76, 0, 0.24, 1],
                  }}
                  className={
                    strip === 2
                      ? 'flex-1 bg-gradient-to-r from-[#FF7138] to-[#22D3EE]'
                      : 'flex-1 bg-[#0D0E16] border-b border-[#F5F0E8]/10'
                  }
                />
              ))}
            </div>
          )}

          {/* Live Multi-Agent Cursor Assembly inside Menu Overlay */}
          <AgentAssemblyStage
            scopeRef={menuRef}
            active={open}
            agentCount={16}
            isFixedOverlay={true}
            showScanLine={true}
            initialDelayMs={420}
          />

          {/* Top Bar */}
          <motion.div
            data-block=""
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.3, delay: 0.14 }}
            className="relative z-10 max-w-[1440px] w-full mx-auto px-6 lg:px-10 h-16 flex items-center justify-between border-b border-[#F5F0E8]/12"
          >
            <div className="flex items-center gap-3">
              <span
                data-b="text"
                data-cursor-dock="header"
                className="font-display text-lg font-extrabold tracking-tight"
              >
                ZOHAIR
              </span>
              <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#22D3EE]">
                Kre-Zoher Creative Boost
              </span>
            </div>
            <motion.button
              data-b="box"
              data-cursor-dock="header"
              whileHover={{ rotate: 90, scale: 1.05 }}
              whileTap={{ scale: 0.92 }}
              transition={{ duration: 0.2 }}
              type="button"
              onClick={onClose}
              aria-label="Close navigation menu"
              className="w-11 h-11 flex items-center justify-center border border-[#F5F0E8]/20 hover:border-[#22D3EE] hover:text-[#22D3EE] transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </motion.button>
          </motion.div>

          {/* Kinetic ruled rows */}
          <div className="relative z-10 flex-1 flex flex-col justify-center py-6" data-block="">
            {menuRows.map((row, idx) => {
              const isHovered = hoveredId === row.id;
              return (
                <motion.button
                  key={row.id}
                  type="button"
                  data-b="box"
                  data-cursor-section={row.id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{
                    duration: 0.35,
                    delay: 0.12 + idx * 0.04,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  onMouseEnter={() => setHoveredId(row.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  onFocus={() => setHoveredId(row.id)}
                  onBlur={() => setHoveredId(null)}
                  onClick={() => {
                    onClose();
                    row.action();
                  }}
                  className="relative w-full text-center border-t border-b border-[#F5F0E8]/12 -mt-px py-4 sm:py-6 overflow-hidden group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF7138]"
                >
                  <span
                    data-b="text"
                    className={`inline-block font-display text-3xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight transition-all duration-200 ${
                      isHovered ? 'opacity-0 scale-95' : 'opacity-100 scale-100'
                    }`}
                  >
                    {row.label}
                  </span>

                  <div
                    className={`absolute inset-0 ${row.accent} text-[#07070B] flex items-center transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                      isHovered ? 'translate-y-0' : 'translate-y-full'
                    }`}
                  >
                    <div className="animate-marquee flex items-center gap-8 px-4">
                      {[0, 1, 2, 3].map((dup) => (
                        <div key={dup} className="flex items-center gap-8 shrink-0">
                          <span className="font-display text-3xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight whitespace-nowrap">
                            {row.marquee}
                          </span>
                          <div className="w-24 sm:w-32 h-11 sm:h-14 rounded-lg overflow-hidden border-2 border-[#07070B]/25 shrink-0">
                            <SafeImage
                              src={row.thumb}
                              alt={row.label}
                              className="w-full h-full object-cover"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </motion.button>
              );
            })}
          </div>

          {/* Bottom Metadata Bar (Strictly public contact info only) */}
          <motion.div
            data-block=""
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.3, delay: 0.22 }}
            className="relative z-10 max-w-[1440px] w-full mx-auto px-6 lg:px-10 py-5 border-t border-[#F5F0E8]/12 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#F5F0E8]/70"
          >
            <span data-b="text" data-cursor-dock="bottom" className="font-mono uppercase tracking-[0.18em] text-[#F5F0E8]/55">
              {publicSettings.contactLocation?.trim() || 'Kre-Zoher Creative Boost'}
            </span>
            <div className="flex items-center gap-5">
              <a
                href={`mailto:${publicSettings.contactEmail}`}
                data-b="text"
                data-cursor-dock="bottom"
                className="hover:text-[#22D3EE] transition-colors"
              >
                {publicSettings.contactEmail}
              </a>
              <span aria-hidden="true">·</span>
              <a
                href={`tel:${publicSettings.contactPhone.replace(/[^+\d]/g, '')}`}
                data-b="text"
                data-cursor-dock="bottom"
                className="font-mono-tabular hover:text-[#FF7138] transition-colors"
              >
                {publicSettings.contactPhone}
              </a>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
