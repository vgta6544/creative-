import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

interface MotionChoreographyProps {
  scopeRef: React.RefObject<HTMLElement | null>;
  refreshKey?: string | number;
}

function isLowEndDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as Navigator & {
    deviceMemory?: number;
    connection?: { saveData?: boolean };
  };
  if (nav.connection?.saveData) return true;
  if (typeof nav.hardwareConcurrency === 'number' && nav.hardwareConcurrency <= 2) return true;
  if (typeof nav.deviceMemory === 'number' && nav.deviceMemory <= 2) return true;
  return false;
}

export function MotionChoreography({
  scopeRef,
  refreshKey = '',
}: MotionChoreographyProps) {
  const progressBarRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const scope = scopeRef.current;
    if (!scope || typeof window === 'undefined') return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    const lowEnd = isLowEndDevice();

    // Scroll Progress Hairline & Marquee Velocity Boost
    let marqueeResetTimer = 0;

    const ctx = gsap.context(() => {
      if (progressBarRef.current) {
        gsap.set(progressBarRef.current, { scaleX: 0 });
        ScrollTrigger.create({
          start: 0,
          end: 'max',
          onUpdate: (self) => {
            if (progressBarRef.current) {
              progressBarRef.current.style.transform = `scaleX(${self.progress.toFixed(4)})`;
            }

            if (!prefersReduced && !lowEnd) {
              const velocity = Math.min(2.6, Math.abs(self.getVelocity()) / 900);
              const marqueeTrack = scope.querySelector<HTMLElement>('.animate-marquee-slow');
              if (marqueeTrack && typeof marqueeTrack.getAnimations === 'function') {
                const anims = marqueeTrack.getAnimations();
                const targetRate = 1 + velocity;
                anims.forEach((anim) => {
                  anim.playbackRate = targetRate;
                });
                window.clearTimeout(marqueeResetTimer);
                marqueeResetTimer = window.setTimeout(() => {
                  anims.forEach((anim) => {
                    anim.playbackRate = 1;
                  });
                }, 140);
              }
            }
          },
        });
      }

      if (prefersReduced) return;

      // 1. Hero Atmospheric Parallax + 3D Frame Depth
      const heroSection = scope.querySelector<HTMLElement>('[data-section="hero"]');
      if (heroSection && !lowEnd) {
        const orb1 = heroSection.querySelector<HTMLElement>('[data-anim="hero-orb-1"]');
        const orb2 = heroSection.querySelector<HTMLElement>('[data-anim="hero-orb-2"]');
        const grid = heroSection.querySelector<HTMLElement>('[data-anim="hero-grid"]');
        const hero3dFrame = heroSection.querySelector<HTMLElement>('[data-anim="hero-3d-frame"]');

        if (orb1) {
          gsap.to(orb1, {
            yPercent: 28,
            xPercent: 8,
            scale: 1.08,
            ease: 'none',
            scrollTrigger: {
              trigger: heroSection,
              start: 'top top',
              end: 'bottom top',
              scrub: 0.9,
            },
          });
        }
        if (orb2) {
          gsap.to(orb2, {
            yPercent: -24,
            xPercent: -8,
            scale: 1.1,
            ease: 'none',
            scrollTrigger: {
              trigger: heroSection,
              start: 'top top',
              end: 'bottom top',
              scrub: 0.9,
            },
          });
        }
        if (grid) {
          gsap.to(grid, {
            yPercent: 12,
            ease: 'none',
            scrollTrigger: {
              trigger: heroSection,
              start: 'top top',
              end: 'bottom top',
              scrub: 0.7,
            },
          });
        }
        if (hero3dFrame) {
          gsap.fromTo(
            hero3dFrame,
            { clipPath: 'inset(6% 0% 6% 0% round 16px)', scale: 0.97 },
            {
              clipPath: 'inset(0% 0% 0% 0% round 16px)',
              scale: 1,
              duration: 0.95,
              ease: 'power3.out',
            }
          );

          gsap.to(hero3dFrame, {
            yPercent: -6,
            ease: 'none',
            scrollTrigger: {
              trigger: heroSection,
              start: 'top top',
              end: 'bottom top',
              scrub: 0.8,
            },
          });
        }
      }

      // 2. Smooth Masked Heading Reveals (uses transform + clipPath so AgentAssemblyStage opacity never conflicts)
      const maskEls = gsap.utils.toArray<HTMLElement>(
        scope.querySelectorAll('[data-anim="mask-reveal"]')
      );
      maskEls.forEach((el) => {
        gsap.fromTo(
          el,
          { clipPath: 'inset(0 0 100% 0)', y: 18 },
          {
            clipPath: 'inset(0 0 0% 0)',
            y: 0,
            duration: 0.8,
            ease: 'power3.out',
            clearProps: 'clipPath,transform',
            scrollTrigger: {
              trigger: el,
              start: 'top 90%',
              once: true,
            },
          }
        );
      });

      // 3. Portfolio Image & Visual Frame Mask Reveal + Subtle Scroll Parallax
      const mediaFrames = gsap.utils.toArray<HTMLElement>(
        scope.querySelectorAll('[data-anim="media-mask"]')
      );
      mediaFrames.forEach((frame) => {
        gsap.fromTo(
          frame,
          { clipPath: 'inset(14% 0% 0% 0%)' },
          {
            clipPath: 'inset(0% 0% 0% 0%)',
            duration: 0.85,
            ease: 'power3.out',
            clearProps: 'clipPath',
            scrollTrigger: {
              trigger: frame,
              start: 'top 88%',
              once: true,
            },
          }
        );

        const img = frame.querySelector<HTMLElement>('img');
        if (img && !lowEnd) {
          gsap.fromTo(
            img,
            { scale: 1.12, yPercent: -4 },
            {
              scale: 1.0,
              yPercent: 4,
              ease: 'none',
              scrollTrigger: {
                trigger: frame,
                start: 'top bottom',
                end: 'bottom top',
                scrub: 0.75,
              },
            }
          );
        }
      });

      // 4. Staggered Pill / Tag Micro-Entrances
      const staggerContainers = gsap.utils.toArray<HTMLElement>(
        scope.querySelectorAll('[data-anim="stagger-children"]')
      );
      staggerContainers.forEach((container) => {
        const items = Array.from(container.children) as HTMLElement[];
        if (items.length === 0) return;
        gsap.from(items, {
          y: 14,
          duration: 0.5,
          stagger: 0.04,
          ease: 'power2.out',
          clearProps: 'transform',
          scrollTrigger: {
            trigger: container,
            start: 'top 92%',
            once: true,
          },
        });
      });
    }, scope);

    // 5. Magnetic Hover Movement + 3D Card Tilt (fine desktop pointers only)
    const cleanupFns: (() => void)[] = [];

    if (!prefersReduced && finePointer && !lowEnd) {
      const magneticNodes = Array.from(
        scope.querySelectorAll<HTMLElement>('[data-magnetic="true"]')
      );

      magneticNodes.forEach((el) => {
        const magState = { x: 0, y: 0 };
        const applyMag = () => {
          el.style.translate = `${magState.x.toFixed(2)}px ${magState.y.toFixed(2)}px`;
        };
        const strength = Number(el.dataset.magneticStrength || 8);

        const onMove = (e: PointerEvent) => {
          const rect = el.getBoundingClientRect();
          if (!rect.width || !rect.height) return;
          const relX = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
          const relY = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
          gsap.to(magState, {
            x: relX * strength,
            y: relY * strength,
            duration: 0.35,
            ease: 'power3.out',
            overwrite: 'auto',
            onUpdate: applyMag,
          });
        };

        const onLeave = () => {
          gsap.to(magState, {
            x: 0,
            y: 0,
            duration: 0.58,
            ease: 'elastic.out(1, 0.45)',
            overwrite: 'auto',
            onUpdate: applyMag,
            onComplete: () => {
              el.style.removeProperty('translate');
            },
          });
        };

        el.addEventListener('pointermove', onMove, { passive: true });
        el.addEventListener('pointerleave', onLeave, { passive: true });
        cleanupFns.push(() => {
          gsap.killTweensOf(magState);
          el.removeEventListener('pointermove', onMove);
          el.removeEventListener('pointerleave', onLeave);
          el.style.removeProperty('translate');
        });
      });

      const tiltNodes = Array.from(scope.querySelectorAll<HTMLElement>('[data-tilt="true"]'));
      tiltNodes.forEach((card) => {
        const rxTo = gsap.quickTo(card, 'rotationX', { duration: 0.36, ease: 'power2.out' });
        const ryTo = gsap.quickTo(card, 'rotationY', { duration: 0.36, ease: 'power2.out' });
        const yTo = gsap.quickTo(card, 'y', { duration: 0.36, ease: 'power2.out' });
        gsap.set(card, { transformPerspective: 900 });

        const onMove = (e: PointerEvent) => {
          const rect = card.getBoundingClientRect();
          if (!rect.width || !rect.height) return;
          const px = (e.clientX - rect.left) / rect.width;
          const py = (e.clientY - rect.top) / rect.height;
          const maxTilt = 4.6;
          rxTo((0.5 - py) * 2 * maxTilt);
          ryTo((px - 0.5) * 2 * maxTilt);
          yTo(-5);
          card.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
          card.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
          card.style.setProperty('--tilt-sheen', '1');
        };

        const onLeave = () => {
          card.style.setProperty('--tilt-sheen', '0');
          gsap.to(card, {
            rotationX: 0,
            rotationY: 0,
            y: 0,
            duration: 0.55,
            ease: 'power3.out',
            overwrite: 'auto',
          });
        };

        card.addEventListener('pointermove', onMove, { passive: true });
        card.addEventListener('pointerleave', onLeave, { passive: true });
        cleanupFns.push(() => {
          card.removeEventListener('pointermove', onMove);
          card.removeEventListener('pointerleave', onLeave);
          card.style.removeProperty('--mx');
          card.style.removeProperty('--my');
          card.style.removeProperty('--tilt-sheen');
          gsap.set(card, { clearProps: 'transform,rotationX,rotationY,y,transformPerspective' });
        });
      });
    }

    // 6. Click Ripple Feedback on Interactive Buttons / Links (works on desktop & mobile touch)
    const onPointerDownRipple = (e: PointerEvent) => {
      if (prefersReduced) return;
      const target = e.target;
      if (!(target instanceof Element)) return;
      const host = target.closest<HTMLElement>('[data-ripple="true"]');
      if (!host) return;

      const rect = host.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      const size = Math.max(rect.width, rect.height) * 2.1;
      const ripple = document.createElement('span');
      ripple.className = 'cb-btn-ripple';
      ripple.style.width = `${size}px`;
      ripple.style.height = `${size}px`;
      ripple.style.left = `${e.clientX - rect.left}px`;
      ripple.style.top = `${e.clientY - rect.top}px`;

      host.appendChild(ripple);
      window.setTimeout(() => {
        ripple.remove();
      }, 650);
    };

    scope.addEventListener('pointerdown', onPointerDownRipple, { passive: true });

    const refreshId = window.setTimeout(() => {
      ScrollTrigger.refresh();
    }, 120);

    return () => {
      window.clearTimeout(refreshId);
      window.clearTimeout(marqueeResetTimer);
      scope.removeEventListener('pointerdown', onPointerDownRipple);
      cleanupFns.forEach((fn) => fn());
      ctx.revert();
    };
  }, [scopeRef, refreshKey]);

  return (
    <div
      ref={progressBarRef}
      aria-hidden="true"
      className="cb-scroll-progress-bar"
    />
  );
}
