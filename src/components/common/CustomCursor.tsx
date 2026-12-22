import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import {
  CursorSectionId,
  getGlobalCursorContext,
  liveUserPointer,
  subscribeGlobalCursorContext,
} from '../../lib/pointerState';

type CursorMode = 'arrow' | 'cross' | 'ibeam';
type CursorTargetKind =
  | 'background'
  | 'nav'
  | 'link'
  | 'button'
  | 'project'
  | 'service'
  | 'clickable'
  | 'image'
  | 'text'
  | 'input';

interface CustomCursorProps {
  activeSection?: CursorSectionId;
  isSectionTransitioning?: boolean;
  torchActive?: boolean;
}

interface SectionCursorTheme {
  color: string;
  bgBadge: string;
  textColor: string;
}

const SECTION_CURSOR_THEMES: Record<CursorSectionId, SectionCursorTheme> = {
  hero: { color: '#FF7138', bgBadge: 'explore', textColor: '#07070B' },
  about: { color: '#FFB02E', bgBadge: 'zohair', textColor: '#07070B' },
  services: { color: '#22D3EE', bgBadge: 'craft', textColor: '#07070B' },
  work: { color: '#FF7138', bgBadge: 'work', textColor: '#07070B' },
  skills: { color: '#22D3EE', bgBadge: 'tools', textColor: '#07070B' },
  testimonials: { color: '#D07BFF', bgBadge: 'proof', textColor: '#07070B' },
  contact: { color: '#22D3EE', bgBadge: 'brief', textColor: '#07070B' },
  footer: { color: '#FF7138', bgBadge: 'top', textColor: '#07070B' },
  menu: { color: '#FF7138', bgBadge: 'menu', textColor: '#07070B' },
  admin: { color: '#FF7138', bgBadge: 'studio', textColor: '#07070B' },
  auth: { color: '#22D3EE', bgBadge: 'sign in', textColor: '#07070B' },
};

interface ResolvedCursorState {
  mode: CursorMode;
  kind: CursorTargetKind;
  badge: string;
  section: CursorSectionId;
  accentColor: string;
  badgeTextColor: string;
  onAccentSurface: boolean;
  onLightSurface: boolean;
}

const DEFAULT_STATE: ResolvedCursorState = {
  mode: 'arrow',
  kind: 'background',
  badge: 'explore',
  section: 'hero',
  accentColor: '#FF7138',
  badgeTextColor: '#07070B',
  onAccentSurface: false,
  onLightSurface: false,
};

function parseRgb(color: string): [number, number, number, number] | null {
  const m = color.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/i);
  if (!m) return null;
  return [Number(m[1]), Number(m[2]), Number(m[3]), m[4] !== undefined ? Number(m[4]) : 1];
}

function detectSurfaceContrast(el: Element | null): {
  onAccentSurface: boolean;
  onLightSurface: boolean;
} {
  let curr: Element | null = el;
  let depth = 0;
  let onAccentSurface = false;
  let onLightSurface = false;

  while (curr && depth < 8) {
    if (curr instanceof HTMLElement) {
      const cls = curr.className;
      if (
        typeof cls === 'string' &&
        (cls.includes('bg-[#FF7138]') || cls.includes('bg-[#ff7138]'))
      ) {
        onAccentSurface = true;
        break;
      }

      const bg = window.getComputedStyle(curr).backgroundColor;
      const rgba = bg ? parseRgb(bg) : null;
      if (rgba && rgba[3] > 0.25) {
        const [r, g, b] = rgba;
        if (r >= 235 && g >= 95 && g <= 145 && b <= 85) {
          onAccentSurface = true;
          break;
        }
        // Relative luminance check for light/cream admin surfaces
        const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        if (lum > 0.62) {
          onLightSurface = true;
          break;
        }
        if (lum < 0.35) {
          onLightSurface = false;
          break;
        }
      }
    }
    curr = curr.parentElement;
    depth++;
  }

  return { onAccentSurface, onLightSurface };
}

function hasDirectTextContent(el: Element): boolean {
  for (let i = 0; i < el.childNodes.length; i++) {
    const node = el.childNodes[i];
    if (node.nodeType === Node.TEXT_NODE && node.textContent && node.textContent.trim().length > 0) {
      return true;
    }
  }
  return false;
}

function resolveElementSection(
  target: Element | null,
  fallbackSection: CursorSectionId
): CursorSectionId {
  if (fallbackSection === 'menu' || fallbackSection === 'admin' || fallbackSection === 'auth') {
    return fallbackSection;
  }
  const sectionHost = target?.closest<HTMLElement>('[data-section]');
  const attr = sectionHost?.dataset.section as CursorSectionId | undefined;
  if (attr && SECTION_CURSOR_THEMES[attr]) {
    return attr;
  }
  return fallbackSection;
}

function resolveCursorState(
  target: EventTarget | null,
  fallbackSection: CursorSectionId
): ResolvedCursorState {
  if (!(target instanceof Element)) {
    const theme = SECTION_CURSOR_THEMES[fallbackSection];
    return {
      ...DEFAULT_STATE,
      section: fallbackSection,
      badge: theme.bgBadge,
      accentColor: theme.color,
      badgeTextColor: theme.textColor,
      onLightSurface: fallbackSection === 'admin',
    };
  }

  const section = resolveElementSection(target, fallbackSection);
  const theme = SECTION_CURSOR_THEMES[section];
  const { onAccentSurface, onLightSurface } = detectSurfaceContrast(target);

  // 1. Editable form inputs & textareas -> Crisp I-beam cursor
  const inputEl = target.closest(
    'input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="file"]):not([type="submit"]):not([type="button"]), textarea, [contenteditable="true"]'
  );
  if (inputEl) {
    return {
      mode: 'ibeam',
      kind: 'input',
      badge: 'type',
      section,
      accentColor: theme.color,
      badgeTextColor: theme.textColor,
      onAccentSurface,
      onLightSurface,
    };
  }

  // 2. Navigation Links & Header/Menu Triggers -> Dedicated Nav state
  const navInteractiveEl = target.closest<HTMLElement>(
    'header a, header button, nav a, nav button, [data-cursor-section], [data-nav="true"]'
  );
  if (navInteractiveEl) {
    const menuTarget = navInteractiveEl.dataset.cursorSection;
    const ariaLabel = navInteractiveEl.getAttribute('aria-label')?.toLowerCase() || '';
    const textLabel = navInteractiveEl.textContent?.trim().toLowerCase() || '';
    let badge = 'nav';
    let targetColor = theme.color;

    if (menuTarget) {
      badge = menuTarget;
      const previewTheme = SECTION_CURSOR_THEMES[menuTarget as CursorSectionId];
      if (previewTheme) targetColor = previewTheme.color;
    } else if (navInteractiveEl.dataset.lampSwitch === 'true') {
      badge = 'lamp';
      targetColor = '#FFE082';
    } else if (textLabel === 'menu' || ariaLabel.includes('menu')) {
      badge = 'menu';
      targetColor = '#22D3EE';
    } else if (ariaLabel.includes('close') || textLabel === 'close') {
      badge = 'close';
    } else if (textLabel.includes('admin')) {
      badge = 'admin';
      targetColor = '#22D3EE';
    } else if (textLabel.includes('zohair')) {
      badge = 'top';
    } else if (navInteractiveEl.tagName === 'A') {
      const href = navInteractiveEl.getAttribute('href') || '';
      if (href.startsWith('#') && href.length > 1) {
        badge = href.slice(1);
      } else {
        badge = 'open';
      }
    }

    return {
      mode: 'arrow',
      kind: 'nav',
      badge,
      section,
      accentColor: targetColor,
      badgeTextColor: theme.textColor,
      onAccentSurface,
      onLightSurface,
    };
  }

  // 3. Skills / Clickable Card Wrappers vs Portfolio Cards vs Service Cards vs Direct Buttons/Links
  // Check explicit direct buttons & anchor links first so buttons inside Service/Project cards respond as buttons/links
  const directControl = target.closest<HTMLElement>(
    'a, button, select, [role="button"], [role="switch"], input[type="checkbox"], input[type="radio"], input[type="submit"], input[type="button"], summary'
  );

  // Check if the directControl itself is actually a card container (e.g. Skills Matrix button card)
  const isSkillCardButton =
    directControl?.tagName === 'BUTTON' &&
    directControl.dataset.tilt === 'true' &&
    section === 'skills';

  if (directControl && !isSkillCardButton) {
    const isLink = directControl.tagName === 'A';
    const isLamp = directControl.dataset.lampSwitch === 'true';
    const ariaLabel = directControl.getAttribute('aria-label')?.toLowerCase() || '';
    const textLabel = directControl.textContent?.trim().toLowerCase() || '';
    const href = isLink ? directControl.getAttribute('href') || '' : '';

    let badge = isLink ? 'open' : isLamp ? 'lamp' : 'click';
    let targetColor = isLamp ? '#FFE082' : theme.color;

    if (isLink) {
      if (href.includes('wa.me')) {
        badge = 'whatsapp';
        targetColor = '#25D366';
      } else if (href.startsWith('mailto:')) {
        badge = 'mail';
        targetColor = '#22D3EE';
      } else if (href.startsWith('tel:')) {
        badge = 'call';
        targetColor = '#FF7138';
      } else if (textLabel.includes('back') || textLabel.includes('top')) {
        badge = 'top';
      }
    } else if (ariaLabel.includes('close') || textLabel === 'close') {
      badge = 'close';
    } else if (ariaLabel.includes('previous')) {
      badge = 'prev';
    } else if (ariaLabel.includes('next')) {
      badge = 'next';
    } else if (directControl.tagName === 'SELECT') {
      badge = 'pick';
    } else if (textLabel.includes('start project')) {
      badge = 'start';
    } else if (section === 'contact' && directControl.getAttribute('type') === 'submit') {
      badge = 'send';
    } else if (textLabel.includes('explore')) {
      badge = 'work';
    }

    return {
      mode: 'arrow',
      kind: isLink ? 'link' : 'button',
      badge,
      section,
      accentColor: targetColor,
      badgeTextColor: theme.textColor,
      onAccentSurface,
      onLightSurface,
    };
  }

  // 4. Portfolio Project Card -> Crosshair inspection cursor + Figma corner brackets
  const articleCard = target.closest<HTMLElement>('article.group, [data-cursor-kind]');
  if (articleCard) {
    const explicitKind = articleCard.dataset.cursorKind;
    const inServices =
      explicitKind === 'service' || Boolean(articleCard.closest('[data-section="services"]'));
    const inTestimonials = Boolean(articleCard.closest('[data-section="testimonials"]'));

    if (inServices) {
      return {
        mode: 'arrow',
        kind: 'service',
        badge: 'craft',
        section,
        accentColor: '#22D3EE',
        badgeTextColor: '#07070B',
        onAccentSurface,
        onLightSurface,
      };
    }

    if (!inTestimonials) {
      return {
        mode: 'cross',
        kind: 'project',
        badge: 'view',
        section,
        accentColor: theme.color,
        badgeTextColor: theme.textColor,
        onAccentSurface,
        onLightSurface,
      };
    }
  }

  // 5. Clickable cards (e.g., Skills Matrix buttons, Testimonials cards with tilt, .cursor-pointer non-text divs)
  if (
    isSkillCardButton ||
    target.closest('[data-tilt="true"], [role="tab"], .cursor-pointer')
  ) {
    const cardHost = target.closest<HTMLElement>('[data-tilt="true"], [role="tab"], .cursor-pointer');
    const isMediaInsideCard = Boolean(
      target.closest('img, picture, video, canvas, [data-anim="media-mask"]')
    );
    if (!isMediaInsideCard && cardHost) {
      return {
        mode: 'arrow',
        kind: 'clickable',
        badge: section === 'skills' ? 'inspect' : 'select',
        section,
        accentColor: theme.color,
        badgeTextColor: theme.textColor,
        onAccentSurface,
        onLightSurface,
      };
    }
  }

  // 6. Images, 3D WebGL Canvas & Visual Media Frames -> Crosshair tool cursor + corner brackets
  const mediaEl = target.closest(
    'img, picture, video, canvas, [data-anim="media-mask"], [data-anim="hero-3d-frame"], .aspect-\\[4\\/3\\], .aspect-\\[16\\/9\\]'
  );
  if (mediaEl) {
    const isCanvas = mediaEl.tagName === 'CANVAS' || Boolean(mediaEl.querySelector('canvas'));
    if (
      mediaEl.tagName === 'IMG' ||
      mediaEl.tagName === 'PICTURE' ||
      mediaEl.tagName === 'VIDEO' ||
      isCanvas ||
      mediaEl.querySelector('img') !== null
    ) {
      return {
        mode: 'cross',
        kind: 'image',
        badge: isCanvas ? '3d view' : 'frame',
        section,
        accentColor: isCanvas ? '#22D3EE' : theme.color,
        badgeTextColor: theme.textColor,
        onAccentSurface,
        onLightSurface,
      };
    }
  }

  // 7. Readable text blocks -> Clean I-beam reading state
  const textEl = target.closest('h1, h2, h3, h4, h5, h6, p, blockquote, li, label, pre');
  if (textEl || (target.tagName === 'SPAN' && hasDirectTextContent(target))) {
    return {
      mode: 'ibeam',
      kind: 'text',
      badge: '',
      section,
      accentColor: theme.color,
      badgeTextColor: theme.textColor,
      onAccentSurface,
      onLightSurface,
    };
  }

  // 8. Canvas Background -> Section-tailored Figma arrow + contextual label
  return {
    mode: 'arrow',
    kind: 'background',
    badge: theme.bgBadge,
    section,
    accentColor: theme.color,
    badgeTextColor: theme.textColor,
    onAccentSurface,
    onLightSurface,
  };
}

export function CustomCursor({
  activeSection,
  isSectionTransitioning,
  torchActive = false,
}: CustomCursorProps) {
  const pointerRef = useRef<HTMLDivElement | null>(null);
  const innerRef = useRef<HTMLDivElement | null>(null);
  const followerRef = useRef<HTMLDivElement | null>(null);
  const followerInnerRef = useRef<HTMLDivElement | null>(null);
  const badgeRef = useRef<HTMLSpanElement | null>(null);
  const arrowFillRef = useRef<SVGPathElement | null>(null);
  const trailRefs = useRef<(HTMLSpanElement | null)[]>([]);

  const initialCtx = getGlobalCursorContext();
  const activeSectionRef = useRef<CursorSectionId>(activeSection ?? initialCtx.section);
  const torchActiveRef = useRef<boolean>(torchActive);
  const refreshHoverRef = useRef<(() => void) | null>(null);

  const syncSectionToDom = (nextSec: CursorSectionId, transitioning: boolean) => {
    const prev = activeSectionRef.current;
    activeSectionRef.current = nextSec;

    if (prev !== nextSec && pointerRef.current) {
      pointerRef.current.classList.remove('cb-section-shift');
      void pointerRef.current.offsetWidth;
      pointerRef.current.classList.add('cb-section-shift');
    }

    if (pointerRef.current) {
      pointerRef.current.dataset.transitioning = transitioning ? 'true' : 'false';
    }
    if (followerRef.current) {
      followerRef.current.dataset.transitioning = transitioning ? 'true' : 'false';
    }

    refreshHoverRef.current?.();
  };

  // Sync optional explicit props
  useEffect(() => {
    if (activeSection !== undefined || isSectionTransitioning !== undefined) {
      const ctx = getGlobalCursorContext();
      syncSectionToDom(
        activeSection ?? ctx.section,
        isSectionTransitioning ?? ctx.transitioning
      );
    }
  }, [activeSection, isSectionTransitioning]);

  // Subscribe to global cursor section updates across Public & Admin routes
  useEffect(() => {
    return subscribeGlobalCursorContext((ctx) => {
      if (activeSection === undefined) {
        syncSectionToDom(ctx.section, ctx.transitioning);
      }
    });
  }, [activeSection]);

  useEffect(() => {
    torchActiveRef.current = torchActive;
    if (pointerRef.current) {
      pointerRef.current.dataset.torch = torchActive ? 'true' : 'false';
    }
    if (followerRef.current) {
      followerRef.current.dataset.torch = torchActive ? 'true' : 'false';
    }
    refreshHoverRef.current?.();
  }, [torchActive]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const pointerQuery = window.matchMedia('(hover: hover) and (pointer: fine)');
    const coarseOnlyQuery = window.matchMedia('(pointer: coarse) and (hover: none)');
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

    let enabled = !motionQuery.matches && (pointerQuery.matches || !coarseOnlyQuery.matches);
    let touchLocked = false;
    let lastTouchAt = 0;
    let isVisible = false;
    let rafId = 0;
    let scrollRafId = 0;
    let clickReleaseTimer = 0;

    // Exact real mouse coordinates (Layer 1: primary Figma tool cursor)
    let targetX = -100;
    let targetY = -100;
    let px = -100;
    let py = -100;

    // Trailing damped coordinates (Layer 2: floating collaborative badge follower)
    let fx = -100;
    let fy = -100;

    // Velocity-based dynamic micro-tilt for organic pointer weight
    let lastTickTime = performance.now();
    let tiltDeg = 0;

    // Multi-node GPU cursor trail particles
    const TRAIL_COUNT = 6;
    const trailCoords = Array.from({ length: TRAIL_COUNT }, () => ({ x: -100, y: -100 }));
    let isMagneticHover = false;

    let currentState: ResolvedCursorState = DEFAULT_STATE;

    const applyVisualState = (next: ResolvedCursorState) => {
      const pointerEl = pointerRef.current;
      const followerEl = followerRef.current;
      const badgeEl = badgeRef.current;
      const arrowPath = arrowFillRef.current;
      if (!pointerEl || !followerEl || !badgeEl || !arrowPath) return;

      if (
        next.mode === currentState.mode &&
        next.kind === currentState.kind &&
        next.badge === currentState.badge &&
        next.section === currentState.section &&
        next.accentColor === currentState.accentColor &&
        next.onAccentSurface === currentState.onAccentSurface &&
        next.onLightSurface === currentState.onLightSurface
      ) {
        return;
      }

      const modeChanged = next.mode !== currentState.mode || next.kind !== currentState.kind;
      currentState = next;

      pointerEl.dataset.mode = next.mode;
      pointerEl.dataset.kind = next.kind;
      pointerEl.dataset.section = next.section;
      pointerEl.dataset.lightSurface = next.onLightSurface ? 'true' : 'false';

      followerEl.dataset.mode = next.mode;
      followerEl.dataset.kind = next.kind;
      followerEl.dataset.section = next.section;
      followerEl.dataset.lightSurface = next.onLightSurface ? 'true' : 'false';

      // Keep crisp high-contrast arrow fill on both orange buttons & light cream admin surfaces
      const accentFill = next.onAccentSurface
        ? '#07070B'
        : next.onLightSurface && next.kind === 'background'
          ? '#181818'
          : next.accentColor;

      arrowPath.setAttribute('fill', accentFill);
      arrowPath.setAttribute('stroke', next.onLightSurface && !next.onAccentSurface ? '#FFFFFF' : '#FFFFFF');
      pointerEl.style.color = accentFill;

      if (next.badge) {
        badgeEl.textContent = next.badge;
        badgeEl.style.backgroundColor = accentFill;
        badgeEl.style.color =
          next.onAccentSurface || (next.onLightSurface && accentFill === '#181818')
            ? '#F5F0E8'
            : next.badgeTextColor;
        badgeEl.style.opacity = '1';
      } else {
        badgeEl.style.opacity = '0';
      }

      // Subtle tactile micro-pop when transforming between cursor states
      if (modeChanged && isVisible && innerRef.current && !motionQuery.matches) {
        gsap.fromTo(
          innerRef.current,
          { scale: 0.88 },
          {
            scale: 1,
            duration: 0.24,
            ease: 'back.out(2.2)',
            overwrite: 'auto',
          }
        );
      }
    };

    const syncHtmlClass = () => {
      if (enabled && isVisible) {
        document.documentElement.classList.add('cb-custom-cursor', 'cb-cursor-visible');
      } else if (enabled) {
        document.documentElement.classList.add('cb-custom-cursor');
        document.documentElement.classList.remove('cb-cursor-visible');
      } else {
        document.documentElement.classList.remove('cb-custom-cursor', 'cb-cursor-visible');
      }
    };

    const setVisibility = (show: boolean) => {
      if (isVisible === show) return;
      isVisible = show;
      const pointerEl = pointerRef.current;
      const followerEl = followerRef.current;
      const innerEl = innerRef.current;
      const followerInnerEl = followerInnerRef.current;

      if (show) {
        if (pointerEl) {
          gsap.killTweensOf(pointerEl);
          gsap.fromTo(
            pointerEl,
            { opacity: 0 },
            { opacity: 1, duration: 0.22, ease: 'power2.out', overwrite: 'auto' }
          );
        }
        if (innerEl) {
          gsap.killTweensOf(innerEl);
          gsap.fromTo(
            innerEl,
            { scale: 0.52 },
            { scale: 1, duration: 0.34, ease: 'back.out(1.9)', overwrite: 'auto' }
          );
        }
        if (followerEl) {
          gsap.killTweensOf(followerEl);
          gsap.fromTo(
            followerEl,
            { opacity: 0 },
            { opacity: 1, duration: 0.26, delay: 0.03, ease: 'power2.out', overwrite: 'auto' }
          );
        }
        if (followerInnerEl) {
          gsap.killTweensOf(followerInnerEl);
          gsap.fromTo(
            followerInnerEl,
            { scale: 0.68 },
            { scale: 1, duration: 0.32, ease: 'power3.out', overwrite: 'auto' }
          );
        }
      } else {
        if (pointerEl) {
          gsap.killTweensOf(pointerEl);
          gsap.to(pointerEl, { opacity: 0, duration: 0.18, ease: 'power2.in', overwrite: 'auto' });
        }
        if (innerEl) {
          gsap.to(innerEl, { scale: 0.65, duration: 0.18, ease: 'power2.in', overwrite: 'auto' });
        }
        if (followerEl) {
          gsap.killTweensOf(followerEl);
          gsap.to(followerEl, { opacity: 0, duration: 0.16, ease: 'power2.in', overwrite: 'auto' });
        }
        trailRefs.current.forEach((dot) => {
          if (dot) dot.style.opacity = '0';
        });
      }

      syncHtmlClass();
    };

    const updateHoverFromPoint = (x: number, y: number, fallbackTarget?: EventTarget | null) => {
      const el =
        x >= 0 && y >= 0 ? document.elementFromPoint(x, y) || fallbackTarget || null : null;
      const resolved = resolveCursorState(el, activeSectionRef.current);
      if (torchActiveRef.current && resolved.kind === 'background') {
        resolved.badge = 'torch';
        resolved.accentColor = '#FFE082';
      }
      const nextMagnetic =
        el instanceof Element &&
        Boolean(
          el.closest(
            '[data-magnetic="true"], button, a, article.group, [role="button"], [data-tilt="true"]'
          )
        );
      if (nextMagnetic !== isMagneticHover) {
        isMagneticHover = nextMagnetic;
        if (pointerRef.current) {
          pointerRef.current.dataset.magneticHover = nextMagnetic ? 'true' : 'false';
        }
      }
      applyVisualState(resolved);
    };

    refreshHoverRef.current = () => {
      if (!enabled) return;
      updateHoverFromPoint(targetX, targetY);
    };

    const handleMoveCoords = (x: number, y: number, target: EventTarget | null) => {
      if (motionQuery.matches) return;
      if (!enabled || touchLocked) {
        touchLocked = false;
        enabled = true;
        syncHtmlClass();
      }

      targetX = x;
      targetY = y;

      liveUserPointer.x = x;
      liveUserPointer.y = y;
      liveUserPointer.active = true;
      liveUserPointer.lastMovedAt = performance.now();

      if (!isVisible) {
        px = targetX;
        py = targetY;
        fx = targetX;
        fy = targetY;
        trailCoords.forEach((pt) => {
          pt.x = targetX;
          pt.y = targetY;
        });
        setVisibility(true);
      }

      updateHoverFromPoint(targetX, targetY, target);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') {
        touchLocked = true;
        lastTouchAt = performance.now();
        setVisibility(false);
        liveUserPointer.active = false;
        return;
      }
      handleMoveCoords(e.clientX, e.clientY, e.target);
    };

    const onMouseMoveFallback = (e: MouseEvent) => {
      // Ignore synthetic mousemove events dispatched right after touch taps
      if (performance.now() - lastTouchAt < 500) {
        return;
      }
      handleMoveCoords(e.clientX, e.clientY, e.target);
    };

    const releaseClickCompression = () => {
      window.clearTimeout(clickReleaseTimer);
      if (innerRef.current) {
        gsap.to(innerRef.current, {
          scale: 1,
          duration: 0.36,
          ease: 'elastic.out(1, 0.5)',
          overwrite: 'auto',
        });
      }
      if (followerInnerRef.current) {
        gsap.to(followerInnerRef.current, {
          scale: 1,
          duration: 0.32,
          ease: 'back.out(2)',
          overwrite: 'auto',
        });
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'touch') {
        touchLocked = true;
        lastTouchAt = performance.now();
        setVisibility(false);
        return;
      }
      handleMoveCoords(e.clientX, e.clientY, e.target);
      const pointerEl = pointerRef.current;
      if (!pointerEl) return;

      // Trigger expanding click ripple ring
      pointerEl.classList.remove('cb-click');
      void pointerEl.offsetWidth;
      pointerEl.classList.add('cb-click');

      // Smooth cursor compression
      if (innerRef.current) {
        gsap.to(innerRef.current, {
          scale: 0.74,
          duration: 0.1,
          ease: 'power2.out',
          overwrite: 'auto',
        });
      }
      if (followerInnerRef.current) {
        gsap.to(followerInnerRef.current, {
          scale: 0.88,
          duration: 0.1,
          ease: 'power2.out',
          overwrite: 'auto',
        });
      }

      // Safety auto-release in case pointerup fires outside window
      window.clearTimeout(clickReleaseTimer);
      clickReleaseTimer = window.setTimeout(releaseClickCompression, 450);

      px = e.clientX;
      py = e.clientY;
    };

    const onPointerUp = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      releaseClickCompression();
    };

    const onMouseLeave = () => {
      setVisibility(false);
      liveUserPointer.active = false;
    };

    const onWindowBlur = () => {
      setVisibility(false);
      liveUserPointer.active = false;
      releaseClickCompression();
    };

    const onScroll = () => {
      if (!enabled || !isVisible || scrollRafId) return;
      scrollRafId = window.requestAnimationFrame(() => {
        scrollRafId = 0;
        if (targetX >= 0 && targetY >= 0) {
          updateHoverFromPoint(targetX, targetY);
        }
      });
    };

    const onMediaChange = () => {
      enabled = !motionQuery.matches && (pointerQuery.matches || !coarseOnlyQuery.matches);
      if (!enabled) {
        setVisibility(false);
        liveUserPointer.active = false;
      } else {
        syncHtmlClass();
      }
    };

    syncHtmlClass();
    updateHoverFromPoint(targetX, targetY);

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.004, (now - lastTickTime) / 1000));
      lastTickTime = now;

      if (enabled && isVisible) {
        // Frame-rate independent exponential smoothing
        const pointerAlpha = 1 - Math.exp(-36 * dt);
        const followerAlpha = 1 - Math.exp(-12.5 * dt);

        const prevPx = px;
        px += (targetX - px) * pointerAlpha;
        py += (targetY - py) * pointerAlpha;

        fx += (targetX - fx) * followerAlpha;
        fy += (targetY - fy) * followerAlpha;

        // Dynamic velocity lean on pointer arrow (clamped smoothly ±11deg)
        const vx = (px - prevPx) / dt;
        const targetTilt =
          currentState.mode === 'arrow'
            ? Math.max(-11, Math.min(11, vx * 0.0085))
            : 0;
        tiltDeg += (targetTilt - tiltDeg) * (1 - Math.exp(-14 * dt));

        if (pointerRef.current) {
          pointerRef.current.style.transform = `translate3d(${px.toFixed(2)}px, ${py.toFixed(2)}px, 0)`;
        }
        if (innerRef.current) {
          innerRef.current.style.rotate = `${tiltDeg.toFixed(2)}deg`;
        }
        if (followerRef.current) {
          followerRef.current.style.transform = `translate3d(${fx.toFixed(2)}px, ${fy.toFixed(2)}px, 0)`;
        }

        // Smooth chain-damped luminous cursor trail particles
        const speed = Math.hypot(targetX - fx, targetY - fy);
        const trailEnergy = Math.min(1, speed / 26);
        let leadX = px;
        let leadY = py;
        const baseChainEase = 1 - Math.exp(-22 * dt);

        for (let i = 0; i < TRAIL_COUNT; i++) {
          const pt = trailCoords[i];
          const ease = Math.max(0.12, baseChainEase - i * 0.045);
          pt.x += (leadX - pt.x) * ease;
          pt.y += (leadY - pt.y) * ease;
          leadX = pt.x;
          leadY = pt.y;

          const dotEl = trailRefs.current[i];
          if (dotEl) {
            const scale = (1.12 - i * 0.14) * (0.45 + trailEnergy * 0.65);
            const alpha = (0.72 - i * 0.1) * Math.max(0.16, trailEnergy);
            dotEl.style.transform = `translate3d(${pt.x.toFixed(1)}px, ${pt.y.toFixed(1)}px, 0) scale(${scale.toFixed(2)})`;
            dotEl.style.opacity = alpha.toFixed(2);
            const trailColor = torchActiveRef.current
              ? '#FFE082'
              : currentState.onAccentSurface
                ? '#181818'
                : currentState.accentColor;
            dotEl.style.backgroundColor = trailColor;
            dotEl.style.boxShadow = currentState.onLightSurface
              ? `0 0 ${7 - i}px rgba(24,24,24,0.22)`
              : `0 0 ${10 - i}px ${trailColor}`;
          }
        }
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('mousemove', onMouseMoveFallback, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    window.addEventListener('pointercancel', onPointerUp, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true, capture: true });
    window.addEventListener('blur', onWindowBlur);
    document.documentElement.addEventListener('mouseleave', onMouseLeave);
    pointerQuery.addEventListener('change', onMediaChange);
    coarseOnlyQuery.addEventListener('change', onMediaChange);
    motionQuery.addEventListener('change', onMediaChange);

    return () => {
      refreshHoverRef.current = null;
      window.clearTimeout(clickReleaseTimer);
      window.cancelAnimationFrame(rafId);
      if (scrollRafId) window.cancelAnimationFrame(scrollRafId);
      document.documentElement.classList.remove('cb-custom-cursor', 'cb-cursor-visible');
      liveUserPointer.active = false;
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('mousemove', onMouseMoveFallback);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('scroll', onScroll, { capture: true });
      window.removeEventListener('blur', onWindowBlur);
      document.documentElement.removeEventListener('mouseleave', onMouseLeave);
      pointerQuery.removeEventListener('change', onMediaChange);
      coarseOnlyQuery.removeEventListener('change', onMediaChange);
      motionQuery.removeEventListener('change', onMediaChange);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="cb-cursor-root fixed inset-0 z-[9999] pointer-events-none select-none overflow-hidden"
    >
      {/* Layer 1: Primary Figma Vector Tool Pointer + Section Aura + Corner Brackets + Click Ripple */}
      <div
        ref={pointerRef}
        data-mode="arrow"
        data-kind="background"
        data-section="hero"
        data-transitioning="false"
        data-torch={torchActive ? 'true' : 'false'}
        data-light-surface="false"
        className="cb-cursor-pointer"
        style={{ opacity: 0, color: '#FF7138' }}
      >
        <div ref={innerRef} className="cb-cursor-inner">
          <span className="cb-cursor-aura" />

          {/* Corner Figma Frame Inspection Brackets (Project / Service / Image / Card states) */}
          <span className="cb-cursor-brackets">
            <i />
            <i />
            <i />
            <i />
          </span>

          <svg className="cb-cursor-arrow" viewBox="0 0 17 22">
            <path
              ref={arrowFillRef}
              d="M2 1.5v16l4.4-4 3 7 2.6-1.1-3-6.9h6z"
              fill="#FF7138"
              stroke="#ffffff"
              strokeWidth="1.35"
              strokeLinejoin="round"
            />
          </svg>

          <svg className="cb-cursor-cross" viewBox="0 0 18 18">
            <path
              d="M9 1v16M1 9h16"
              stroke="#181818"
              strokeWidth="4.4"
              strokeLinecap="round"
            />
            <path
              d="M9 1v16M1 9h16"
              stroke="#ffffff"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>

          <svg className="cb-cursor-ibeam" viewBox="0 0 18 18">
            <path
              d="M5.5 1.5h7M5.5 16.5h7M9 1.5v15"
              stroke="#181818"
              strokeWidth="4.2"
              strokeLinecap="round"
            />
            <path
              d="M5.5 1.5h7M5.5 16.5h7M9 1.5v15"
              stroke="#ffffff"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </svg>

          <span className="cb-cursor-ring" />
        </div>
      </div>

      {/* Smooth Multi-Node GPU Cursor Trail */}
      {[0, 1, 2, 3, 4, 5].map((idx) => (
        <span
          key={idx}
          ref={(el) => {
            trailRefs.current[idx] = el;
          }}
          className="cb-cursor-trail-dot"
          style={{ opacity: 0, backgroundColor: '#FF7138' }}
        />
      ))}

      {/* Layer 2: Trailing Figma Role / Action Badge Follower */}
      <div
        ref={followerRef}
        data-mode="arrow"
        data-kind="background"
        data-section="hero"
        data-transitioning="false"
        data-torch={torchActive ? 'true' : 'false'}
        data-light-surface="false"
        className="cb-cursor-follower"
        style={{ opacity: 0 }}
      >
        <div ref={followerInnerRef} className="cb-cursor-follower-inner">
          <span ref={badgeRef} className="cb-cursor-badge">
            explore
          </span>
        </div>
      </div>
    </div>
  );
}
