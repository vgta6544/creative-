import { useEffect, useRef, useState } from 'react';
import { motion, useInView } from 'motion/react';

export type SectionCurtainVariant =
  | 'split-horizontal'
  | 'blinds-vertical'
  | 'staircase-orange'
  | 'iris-vertical'
  | 'blueprint-diagonal';

interface SectionCurtainProps {
  variant: SectionCurtainVariant;
  onReveal?: () => void;
}

const EASE_K72 = [0.76, 0, 0.24, 1] as const;

/**
 * Distinct scroll-triggered curtain reveals for each page section.
 * Fires once when a section enters the viewport, immediately parts away to reveal
 * the section content, and invokes `onReveal` so the section's 3-second Figma
 * multiplayer cursor burst launches cleanly.
 */
export function SectionCurtain({ variant, onReveal }: SectionCurtainProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inView = useInView(containerRef, { once: true, amount: 0.1 });
  const [done, setDone] = useState(false);
  const revealedRef = useRef(false);

  useEffect(() => {
    if (!inView || revealedRef.current) return;
    revealedRef.current = true;
    onReveal?.();

    const timer = window.setTimeout(() => {
      setDone(true);
    }, 950);
    return () => window.clearTimeout(timer);
  }, [inView, onReveal]);

  if (done) {
    return <div ref={containerRef} aria-hidden="true" className="hidden" />;
  }

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-20 overflow-hidden"
    >
      {variant === 'split-horizontal' && (
        <div className="absolute inset-0 grid grid-cols-2">
          <motion.div
            initial={{ x: '0%' }}
            animate={inView ? { x: '-102%' } : { x: '0%' }}
            transition={{ duration: 0.72, ease: EASE_K72 }}
            className="h-full bg-[#181818] border-r-4 border-[#FF7138]"
          />
          <motion.div
            initial={{ x: '0%' }}
            animate={inView ? { x: '102%' } : { x: '0%' }}
            transition={{ duration: 0.72, ease: EASE_K72 }}
            className="h-full bg-[#181818] border-l-4 border-[#FF7138]"
          />
        </div>
      )}

      {variant === 'blinds-vertical' && (
        <div className="absolute inset-0 grid grid-cols-6">
          {[0, 1, 2, 3, 4, 5].map((col) => (
            <motion.div
              key={col}
              initial={{ scaleY: 1 }}
              animate={inView ? { scaleY: 0 } : { scaleY: 1 }}
              style={{ transformOrigin: col % 2 === 0 ? 'top' : 'bottom' }}
              transition={{
                duration: 0.62,
                delay: col * 0.055,
                ease: EASE_K72,
              }}
              className={
                col % 3 === 1
                  ? 'h-full bg-[#FF7138]'
                  : 'h-full bg-[#181818]'
              }
            />
          ))}
        </div>
      )}

      {variant === 'staircase-orange' && (
        <div className="absolute inset-0 flex flex-col">
          {[0, 1, 2, 3, 4].map((row) => (
            <motion.div
              key={row}
              initial={{ x: '0%' }}
              animate={
                inView
                  ? { x: row % 2 === 0 ? '-105%' : '105%' }
                  : { x: '0%' }
              }
              transition={{
                duration: 0.68,
                delay: row * 0.05,
                ease: EASE_K72,
              }}
              className={`flex-1 w-full ${
                row === 2
                  ? 'bg-[#FF7138]'
                  : 'bg-[#181818] border-b border-[#F5F0E8]/10'
              }`}
            />
          ))}
        </div>
      )}

      {variant === 'iris-vertical' && (
        <div className="absolute inset-0 flex flex-col">
          <motion.div
            initial={{ y: '0%' }}
            animate={inView ? { y: '-102%' } : { y: '0%' }}
            transition={{ duration: 0.7, ease: EASE_K72 }}
            className="flex-1 bg-[#FF7138] border-b-4 border-[#181818]"
          />
          <motion.div
            initial={{ y: '0%' }}
            animate={inView ? { y: '102%' } : { y: '0%' }}
            transition={{ duration: 0.7, ease: EASE_K72 }}
            className="flex-1 bg-[#F5F0E8] border-t-4 border-[#181818]"
          />
        </div>
      )}

      {variant === 'blueprint-diagonal' && (
        <motion.div
          initial={{ x: '0%', skewX: 0 }}
          animate={inView ? { x: '112%', skewX: -6 } : { x: '0%', skewX: 0 }}
          transition={{ duration: 0.76, ease: EASE_K72 }}
          className="absolute inset-y-0 -left-16 -right-16 bg-[#181818] border-l-8 border-[#FF7138] grid grid-cols-12"
        >
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} className="border-r border-[#F5F0E8]/10 h-full" />
          ))}
        </motion.div>
      )}
    </div>
  );
}
