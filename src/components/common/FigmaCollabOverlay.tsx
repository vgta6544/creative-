import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useMotionValue, useSpring } from 'motion/react';

export type FigmaBurstVariant =
  | 'hero'
  | 'about'
  | 'services'
  | 'work'
  | 'testimonials'
  | 'contact'
  | 'menu';

interface CollaboratorSpec {
  id: string;
  name: string;
  role: string;
  color: string;
  textDark?: boolean;
  startX: number;
  startY: number;
  midX: number;
  midY: number;
  endX: number;
  endY: number;
  delay: number;
  actionNote?: string;
}

const COLLABORATOR_PROFILES = [
  { name: 'Aarav', role: 'UI', color: '#FF7138', textDark: true },
  { name: 'Maya', role: 'UX', color: '#0D99FF', textDark: false },
  { name: 'Zain', role: 'Grid', color: '#9747FF', textDark: false },
  { name: 'Elena', role: 'Motion', color: '#14AE5C', textDark: true },
  { name: 'Kiran', role: 'Brand', color: '#F24822', textDark: false },
  { name: 'Leo', role: 'Type', color: '#FFCD29', textDark: true },
  { name: 'Sana', role: 'Layout', color: '#E84D8A', textDark: false },
  { name: 'Rohan', role: 'Spec', color: '#00B5CE', textDark: true },
  { name: 'Nia', role: 'Proto', color: '#FF7138', textDark: true },
  { name: 'Dev', role: 'System', color: '#3B82F6', textDark: false },
  { name: 'Tara', role: 'Art', color: '#A855F7', textDark: false },
  { name: 'Sam', role: 'Flow', color: '#10B981', textDark: true },
  { name: 'Kabir', role: 'Wire', color: '#F59E0B', textDark: true },
  { name: 'Isha', role: 'Visual', color: '#EC4899', textDark: false },
];

const ACTION_NOTES: Record<FigmaBurstVariant, string[]> = {
  hero: ['Align center', 'Snap 48px', 'Logo lock', 'Oval loop', 'CTA radius 999'],
  about: ['12-col grid', 'Gap 32px', 'Baseline fit', 'Stat align', 'Measure 68ch'],
  services: ['Auto Layout', 'Hover sweep', 'Thumb 4:3', 'Row pad 40', 'Card spec'],
  work: ['Radius 40px', 'Snap gutter', 'Logo work', 'Aspect 4:3', 'Tag align'],
  testimonials: ['Quote grid', 'Contrast AA', 'Card gap 32', 'Line 1.6', 'Proof block'],
  contact: ['Form Hug', 'Field 44px', 'Input focus', 'Padding 40', 'CTA primary'],
  menu: ['Z-index 80', 'Row height', 'Marquee sync', 'Capsule 56', 'Nav hierarchy'],
};

const VARIANT_COUNTS: Record<FigmaBurstVariant, number> = {
  hero: 14,
  about: 12,
  services: 12,
  work: 14,
  testimonials: 11,
  contact: 11,
  menu: 14,
};

const VARIANT_FRAME_META: Record<
  FigmaBurstVariant,
  { frameLabel: string; dimensions: string; layoutSpec: string }
> = {
  hero: {
    frameLabel: 'Frame 01 / Hero & Brand Canvas',
    dimensions: '1440 × 900',
    layoutSpec: 'Auto Layout · Centered · Gap 32',
  },
  about: {
    frameLabel: 'Frame 02 / Studio Architecture',
    dimensions: '1440 × 680',
    layoutSpec: '12 Columns · Gutter 32 · Margin 40',
  },
  services: {
    frameLabel: 'Component / Service Matrix',
    dimensions: '1360 × Hug',
    layoutSpec: 'Vertical Stack · Sweep Transform',
  },
  work: {
    frameLabel: 'Frame 04 / Logo & Work Showcase',
    dimensions: '1360 × Auto',
    layoutSpec: 'Grid 2-Col · Card Radius 0 → 40',
  },
  testimonials: {
    frameLabel: 'Frame 05 / Client Proof Grid',
    dimensions: '1360 × 440',
    layoutSpec: 'Grid 3-Col · Equal Height · Gap 32',
  },
  contact: {
    frameLabel: 'Frame 06 / Brief Intake Form',
    dimensions: '1360 × 620',
    layoutSpec: 'Split 5/7 · Input H: 44 · Pad 40',
  },
  menu: {
    frameLabel: 'Overlay / Kinetic Navigation',
    dimensions: 'Viewport × 100%',
    layoutSpec: '5 Kinetic Rows · Stagger 55ms',
  },
};

function pseudoRandom(seed: number): number {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

function buildCollaborators(variant: FigmaBurstVariant, cycle: number): CollaboratorSpec[] {
  const count = VARIANT_COUNTS[variant];
  const notes = ACTION_NOTES[variant];
  const variantOffset = variant.charCodeAt(0) * 17 + variant.length * 31 + cycle * 53;

  return Array.from({ length: count }).map((_, idx) => {
    const profile = COLLABORATOR_PROFILES[idx % COLLABORATOR_PROFILES.length];
    const r1 = pseudoRandom(variantOffset + idx * 7 + 1);
    const r2 = pseudoRandom(variantOffset + idx * 7 + 2);
    const r3 = pseudoRandom(variantOffset + idx * 7 + 3);
    const r4 = pseudoRandom(variantOffset + idx * 7 + 4);
    const r5 = pseudoRandom(variantOffset + idx * 7 + 5);
    const r6 = pseudoRandom(variantOffset + idx * 7 + 6);

    // Keep cursors well within 6%..90% so tags never clip at right/bottom viewport edges
    const startX = 6 + r1 * 80;
    const startY = 8 + r2 * 78;
    const midX = Math.min(88, Math.max(8, startX + (r3 - 0.5) * 34));
    const midY = Math.min(86, Math.max(10, startY + (r4 - 0.5) * 28));
    const endX = Math.min(88, Math.max(8, midX + (r5 - 0.5) * 26));
    const endY = Math.min(86, Math.max(10, midY + (r6 - 0.5) * 24));

    return {
      id: `${variant}-${cycle}-${idx}`,
      name: profile.name,
      role: profile.role,
      color: profile.color,
      textDark: profile.textDark,
      startX,
      startY,
      midX,
      midY,
      endX,
      endY,
      delay: (idx % 5) * 0.06,
      actionNote: idx < notes.length ? notes[idx] : undefined,
    };
  });
}

interface FigmaCursorBurstProps {
  active: boolean;
  triggerKey: number;
  variant: FigmaBurstVariant;
  theme?: 'dark' | 'light';
  durationMs?: number;
}

export function FigmaCursorBurst({
  active,
  triggerKey,
  variant,
  theme = 'light',
  durationMs = 3000,
}: FigmaCursorBurstProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!active || triggerKey === 0) return;

    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    setVisible(true);
    const timer = window.setTimeout(() => {
      setVisible(false);
    }, durationMs);

    return () => window.clearTimeout(timer);
  }, [active, triggerKey, durationMs]);

  const collaborators = useMemo(
    () => buildCollaborators(variant, triggerKey),
    [variant, triggerKey]
  );

  const meta = VARIANT_FRAME_META[variant];
  const isDark = theme === 'dark';
  const lineColor = isDark ? 'rgba(255, 113, 56, 0.45)' : 'rgba(255, 113, 56, 0.55)';
  const subtleGridColor = isDark ? 'rgba(245, 240, 232, 0.08)' : 'rgba(24, 24, 24, 0.07)';
  const frameBorderColor = isDark ? 'rgba(13, 153, 255, 0.55)' : 'rgba(13, 153, 255, 0.6)';

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key={`${variant}-${triggerKey}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-30 overflow-hidden select-none"
        >
          {/* UI/UX Figma 12-Column Layout Grid & Smart Guidelines */}
          <div className="absolute inset-4 sm:inset-6 lg:inset-10">
            {/* Figma Artboard Selection Outline */}
            <motion.div
              initial={{ opacity: 0, scale: 0.985 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.99 }}
              transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
              style={{ borderColor: frameBorderColor }}
              className="absolute inset-0 border border-dashed"
            >
              {/* Figma Frame Label Chip (Top Left) */}
              <div className="absolute -top-6 left-0 flex items-center gap-3 font-mono-tabular text-[10px] font-semibold">
                <span className="bg-[#0D99FF] text-white px-2 py-0.5 whitespace-nowrap">
                  {meta.frameLabel}
                </span>
                <span
                  className={`hidden sm:inline whitespace-nowrap ${
                    isDark ? 'text-[#F5F0E8]/75' : 'text-[#181818]/75'
                  }`}
                >
                  {meta.dimensions} · {meta.layoutSpec}
                </span>
              </div>

              {/* 8 Figma Corner & Edge Resize Handles */}
              <span className="absolute -top-1 -left-1 w-2 h-2 bg-white border border-[#0D99FF]" />
              <span className="absolute -top-1 left-1/2 -translate-x-1/2 w-2 h-2 bg-white border border-[#0D99FF]" />
              <span className="absolute -top-1 -right-1 w-2 h-2 bg-white border border-[#0D99FF]" />
              <span className="absolute top-1/2 -left-1 -translate-y-1/2 w-2 h-2 bg-white border border-[#0D99FF]" />
              <span className="absolute top-1/2 -right-1 -translate-y-1/2 w-2 h-2 bg-white border border-[#0D99FF]" />
              <span className="absolute -bottom-1 -left-1 w-2 h-2 bg-white border border-[#0D99FF]" />
              <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-2 h-2 bg-white border border-[#0D99FF]" />
              <span className="absolute -bottom-1 -right-1 w-2 h-2 bg-white border border-[#0D99FF]" />
            </motion.div>

            {/* 12-Column UI Grid Overlay (fades smoothly) */}
            <div className="hidden md:grid grid-cols-12 gap-6 h-full opacity-55">
              {Array.from({ length: 12 }).map((_, cIdx) => (
                <motion.div
                  key={cIdx}
                  initial={{ scaleY: 0, opacity: 0 }}
                  animate={{ scaleY: 1, opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{
                    duration: 0.45,
                    delay: cIdx * 0.02,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  style={{
                    backgroundColor: subtleGridColor,
                    transformOrigin: cIdx % 2 === 0 ? 'top' : 'bottom',
                  }}
                  className="h-full"
                />
              ))}
            </div>

            {/* Horizontal & Vertical Figma Snap Crosshair Guidelines */}
            <motion.div
              initial={{ scaleX: 0, opacity: 0 }}
              animate={{ scaleX: 1, opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.55, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
              style={{ backgroundColor: lineColor, transformOrigin: 'left' }}
              className="absolute top-1/3 left-0 right-0 h-px"
            >
              <span className="hidden sm:inline-block absolute right-4 -top-4 font-mono-tabular text-[10px] font-bold bg-[#FF7138] text-[#181818] px-1.5 py-0.5">
                48px
              </span>
            </motion.div>

            <motion.div
              initial={{ scaleX: 0, opacity: 0 }}
              animate={{ scaleX: 1, opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.55, delay: 0.18, ease: [0.16, 1, 0.3, 1] }}
              style={{ backgroundColor: lineColor, transformOrigin: 'right' }}
              className="absolute top-2/3 left-0 right-0 h-px"
            >
              <span className="hidden sm:inline-block absolute left-6 -top-4 font-mono-tabular text-[10px] font-bold bg-[#FF7138] text-[#181818] px-1.5 py-0.5">
                Auto Gap · 32px
              </span>
            </motion.div>

            <motion.div
              initial={{ scaleY: 0, opacity: 0 }}
              animate={{ scaleY: 1, opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.55, delay: 0.14, ease: [0.16, 1, 0.3, 1] }}
              style={{ backgroundColor: lineColor, transformOrigin: 'top' }}
              className="absolute top-0 bottom-0 left-1/2 w-px"
            >
              <span className="hidden sm:inline-block absolute top-8 left-2 font-mono-tabular text-[10px] font-bold bg-[#0D99FF] text-white px-1.5 py-0.5 whitespace-nowrap">
                X: 720 · Center Snap
              </span>
            </motion.div>

            {/* Variant-specific UI/UX inspection box */}
            {(variant === 'hero' || variant === 'work' || variant === 'services') && (
              <motion.div
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={{ duration: 0.45, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
                className="hidden sm:block absolute left-[14%] right-[14%] top-[24%] bottom-[24%] border border-[#FF7138]/70"
              >
                <span className="absolute -top-5 right-0 font-mono-tabular text-[10px] font-bold bg-[#FF7138] text-[#181818] px-2 py-0.5">
                  {variant === 'hero'
                    ? 'Logo + Display Lockup · 100%'
                    : variant === 'work'
                    ? 'Portfolio Card · Radius 40px'
                    : 'Service Row · Sweep Matrix'}
                </span>
                <span className="absolute -top-1 -left-1 w-2 h-2 bg-white border border-[#FF7138]" />
                <span className="absolute -top-1 -right-1 w-2 h-2 bg-white border border-[#FF7138]" />
                <span className="absolute -bottom-1 -left-1 w-2 h-2 bg-white border border-[#FF7138]" />
                <span className="absolute -bottom-1 -right-1 w-2 h-2 bg-white border border-[#FF7138]" />
              </motion.div>
            )}
          </div>

          {/* 11–14 Collaborative Figma Designer Cursors */}
          {collaborators.map((collab) => (
            <motion.div
              key={collab.id}
              initial={{
                left: `${collab.startX}%`,
                top: `${collab.startY}%`,
                opacity: 0,
                scale: 0.65,
              }}
              animate={{
                left: [`${collab.startX}%`, `${collab.midX}%`, `${collab.endX}%`],
                top: [`${collab.startY}%`, `${collab.midY}%`, `${collab.endY}%`],
                opacity: [0, 1, 1, 0],
                scale: [0.65, 1, 1, 0.8],
              }}
              transition={{
                duration: Math.max(2.2, (durationMs - 150) / 1000),
                delay: collab.delay,
                times: [0, 0.14, 0.82, 1],
                ease: [0.16, 1, 0.3, 1],
              }}
              className="absolute will-change-transform"
            >
              <div className="relative flex flex-col items-start">
                {/* Crisp Figma SVG Cursor Arrow */}
                <svg
                  width="20"
                  height="22"
                  viewBox="0 0 20 22"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  className="drop-shadow-md"
                >
                  <path
                    d="M2.5 2L17.5 10.2L10.3 12.1L7.3 19.2L2.5 2Z"
                    fill={collab.color}
                    stroke="#FFFFFF"
                    strokeWidth="1.5"
                    strokeLinejoin="round"
                  />
                </svg>

                {/* Figma Collaborator Name Tag */}
                <div
                  style={{
                    backgroundColor: collab.color,
                    color: collab.textDark ? '#181818' : '#FFFFFF',
                  }}
                  className="ml-3.5 -mt-1 px-2 py-0.5 rounded-r-full rounded-bl-full shadow-md flex items-center gap-1.5 whitespace-nowrap"
                >
                  <span className="text-[11px] font-bold tracking-tight leading-none">
                    {collab.name}
                  </span>
                  <span className="text-[9px] font-mono-tabular opacity-80 leading-none">
                    {collab.role}
                  </span>
                  {collab.actionNote && (
                    <span className="hidden md:inline text-[9px] font-mono-tabular font-semibold opacity-90 border-l border-current/25 pl-1.5 leading-none">
                      {collab.actionNote}
                    </span>
                  )}
                </div>
              </div>
            </motion.div>
          ))}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/**
 * High-FPS interactive Figma designer pointer following the user's real cursor on desktop.
 * Automatically disabled on touch devices and prefers-reduced-motion.
 */
export function UserFigmaCursor() {
  const [enabled, setEnabled] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const [isPointerHover, setIsPointerHover] = useState(false);

  const mouseX = useMotionValue(-100);
  const mouseY = useMotionValue(-100);
  const smoothX = useSpring(mouseX, { stiffness: 700, damping: 42, mass: 0.25 });
  const smoothY = useSpring(mouseY, { stiffness: 700, damping: 42, mass: 0.25 });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const finePointer = window.matchMedia('(pointer: fine)').matches;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!finePointer || reduced) return;

    setEnabled(true);

    const onMove = (e: MouseEvent) => {
      mouseX.set(e.clientX);
      mouseY.set(e.clientY);
      setIsVisible(true);
      const target = e.target as HTMLElement | null;
      const interactive = Boolean(
        target?.closest('a, button, input, select, textarea, [role="button"]')
      );
      setIsPointerHover(interactive);
    };

    const onLeave = () => setIsVisible(false);

    window.addEventListener('mousemove', onMove, { passive: true });
    document.addEventListener('mouseleave', onLeave);

    return () => {
      window.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseleave', onLeave);
    };
  }, [mouseX, mouseY]);

  if (!enabled || !isVisible) return null;

  return (
    <motion.div
      aria-hidden="true"
      style={{
        x: smoothX,
        y: smoothY,
      }}
      className="fixed top-0 left-0 z-[92] pointer-events-none select-none hidden md:block"
    >
      <div className="relative flex flex-col items-start translate-x-1 translate-y-1">
        <svg
          width="18"
          height="20"
          viewBox="0 0 20 22"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={`transition-transform duration-150 ${
            isPointerHover ? 'scale-110' : 'scale-100'
          }`}
        >
          <path
            d="M2.5 2L17.5 10.2L10.3 12.1L7.3 19.2L2.5 2Z"
            fill="#FF7138"
            stroke="#181818"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
        </svg>
        <div className="ml-3 -mt-0.5 px-2 py-0.5 rounded-r-full rounded-bl-full bg-[#181818] text-[#F5F0E8] border border-[#FF7138]/70 shadow-md text-[10px] font-bold tracking-tight whitespace-nowrap flex items-center gap-1">
          <span>You</span>
          <span className="text-[#FF7138] font-mono-tabular">
            {isPointerHover ? 'Inspect' : 'UX'}
          </span>
        </div>
      </div>
    </motion.div>
  );
}
