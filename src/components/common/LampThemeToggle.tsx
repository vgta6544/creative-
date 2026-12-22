import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion, useSpring } from 'motion/react';
import { useTheme } from '../../context/ThemeContext';

const PULL_THRESHOLD_PX = 18;
const MAX_PULL_PX = 42;

function playPullClickSound(turningOn: boolean) {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(turningOn ? 640 : 420, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(turningOn ? 920 : 240, ctx.currentTime + 0.045);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.055);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.06);
    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 150);
  } catch {
    // ignore audio restrictions
  }
}

export function LampThemeToggle() {
  const { isLightsOut, toggleLights } = useTheme();
  const isLightOn = !isLightsOut;

  const [pullPx, setPullPx] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [justSwitched, setJustSwitched] = useState(false);

  const startYRef = useRef(0);
  const movedDistRef = useRef(0);
  const crossedThresholdRef = useRef(false);
  const activePointerIdRef = useRef<number | null>(null);
  const dragRootRef = useRef<HTMLDivElement | null>(null);

  const cordSpring = useSpring(0, { stiffness: 420, damping: 22, mass: 0.65 });
  const shadeTiltSpring = useSpring(0, { stiffness: 260, damping: 16 });

  useEffect(() => {
    cordSpring.set(pullPx);
    shadeTiltSpring.set(Math.min(8, pullPx * 0.16));
  }, [pullPx, cordSpring, shadeTiltSpring]);

  const fireSwitch = useCallback(() => {
    // Switching from OFF -> ON plays brighter high click; ON -> OFF plays deeper click
    playPullClickSound(isLightsOut);
    setJustSwitched(true);
    toggleLights();
    window.setTimeout(() => setJustSwitched(false), 380);
  }, [isLightsOut, toggleLights]);

  const runClickPullAnimation = useCallback(() => {
    setPullPx(26);
    window.setTimeout(() => {
      fireSwitch();
      setPullPx(0);
    }, 150);
  }, [fireSwitch]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.preventDefault();
    activePointerIdRef.current = e.pointerId;
    startYRef.current = e.clientY;
    movedDistRef.current = 0;
    crossedThresholdRef.current = false;
    setIsDragging(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore capture errors
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || activePointerIdRef.current !== e.pointerId) return;
    const dy = e.clientY - startYRef.current;
    movedDistRef.current = Math.max(movedDistRef.current, Math.abs(dy));
    const clamped = Math.max(0, Math.min(MAX_PULL_PX, dy * 0.85));
    setPullPx(clamped);

    if (clamped >= PULL_THRESHOLD_PX && !crossedThresholdRef.current) {
      crossedThresholdRef.current = true;
      fireSwitch();
    }
  };

  const finishPointer = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || activePointerIdRef.current !== e.pointerId) return;
    activePointerIdRef.current = null;
    setIsDragging(false);

    const wasClick = movedDistRef.current < 6;
    if (wasClick && !crossedThresholdRef.current) {
      runClickPullAnimation();
    } else {
      setPullPx(0);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      runClickPullAnimation();
    }
  };

  const cordHeight = 24 + pullPx;

  return (
    <div
      ref={dragRootRef}
      role="switch"
      tabIndex={0}
      aria-checked={isLightOn}
      aria-label={
        isLightOn
          ? 'Click or pull lamp cord to turn off lights and enable Torchlight Mode'
          : 'Click or pull lamp cord to turn room lights back on'
      }
      title={
        isLightOn
          ? 'Turn off room light (Cursor Torchlight)'
          : 'Turn room light back ON'
      }
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishPointer}
      onPointerCancel={finishPointer}
      onKeyDown={handleKeyDown}
      data-lamp-switch="true"
      data-b="box"
      data-cursor-dock="header"
      className="pointer-events-auto relative select-none touch-none flex flex-col items-center px-2.5 pt-0 pb-1.5 cursor-grab active:cursor-grabbing group focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF7138]"
    >
      {/* Warm downward light cone when lamp is ON */}
      <motion.div
        aria-hidden="true"
        initial={false}
        animate={{
          opacity: isLightOn ? (justSwitched ? 0.95 : 0.65) : 0,
          scaleY: isLightOn ? 1 : 0.6,
        }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        className="pointer-events-none absolute top-[28px] w-20 h-24 origin-top"
        style={{
          background:
            'radial-gradient(ellipse at 50% 0%, rgba(255, 214, 102, 0.55) 0%, rgba(255, 113, 56, 0.22) 45%, rgba(255, 113, 56, 0) 78%)',
          clipPath: 'polygon(30% 0%, 70% 0%, 100% 100%, 0% 100%)',
        }}
      />

      {/* Ceiling mount + stem */}
      <div className="w-7 h-1.5 bg-[#181818] border border-[#F5F0E8]/35 shadow-sm" />
      <div className="w-[2px] h-2 bg-[#F5F0E8] ring-1 ring-[#181818]/45" />

      {/* Architectural studio pendant lamp shade */}
      <motion.div
        style={{ rotate: shadeTiltSpring }}
        className="relative flex flex-col items-center origin-top drop-shadow-[0_2px_6px_rgba(0,0,0,0.45)]"
      >
        <svg
          width="38"
          height="24"
          viewBox="0 0 38 24"
          fill="none"
          aria-hidden="true"
        >
          {/* Socket cap */}
          <rect x="15" y="0" width="8" height="4" rx="1" fill="#FF7138" />
          {/* Lamp dome/cone shade */}
          <path
            d="M14 4H24L35 19H3L14 4Z"
            fill="#181818"
            stroke="#F5F0E8"
            strokeOpacity="0.65"
            strokeWidth="1.2"
          />
          {/* Glowing or unlit bulb inside rim */}
          <ellipse
            cx="19"
            cy="20"
            rx="5.5"
            ry="3.2"
            fill={isLightOn ? '#FFE082' : '#2E2E2E'}
            stroke={isLightOn ? '#FF7138' : '#777777'}
            strokeWidth="1"
          />
          {isLightOn && (
            <ellipse cx="19" cy="19.5" rx="3" ry="1.5" fill="#FFF8E1" />
          )}
        </svg>

        {/* Hanging beaded pull-cord + tactile finial knob */}
        <div className="relative flex flex-col items-center -mt-0.5 ml-3.5">
          {/* Beaded cord line that stretches smoothly on pull */}
          <motion.div
            style={{ height: cordHeight }}
            className="w-[3px] border-l-2 border-dotted border-[#F5F0E8] drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)] transition-[height] duration-75"
          />

          {/* Tactile pull knob */}
          <motion.div
            data-lamp-ember="true"
            animate={{
              scale: isDragging ? 1.18 : 1,
              backgroundColor: isLightOn ? '#FF7138' : '#FFE082',
            }}
            transition={{ duration: 0.16 }}
            className="w-3.5 h-4 rounded-full border-2 border-[#181818] shadow-[0_2px_6px_rgba(0,0,0,0.5)] flex items-center justify-center group-hover:scale-110 transition-transform"
          >
            <span className="w-1 h-1 rounded-full bg-[#181818]/65" />
          </motion.div>
        </div>
      </motion.div>

      {/* Subtle hover indicator */}
      <span className="mt-1 px-1.5 py-0.5 bg-[#181818] border border-[#F5F0E8]/20 text-[#F5F0E8] text-[9px] font-mono-tabular font-bold tracking-wider uppercase opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none">
        {isLightOn ? 'Lights Off' : 'Lights On'}
      </span>
    </div>
  );
}
