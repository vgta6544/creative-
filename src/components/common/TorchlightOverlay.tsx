import { useEffect, useRef } from 'react';
import { liveUserPointer } from '../../lib/pointerState';

interface TorchlightOverlayProps {
  active: boolean;
  showLampEmber?: boolean;
  onTurnLightsOn?: () => void;
}

export function TorchlightOverlay({
  active,
  showLampEmber = true,
  onTurnLightsOn,
}: TorchlightOverlayProps) {
  const darknessRef = useRef<HTMLDivElement | null>(null);
  const warmGlowRef = useRef<HTMLDivElement | null>(null);
  const emberRef = useRef<HTMLDivElement | null>(null);
  const activeRef = useRef(active);
  activeRef.current = active;
  const showEmberRef = useRef(showLampEmber);
  showEmberRef.current = showLampEmber;

  // Escape key turns room lights back ON if pressed in dark room
  useEffect(() => {
    if (!active || !onTurnLightsOn) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onTurnLightsOn();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [active, onTurnLightsOn]);

  useEffect(() => {
    if (!active) return;

    const maskEl = darknessRef.current;
    const glowEl = warmGlowRef.current;
    const emberEl = emberRef.current;
    if (!maskEl || !glowEl) return;

    const lampEl = document.querySelector<HTMLElement>('[data-lamp-switch="true"]');
    const lampRect = lampEl?.getBoundingClientRect();

    let tx =
      liveUserPointer.active && liveUserPointer.x >= 0
        ? liveUserPointer.x
        : lampRect
          ? lampRect.left + lampRect.width / 2
          : window.innerWidth / 2;
    let ty =
      liveUserPointer.active && liveUserPointer.y >= 0
        ? liveUserPointer.y
        : lampRect
          ? lampRect.top + lampRect.height * 0.72
          : window.innerHeight / 2;

    // Primary sharp torch core (snappy 0-lag tracking) + lagged warm volumetric bloom
    let cx = tx;
    let cy = ty;
    let bx = tx;
    let by = ty;

    let clickBoost = 0;
    let openProgress = 0;
    let rafId = 0;
    let lastTime = performance.now();

    const syncFromPointer = (clientX: number, clientY: number) => {
      tx = clientX;
      ty = clientY;
      liveUserPointer.x = clientX;
      liveUserPointer.y = clientY;
      liveUserPointer.active = true;
      liveUserPointer.lastMovedAt = performance.now();
    };

    const onPointerMove = (e: PointerEvent) => {
      syncFromPointer(e.clientX, e.clientY);
    };

    const onPointerDown = (e: PointerEvent) => {
      syncFromPointer(e.clientX, e.clientY);
      clickBoost = 1;
    };

    const onTouchMove = (e: TouchEvent) => {
      const t = e.touches[0];
      if (t) {
        syncFromPointer(t.clientX, t.clientY);
      }
    };

    const updateEmberPos = () => {
      if (!emberEl) return;
      if (!showEmberRef.current) {
        emberEl.style.opacity = '0';
        return;
      }
      const emberNode = document.querySelector<HTMLElement>('[data-lamp-ember="true"]');
      if (!emberNode) {
        emberEl.style.opacity = '0';
        return;
      }
      const r = emberNode.getBoundingClientRect();
      const ex = r.left + r.width / 2;
      const ey = r.top + r.height / 2;
      emberEl.style.opacity = '1';
      emberEl.style.transform = `translate3d(${ex.toFixed(1)}px, ${ey.toFixed(1)}px, 0)`;
    };

    updateEmberPos();
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('resize', updateEmberPos, { passive: true });
    window.addEventListener('scroll', updateEmberPos, { passive: true });

    const tick = (now: number) => {
      if (!activeRef.current) return;
      const dt = Math.min(48, now - lastTime);
      lastTime = now;

      // Smooth 320ms torch turn-on bloom when room lights drop dark
      if (openProgress < 1) {
        openProgress = Math.min(1, openProgress + dt / 320);
      }
      const easeOpen = 1 - Math.pow(1 - openProgress, 3);

      // Decay click spotlight boost smoothly
      clickBoost = Math.max(0, clickBoost - dt / 280);

      // Sync latest global pointer position if moved externally
      if (liveUserPointer.active && liveUserPointer.x >= 0 && liveUserPointer.y >= 0) {
        tx = liveUserPointer.x;
        ty = liveUserPointer.y;
      }

      cx += (tx - cx) * Math.min(1, dt * 0.048);
      cy += (ty - cy) * Math.min(1, dt * 0.048);
      bx += (tx - bx) * Math.min(1, dt * 0.014);
      by += (ty - by) * Math.min(1, dt * 0.014);

      const compactScreen = window.innerWidth < 640;
      const baseInner = compactScreen ? 95 : 132;
      const baseOuter = compactScreen ? 210 : 285;
      const boostPx = clickBoost * 36;

      const rCore = Math.max(12, (baseInner + boostPx) * easeOpen);
      const rMid = Math.max(24, (baseInner + 68 + boostPx * 1.15) * easeOpen);
      const rOuter = Math.max(36, (baseOuter + boostPx * 1.3) * easeOpen);

      maskEl.style.background = `radial-gradient(circle ${rOuter.toFixed(1)}px at ${cx.toFixed(
        1
      )}px ${cy.toFixed(1)}px,
        rgba(3, 3, 5, 0) 0%,
        rgba(3, 3, 5, 0.06) ${((rCore / rOuter) * 100).toFixed(1)}%,
        rgba(3, 3, 5, 0.62) ${((rMid / rOuter) * 100).toFixed(1)}%,
        rgba(2, 2, 4, 0.985) 100%)`;

      // Trailing warm tungsten flashlight beam haze around the lit circle
      const glowRadius = rOuter * 1.06;
      glowEl.style.background = `radial-gradient(circle ${glowRadius.toFixed(1)}px at ${bx.toFixed(
        1
      )}px ${by.toFixed(
        1
      )}px, rgba(255, 224, 140, ${(0.12 + clickBoost * 0.08).toFixed(
        3
      )}) 0%, rgba(255, 113, 56, 0.07) 42%, rgba(255, 113, 56, 0) 76%)`;

      updateEmberPos();
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('resize', updateEmberPos);
      window.removeEventListener('scroll', updateEmberPos);
    };
  }, [active]);

  if (!active) return null;

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-[85] pointer-events-none select-none overflow-hidden"
    >
      {/* Full-viewport pitch darkness with optical flashlight spotlight cutout */}
      <div
        ref={darknessRef}
        className="absolute inset-0"
        style={{ background: 'rgba(2, 2, 4, 0.985)' }}
      />

      {/* Warm tungsten beam aura slightly lagging behind sharp core */}
      <div ref={warmGlowRef} className="absolute inset-0 mix-blend-screen" />

      {/* Subtle standby ember pinpoint on the hanging lamp knob so user can always spot the switch */}
      <div
        ref={emberRef}
        className="absolute top-0 left-0 -ml-5 -mt-5 w-10 h-10 rounded-full opacity-0 transition-opacity duration-300"
        style={{
          background:
            'radial-gradient(circle, rgba(255, 224, 130, 0.72) 0%, rgba(255, 113, 56, 0.34) 38%, rgba(255, 113, 56, 0) 72%)',
        }}
      />
    </div>
  );
}
