import { AnimatePresence, motion } from 'motion/react';

export function CurtainTransition({ isTransitioning }: { isTransitioning: boolean }) {
  return (
    <AnimatePresence>
      {isTransitioning && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-[95] pointer-events-none flex items-center justify-center"
        >
          <div className="absolute inset-0 grid grid-cols-5">
            {[0, 1, 2, 3, 4].map((col) => (
              <motion.div
                key={col}
                initial={{ scaleY: 0 }}
                animate={{ scaleY: 1 }}
                exit={{ scaleY: 0 }}
                style={{ transformOrigin: col % 2 === 0 ? 'top' : 'bottom' }}
                transition={{
                  duration: 0.34,
                  delay: col * 0.045,
                  ease: [0.76, 0, 0.24, 1],
                }}
                className={col === 2 ? 'bg-[#FF7138] h-full' : 'bg-[#181818] h-full'}
              />
            ))}
          </div>

          <motion.div
            initial={{ opacity: 0, scale: 0.85, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 1.08, y: -16 }}
            transition={{ duration: 0.28, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 px-6 py-3 bg-[#181818] text-[#F5F0E8] border border-[#FF7138]/50 font-display text-xl sm:text-3xl font-extrabold tracking-tight"
          >
            CREATIVE BOOST
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
