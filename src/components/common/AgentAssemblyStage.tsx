import React, { useEffect, useRef } from 'react';
import { liveUserPointer } from '../../lib/pointerState';

interface AgentAssemblyStageProps {
  scopeRef: React.RefObject<HTMLElement | null>;
  active?: boolean;
  agentCount?: number;
  isFixedOverlay?: boolean;
  showScanLine?: boolean;
  contentVersion?: string | number;
  initialDelayMs?: number;
  onBlockComplete?: (blockEl: HTMLElement) => void;
  triggerSectionRef?: React.MutableRefObject<((sectionEl: HTMLElement) => Promise<void>) | null>;
  autoObserveRef?: React.MutableRefObject<boolean>;
}

const HUES = [
  '#FF7138',
  '#22D3EE',
  '#F5F0E8',
  '#FFB02E',
  '#38BDF8',
  '#FF8A54',
  '#67E8F9',
  '#FFA94D',
];

const ROLES = ['3d', 'design', 'ui', 'brand', 'motion', 'cgi', 'ai', 'code', 'ux', 'craft'];

type ChoreographyMode = 'blueprint' | 'editorial' | 'grid' | 'inspect' | 'quote' | 'brief';

const SECTION_CHOREOGRAPHY: Record<
  string,
  { colors: string[]; roles: string[]; style: ChoreographyMode; wireColor: string }
> = {
  hero: {
    colors: HUES,
    roles: ROLES,
    style: 'blueprint',
    wireColor: '#FF7138',
  },
  about: {
    colors: ['#FFB02E', '#FF7138', '#22D3EE', '#F5F0E8'],
    roles: ['story', 'vision', 'brand', 'craft'],
    style: 'editorial',
    wireColor: '#FFB02E',
  },
  services: {
    colors: ['#22D3EE', '#FF7138', '#F5F0E8'],
    roles: ['craft', '3d', 'ui', 'motion', 'cgi'],
    style: 'grid',
    wireColor: '#22D3EE',
  },
  work: {
    colors: ['#FF7138', '#22D3EE', '#F5F0E8'],
    roles: ['view', 'frame', 'showcase', 'pixel'],
    style: 'inspect',
    wireColor: '#FF7138',
  },
  skills: {
    colors: ['#22D3EE', '#FF7138', '#F5F0E8'],
    roles: ['blender', 'threejs', 'figma', 'ai', 'ps'],
    style: 'grid',
    wireColor: '#22D3EE',
  },
  testimonials: {
    colors: ['#22D3EE', '#FF7138', '#F5F0E8'],
    roles: ['proof', 'quote', 'trust'],
    style: 'quote',
    wireColor: '#22D3EE',
  },
  contact: {
    colors: ['#22D3EE', '#FF7138', '#7DFF8F'],
    roles: ['brief', 'whatsapp', 'send', 'scope'],
    style: 'brief',
    wireColor: '#22D3EE',
  },
  footer: {
    colors: ['#FF7138', '#22D3EE', '#F5F0E8'],
    roles: ['zohair', 'kre-zoher', 'top'],
    style: 'blueprint',
    wireColor: '#FF7138',
  },
};

const ARROW_SVG = (color: string) =>
  `<svg class="rp-arrow" viewBox="0 0 17 22"><path d="M2 1.5v16l4.4-4 3 7 2.6-1.1-3-6.9h6z" fill="${color}" stroke="#ffffff" stroke-width="1.3" stroke-linejoin="round"/></svg>`;

const CROSS_SVG =
  `<svg class="rp-cross" viewBox="0 0 18 18"><path d="M9 1v16M1 9h16" stroke="#181818" stroke-width="4.4" stroke-linecap="round"/><path d="M9 1v16M1 9h16" stroke="#ffffff" stroke-width="2" stroke-linecap="round"/></svg>`;

const IBEAM_SVG =
  `<svg class="rp-ibeam" viewBox="0 0 18 18"><path d="M5.5 1.5h7M5.5 16.5h7M9 1.5v15" stroke="#181818" stroke-width="4.2" stroke-linecap="round"/><path d="M5.5 1.5h7M5.5 16.5h7M9 1.5v15" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round"/></svg>`;

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const rnd = (a = 1, b?: number) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
const easeCubic = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);

interface AssemblyItem {
  el: HTMLElement;
  wire: HTMLDivElement | null;
  parent: AssemblyItem | null;
  done: Promise<void>;
  finish: () => void;
  resolved: boolean;
}

interface AssemblyBlock {
  el: HTMLElement;
  items: AssemblyItem[];
  started: boolean;
  finished: boolean;
  promise: Promise<void> | null;
}

export function AgentAssemblyStage({
  scopeRef,
  active = true,
  agentCount = 15,
  isFixedOverlay = false,
  showScanLine = true,
  initialDelayMs = 60,
  onBlockComplete,
  triggerSectionRef,
  autoObserveRef,
}: AgentAssemblyStageProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const scanRef = useRef<HTMLDivElement | null>(null);
  const onBlockCompleteRef = useRef(onBlockComplete);
  onBlockCompleteRef.current = onBlockComplete;

  useEffect(() => {
    const scope = scopeRef.current;
    const stage = stageRef.current;
    if (!active || !scope || !stage) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (reducedMotion) {
      scope.querySelectorAll<HTMLElement>('[data-b]').forEach((el) => el.classList.add('rp-on'));
      return;
    }

    let destroyed = false;
    scope.classList.add('rp-stage-active');

    // Virtual tween / timer clock driven cleanly by requestAnimationFrame
    let vt = 0;
    const timers = new Set<{ t: number; res: () => void }>();
    const tweens = new Set<{ t0: number; dur: number; fn: (k: number) => void; res: () => void }>();

    const wait = (ms: number) =>
      new Promise<void>((res) => {
        if (destroyed) {
          res();
          return;
        }
        timers.add({ t: vt + ms, res });
      });

    const tween = (dur: number, fn: (k: number) => void) =>
      new Promise<void>((res) => {
        if (destroyed) {
          fn(1);
          res();
          return;
        }
        tweens.add({ t0: vt, dur: Math.max(1, dur), fn, res });
      });

    const getStageRect = () => stage.getBoundingClientRect();

    const rectInStage = (el: HTMLElement) => {
      const r = el.getBoundingClientRect();
      const sr = getStageRect();
      return {
        x: r.left - sr.left,
        y: r.top - sr.top,
        w: r.width,
        h: r.height,
        inViewport:
          r.width > 0 &&
          r.height > 0 &&
          r.bottom > 8 &&
          r.top < window.innerHeight - 8,
      };
    };

    const viewportCenterInStage = () => {
      const sr = getStageRect();
      return {
        x: window.innerWidth / 2 - sr.left,
        y: window.innerHeight / 2 - sr.top,
      };
    };

    let settled = false;
    let lastBusyAt = performance.now();
    let activeSectionOrchestrations = 0;

    const getDockTarget = (agentIndex: number): { x: number; y: number } | null => {
      const sr = getStageRect();
      // Agents 0..2 dock neatly inside Header elements when settled
      if (agentIndex < 3) {
        const headerDocks = Array.from(
          document.querySelectorAll<HTMLElement>('[data-cursor-dock="header"]')
        ).filter((el) => {
          // If inside an overlay (like Menu), prefer docks inside scope; otherwise top navbar
          if (isFixedOverlay && !scope.contains(el)) return false;
          if (!isFixedOverlay && el.closest('[role="dialog"]')) return false;
          const r = el.getBoundingClientRect();
          return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < window.innerHeight;
        });
        if (headerDocks.length > 0) {
          const targetEl = headerDocks[agentIndex % headerDocks.length];
          const r = targetEl.getBoundingClientRect();
          const px = r.left + r.width * (0.25 + ((agentIndex * 0.27) % 0.55));
          const py = r.top + r.height * (0.35 + ((agentIndex * 0.21) % 0.4));
          return { x: px - sr.left, y: py - sr.top };
        }
      }

      // Agents 3..6 dock around bottom contact details (email, phone, footer/menu bottom)
      if (agentIndex >= 3 && agentIndex < 7) {
        const bottomDocks = Array.from(
          scope.querySelectorAll<HTMLElement>('[data-cursor-dock="bottom"]')
        ).filter((el) => {
          const r = el.getBoundingClientRect();
          return (
            r.width > 0 &&
            r.height > 0 &&
            r.bottom > 40 &&
            r.top < window.innerHeight + 20
          );
        });
        if (bottomDocks.length > 0) {
          const targetEl = bottomDocks[(agentIndex - 3) % bottomDocks.length];
          const r = targetEl.getBoundingClientRect();
          const px = r.left + r.width * (0.2 + (((agentIndex - 3) * 0.28) % 0.65));
          const py = r.top + r.height * (0.35 + (((agentIndex - 3) * 0.19) % 0.4));
          return { x: px - sr.left, y: py - sr.top };
        }

        // If bottom email/phone/footer is scrolled off-screen, tuck quietly near bottom viewport edge
        const spread = (agentIndex - 2.5) / 4.5;
        const vx = clamp(window.innerWidth * (0.18 + spread * 0.64), 48, window.innerWidth - 110);
        const vy = window.innerHeight - 44;
        return { x: vx - sr.left, y: vy - sr.top };
      }

      return null;
    };

    class Agent {
      i: number;
      n: number;
      color: string;
      idle = true;
      x: number;
      y: number;
      vx = 0;
      vy = 0;
      phase: number;
      rad: number;
      w: number;
      wt: { x: number; y: number } | null = null;
      wUntil = 0;
      el: HTMLDivElement;

      constructor(i: number, n: number) {
        this.i = i;
        this.n = n;
        this.color = HUES[i % HUES.length];
        const sr = getStageRect();
        const onLeft = i % 2 === 0;
        const spreadY = ((i + 0.5) / Math.max(1, n)) * Math.max(240, window.innerHeight - 160);
        this.x =
          (onLeft ? rnd(36, 130) : rnd(window.innerWidth - 150, window.innerWidth - 46)) -
          sr.left;
        this.y = clamp(82 + spreadY + rnd(-28, 28), 72, Math.max(180, window.innerHeight - 80)) - sr.top;
        this.phase = rnd(Math.PI * 2);
        this.rad = rnd(0.75, 1.25);
        this.w = rnd(0.9, 1.5) * (Math.random() < 0.5 ? 1 : -1);

        const el = (this.el = document.createElement('div'));
        el.className = 'rp-agent';
        el.style.color = this.color;
        const role = ROLES[i % ROLES.length];
        el.innerHTML =
          ARROW_SVG(this.color) +
          CROSS_SVG +
          IBEAM_SVG +
          '<span class="rp-ring"></span>' +
          `<label style="background:${this.color}">${role}</label>`;
        stage!.appendChild(el);
      }

      mode(m: 'arrow' | 'cross' | 'ibeam') {
        this.el.dataset.mode = m;
      }

      setTheme(color: string, role: string) {
        this.color = color;
        this.el.style.color = color;
        const path = this.el.querySelector('.rp-arrow path');
        if (path) {
          path.setAttribute('fill', color);
        }
        const label = this.el.querySelector('label');
        if (label) {
          label.style.background = color;
          label.textContent = role;
        }
      }

      click() {
        this.el.classList.remove('rp-click');
        void this.el.offsetWidth;
        this.el.classList.add('rp-click');
      }

      moveTo(x: number, y: number, opts?: { dur?: number; straight?: boolean }) {
        const sx = this.x;
        const sy = this.y;
        const dx = x - sx;
        const dy = y - sy;
        const d = Math.hypot(dx, dy) || 1;
        const dur = opts?.dur ?? clamp(140 + d * 0.42, 170, 560);
        const bend = opts?.straight ? 0 : rnd(-1, 1) * Math.min(120, d * 0.28);
        const cx = (sx + x) / 2 - (dy / d) * bend;
        const cy = (sy + y) / 2 + (dx / d) * bend;
        this.vx = 0;
        this.vy = 0;

        return tween(dur, (k) => {
          const e = easeCubic(k);
          const u = 1 - e;
          this.x = u * u * sx + 2 * u * e * cx + e * e * x;
          this.y = u * u * sy + 2 * u * e * cy + e * e * y;
        });
      }

      drift(dt: number, t: number) {
        const sr = getStageRect();

        let tx: number;
        let ty: number;
        let k = 1.8;
        let dampingRate = 0.006;

        if (settled) {
          const dock = getDockTarget(this.i);
          if (dock) {
            if (!this.wt || t > this.wUntil) {
              this.wt = {
                x: rnd(-18, 18),
                y: rnd(-7, 7),
              };
              this.wUntil = t + rnd(1600, 3000);
            }
            tx = dock.x + this.wt.x;
            ty = dock.y + this.wt.y;
            k = 2.2;
            dampingRate = 0.008;
          } else if (this.i < 11) {
            // Keep 4 lively ambient collaborative cursors gliding gently in the visible viewport
            const minX = 36 - sr.left;
            const maxX = window.innerWidth - 68 - sr.left;
            const minY = 92 - sr.top;
            const maxY = window.innerHeight - 92 - sr.top;
            if (
              !this.wt ||
              this.wt.y < minY - 40 ||
              this.wt.y > maxY + 40 ||
              t > this.wUntil ||
              Math.hypot(this.wt.x - this.x, this.wt.y - this.y) < 18
            ) {
              this.wt = {
                x: rnd(Math.min(minX, maxX), Math.max(minX + 40, maxX)),
                y: rnd(Math.min(minY, maxY), Math.max(minY + 40, maxY)),
              };
              this.wUntil = t + rnd(1500, 3200);
            }
            tx = this.wt.x;
            ty = this.wt.y;
            k = 1.5;
            dampingRate = 0.0055;
          } else {
            // Extra swarm cursors park cleanly near bottom edge before fading
            tx = clamp(this.x, 40, Math.max(80, window.innerWidth - 80));
            ty = window.innerHeight - 28 - sr.top;
          }
        } else {
          const minX = 24 - sr.left;
          const maxX = window.innerWidth - 48 - sr.left;
          const minY = 56 - sr.top;
          const maxY = window.innerHeight - 70 - sr.top;

          if (
            !this.wt ||
            this.wt.y < minY - 40 ||
            this.wt.y > maxY + 40 ||
            t > this.wUntil ||
            Math.hypot(this.wt.x - this.x, this.wt.y - this.y) < 14
          ) {
            this.wt = {
              x: rnd(Math.min(minX, maxX), Math.max(minX + 40, maxX)),
              y: rnd(Math.min(minY, maxY), Math.max(minY + 40, maxY)),
            };
            this.wUntil = t + rnd(1200, 2800);
          }
          tx = this.wt.x;
          ty = this.wt.y;
        }

        let dvx = (tx - this.x) * k;
        let dvy = (ty - this.y) * k;

        if (liveUserPointer.active && t - liveUserPointer.lastMovedAt < 2200) {
          const ux = liveUserPointer.x - sr.left;
          const uy = liveUserPointer.y - sr.top;
          const rx = this.x - ux;
          const ry = this.y - uy;
          const md = rx * rx + ry * ry;
          if (md < 11000) {
            const f = ((11000 - md) * 0.18) / (Math.sqrt(md) + 1);
            dvx += rx * f;
            dvy += ry * f;
          }
        }

        const m = Math.hypot(dvx, dvy);
        if (m > 540) {
          dvx *= 540 / m;
          dvy *= 540 / m;
        }
        const s = Math.min(1, dt * dampingRate);
        this.vx += (dvx - this.vx) * s;
        this.vy += (dvy - this.vy) * s;
        this.x += (this.vx * dt) / 1000;
        this.y += (this.vy * dt) / 1000;
      }

      render() {
        let opacity = '1';
        if (this.idle && settled) {
          opacity = this.i < 7 ? '0.92' : this.i < 11 ? '0.68' : '0';
        }
        this.el.style.opacity = opacity;
        this.el.style.transform = `translate3d(${this.x.toFixed(1)}px, ${this.y.toFixed(1)}px, 0)`;
      }
    }

    const effectiveCount = window.innerWidth < 640 ? Math.min(10, agentCount) : agentCount;
    const agents: Agent[] = [];
    const queue: ((a: Agent) => Promise<void>)[] = [];
    const waiters: { a: Agent; res: (job: (a: Agent) => Promise<void>) => void }[] = [];

    const wakeAgents = () => {
      lastBusyAt = performance.now();
      settled = false;
    };

    const enqueue = (job: (a: Agent) => Promise<void>, at?: { x: number; y: number }) => {
      wakeAgents();
      if (waiters.length > 0) {
        let bi = 0;
        let bd = Infinity;
        waiters.forEach((w, idx) => {
          const d = at ? Math.hypot(w.a.x - at.x, w.a.y - at.y) : 0;
          if (d < bd) {
            bd = d;
            bi = idx;
          }
        });
        const chosen = waiters.splice(bi, 1)[0];
        chosen.res(job);
      } else {
        queue.push(job);
      }
    };

    const dispatch = (fn: (a: Agent) => Promise<void>, at?: { x: number; y: number }) =>
      new Promise<void>((res) => {
        if (destroyed) {
          res();
          return;
        }
        enqueue(async (a) => {
          try {
            await fn(a);
          } catch {
            // keep stage resilient even if a DOM node is unmounted mid-job
          }
          res();
        }, at);
      });

    for (let i = 0; i < effectiveCount; i++) {
      const a = new Agent(i, effectiveCount);
      agents.push(a);
      (async () => {
        while (!destroyed) {
          const nextJob =
            queue.shift() ||
            (await new Promise<(a: Agent) => Promise<void>>((res) => waiters.push({ a, res })));
          if (destroyed) break;
          a.idle = false;
          wakeAgents();
          await nextJob(a);
          a.mode('arrow');
          a.idle = true;
          lastBusyAt = performance.now();
        }
      })();
    }

    let activeChoreography: ChoreographyMode = 'blueprint';
    let activeWireColor = '#FF7138';

    const mkWire = (r: { x: number; y: number; w: number; h: number }, color?: string) => {
      const w = document.createElement('div');
      w.className = 'rp-wire' + (r.w < 54 ? ' rp-sm' : '');
      w.innerHTML = '<u></u><u></u><u></u><u></u><em></em>';
      w.style.cssText = `left:${r.x}px;top:${r.y}px;width:0;height:0`;
      if (color) {
        w.style.setProperty('--wire-color', color);
      }
      stage.appendChild(w);
      return w;
    };

    const wireJob = async (
      a: Agent,
      it: AssemblyItem,
      style: ChoreographyMode,
      wireColor: string
    ) => {
      if (destroyed || !it.el.isConnected) return;
      const r = rectInStage(it.el);
      if (r.w < 2 || r.h < 2) return;

      if (style === 'editorial') {
        // About section: crisp horizontal typography sweep that expands vertically into an amber Figma frame
        await a.moveTo(r.x, r.y);
        if (destroyed || !it.el.isConnected) return;
        a.mode('cross');
        const w = (it.wire = mkWire(r, wireColor));
        const dim = w.lastElementChild as HTMLElement | null;
        await tween(clamp(120 + r.w * 0.2, 140, 340), (k) => {
          const e = easeCubic(k);
          const wk = Math.min(1, e * 1.35);
          const hk = e < 0.25 ? 0.18 : 0.18 + ((e - 0.25) / 0.75) * 0.82;
          const cw = r.w * wk;
          const ch = r.h * hk;
          a.x = r.x + cw;
          a.y = r.y + ch;
          w.style.width = `${cw}px`;
          w.style.height = `${ch}px`;
          if (dim) {
            dim.textContent = `${Math.round(cw)} × ${Math.round(ch)}`;
          }
        });
        a.mode('arrow');
        return;
      }

      if (style === 'quote') {
        // Testimonials section: reverse diagonal frame pull from bottom-right corner in violet
        await a.moveTo(r.x + r.w, r.y + r.h);
        if (destroyed || !it.el.isConnected) return;
        a.mode('cross');
        const w = (it.wire = mkWire(r, wireColor));
        const dim = w.lastElementChild as HTMLElement | null;
        await tween(clamp(130 + Math.hypot(r.w, r.h) * 0.2, 150, 360), (k) => {
          const e = easeCubic(k);
          const cw = r.w * e;
          const ch = r.h * e;
          const cx = r.x + r.w - cw;
          const cy = r.y + r.h - ch;
          w.style.left = `${cx}px`;
          w.style.top = `${cy}px`;
          w.style.width = `${cw}px`;
          w.style.height = `${ch}px`;
          a.x = cx;
          a.y = cy;
          if (dim) {
            dim.textContent = `${Math.round(cw)} × ${Math.round(ch)}`;
          }
        });
        a.mode('arrow');
        return;
      }

      if (style === 'grid') {
        // Services section: architectural mid-axis scanner sweeping into teal Figma spec frame
        await a.moveTo(r.x, r.y + r.h / 2);
        if (destroyed || !it.el.isConnected) return;
        a.mode('cross');
        const w = (it.wire = mkWire(r, wireColor));
        const dim = w.lastElementChild as HTMLElement | null;
        await tween(clamp(130 + r.w * 0.2, 150, 340), (k) => {
          const e = easeCubic(k);
          a.x = r.x + r.w * e;
          a.y = r.y + r.h * (0.2 + 0.6 * e);
          w.style.width = `${r.w * e}px`;
          w.style.height = `${r.h * e}px`;
          if (dim) {
            dim.textContent = `${Math.round(r.w * e)} × ${Math.round(r.h * e)}`;
          }
        });
        a.mode('arrow');
        return;
      }

      if (style === 'inspect') {
        // Work section: center-out reticle inspection snap in cyan-blue
        await a.moveTo(r.x + r.w * 0.5, r.y + r.h * 0.5);
        if (destroyed || !it.el.isConnected) return;
        a.mode('cross');
        const w = (it.wire = mkWire(r, wireColor));
        const dim = w.lastElementChild as HTMLElement | null;
        await tween(clamp(110 + r.w * 0.14, 130, 260), (k) => {
          const e = easeCubic(k);
          const cw = r.w * e;
          const ch = r.h * e;
          w.style.left = `${r.x + (r.w - cw) * 0.5}px`;
          w.style.top = `${r.y + (r.h - ch) * 0.5}px`;
          w.style.width = `${cw}px`;
          w.style.height = `${ch}px`;
          if (dim) {
            dim.textContent = `${Math.round(cw)} × ${Math.round(ch)}`;
          }
        });
        a.click();
        await wait(90);
        a.mode('arrow');
        return;
      }

      if (style === 'brief') {
        // Contact section: crisp top-left click & vertical-first input/field frame pull in mint green
        await a.moveTo(r.x, r.y);
        if (destroyed || !it.el.isConnected) return;
        a.mode('cross');
        a.click();
        const w = (it.wire = mkWire(r, wireColor));
        const dim = w.lastElementChild as HTMLElement | null;
        await tween(clamp(115 + Math.hypot(r.w, r.h) * 0.18, 135, 320), (k) => {
          const e = easeCubic(k);
          const hk = Math.min(1, e * 1.3);
          const wk = Math.min(1, 0.22 + e * 0.78);
          const cw = r.w * wk;
          const ch = r.h * hk;
          a.x = r.x + cw;
          a.y = r.y + ch;
          w.style.width = `${cw}px`;
          w.style.height = `${ch}px`;
          if (dim) {
            dim.textContent = `${Math.round(cw)} × ${Math.round(ch)}`;
          }
        });
        a.mode('arrow');
        return;
      }

      await a.moveTo(r.x, r.y);
      if (destroyed || !it.el.isConnected) return;

      a.mode('cross');
      const w = (it.wire = mkWire(r, wireColor));
      const dim = w.lastElementChild as HTMLElement | null;
      const sx = a.x;
      const sy = a.y;

      await tween(clamp(120 + Math.hypot(r.w, r.h) * 0.2, 140, 360), (k) => {
        const e = easeCubic(k);
        a.x = sx + r.w * e;
        a.y = sy + r.h * e;
        w.style.width = `${r.w * e}px`;
        w.style.height = `${r.h * e}px`;
        if (dim) {
          dim.textContent = `${Math.round(r.w * e)} × ${Math.round(r.h * e)}`;
        }
      });

      a.mode('arrow');
    };

    const splitChars = (el: HTMLElement) => {
      const savedChildren = Array.from(el.childNodes);
      const spans: HTMLSpanElement[] = [];
      const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      const nodes: Text[] = [];
      while (tw.nextNode()) {
        nodes.push(tw.currentNode as Text);
      }

      const totalChars = nodes.reduce((sum, n) => sum + (n.textContent?.length || 0), 0);
      const chunkSize = totalChars > 180 ? 3 : 1;

      const frag = document.createDocumentFragment();
      for (const n of nodes) {
        const text = n.textContent || '';
        for (let i = 0; i < text.length; i += chunkSize) {
          const s = document.createElement('span');
          s.className = 'rp-ch';
          s.textContent = text.slice(i, i + chunkSize);
          frag.appendChild(s);
          spans.push(s);
        }
      }

      if (spans.length > 0 && savedChildren.every((c) => c.nodeType === Node.TEXT_NODE)) {
        el.replaceChildren(frag);
      } else {
        spans.length = 0;
      }

      return { savedChildren, spans };
    };

    const typeIn = async (el: HTMLElement, a: Agent) => {
      if (destroyed || !el.isConnected) return;
      const { savedChildren, spans } = splitChars(el);
      const n = spans.length;
      el.classList.add('rp-on');
      if (n === 0) return;

      let shown = 0;
      const sr = getStageRect();

      try {
        await tween(clamp(n * 8, 120, 480), (k) => {
          if (destroyed || !el.isConnected) return;
          const upto = Math.round(k * n);
          if (upto <= shown) return;
          for (let i = shown; i < upto; i++) {
            spans[i]?.classList.add('rp-v');
          }
          shown = upto;
          const targetSpan = spans[upto - 1];
          if (targetSpan) {
            const cr = targetSpan.getBoundingClientRect();
            if (cr.height > 0) {
              a.x = cr.right - sr.left + 2;
              a.y = cr.top + cr.height / 2 - sr.top;
            }
          }
        });
      } finally {
        if (el.isConnected && savedChildren.length > 0) {
          el.replaceChildren(...savedChildren);
          el.classList.add('rp-on');
        }
      }
    };

    const resolveJob = async (a: Agent, it: AssemblyItem, style: ChoreographyMode) => {
      if (it.parent) {
        await it.parent.done;
      }
      if (destroyed || !it.el.isConnected) {
        it.resolved = true;
        it.finish();
        return;
      }

      const el = it.el;
      const kind = el.dataset.b;
      const r = rectInStage(el);

      if (kind === 'text') {
        await a.moveTo(r.x + 3, r.y + Math.min(r.h / 2, 16));
        a.mode('ibeam');
        it.wire?.classList.add('rp-edit');
        await typeIn(el, a);
      } else if (style === 'inspect') {
        await a.moveTo(r.x + r.w * 0.5, r.y + r.h * 0.5);
        a.mode('cross');
        a.click();
        el.classList.add('rp-on');
        await wait(120);
        a.click();
        await wait(90);
      } else {
        await a.moveTo(r.x + r.w * rnd(0.25, 0.75), r.y + r.h * rnd(0.3, 0.7));
        a.click();
        el.classList.add('rp-on');
        await wait(95);
      }

      if (it.wire) {
        const w = it.wire;
        w.classList.add('rp-out');
        window.setTimeout(() => w.remove(), 200);
        it.wire = null;
      }

      it.resolved = true;
      it.finish();
    };

    const itemOf = new Map<HTMLElement, AssemblyItem>();
    const blockMap = new Map<HTMLElement, AssemblyBlock>();

    const buildBlock = (
      block: AssemblyBlock,
      styleOverride?: ChoreographyMode,
      wireColorOverride?: string
    ): Promise<void> => {
      if (block.promise) return block.promise;
      if (destroyed || block.started) return Promise.resolve();
      block.started = true;
      wakeAgents();

      const secId = block.el.closest<HTMLElement>('[data-section]')?.dataset.section;
      const secCfg = secId ? SECTION_CHOREOGRAPHY[secId] : undefined;
      const style = styleOverride || secCfg?.style || activeChoreography;
      const wireColor = wireColorOverride || secCfg?.wireColor || activeWireColor;

      block.promise = (async () => {
        const at = (it: AssemblyItem) => {
          const r = rectInStage(it.el);
          return { x: r.x, y: r.y };
        };

        const p1: Promise<void>[] = [];
        for (const it of block.items) {
          if (it.el.classList.contains('rp-on')) continue;
          p1.push(dispatch((a) => wireJob(a, it, style, wireColor), at(it)));
          await wait(16);
        }
        await Promise.all(p1);
        await wait(110);

        // Order items shallowest-parent-first so parent containers never wait behind children
        const getDepth = (it: AssemblyItem) => {
          let d = 0;
          let cur: AssemblyItem | null = it.parent;
          while (cur) {
            d++;
            cur = cur.parent;
          }
          return d;
        };
        const orderedItems = [...block.items].sort((a, b) => getDepth(a) - getDepth(b));

        const p2: Promise<void>[] = [];
        for (const it of orderedItems) {
          if (it.el.classList.contains('rp-on')) {
            it.resolved = true;
            it.finish();
            continue;
          }
          p2.push(dispatch((a) => resolveJob(a, it, style), at(it)));
          await wait(20);
        }
        await Promise.all(p2);
        // Wait for final wireframe fade-out (rp-out 200ms) and rp-on reveal transition (240ms)
        await wait(240);
        block.finished = true;
        if (!destroyed) {
          onBlockCompleteRef.current?.(block.el);
        }
      })();

      return block.promise;
    };

    const registerBlockEl = (el: HTMLElement): AssemblyBlock => {
      const existing = blockMap.get(el);
      if (existing) return existing;

      const els = [el, ...Array.from(el.querySelectorAll<HTMLElement>('[data-b]'))].filter(
        (x) => x.hasAttribute('data-b') && x.closest('[data-block]') === el
      );

      const items: AssemblyItem[] = els.map((node) => {
        const existingItem = itemOf.get(node);
        if (existingItem) return existingItem;

        let finishFn = () => {};
        const done = new Promise<void>((res) => {
          finishFn = res;
        });
        const it: AssemblyItem = {
          el: node,
          wire: null,
          parent: null,
          done,
          finish: finishFn,
          resolved: node.classList.contains('rp-on'),
        };
        itemOf.set(node, it);
        return it;
      });

      for (const it of items) {
        const p = it.el.parentElement?.closest<HTMLElement>('[data-b]');
        it.parent = p ? itemOf.get(p) || null : null;
      }

      const block: AssemblyBlock = {
        el,
        items,
        started: false,
        finished: false,
        promise: null,
      };
      blockMap.set(el, block);
      return block;
    };

    const visibleBlocks = new Set<AssemblyBlock>();

    const shouldAutoBuildBlock = (bel: HTMLElement) =>
      !autoObserveRef ||
      autoObserveRef.current ||
      bel.closest('header') !== null;

    const flushVisibleBlocks = () => {
      if (destroyed) return;
      visibleBlocks.forEach((blk) => {
        if (!blk.started && shouldAutoBuildBlock(blk.el)) {
          buildBlock(blk);
        }
      });
    };

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const block = blockMap.get(entry.target as HTMLElement);
          if (!block) continue;
          if (entry.isIntersecting) {
            visibleBlocks.add(block);
            if (shouldAutoBuildBlock(block.el) && !block.started) {
              buildBlock(block);
            }
          } else {
            visibleBlocks.delete(block);
          }
        }
      },
      { threshold: 0.08, rootMargin: '0px' }
    );

    const scanDomBlocks = () => {
      if (destroyed) return;
      const blockEls = Array.from(scope.querySelectorAll<HTMLElement>('[data-block]'));
      for (const bel of blockEls) {
        if (!blockMap.has(bel)) {
          const blk = registerBlockEl(bel);
          io.observe(bel);
          const r = rectInStage(bel);
          if (r.inViewport) {
            visibleBlocks.add(blk);
            if (shouldAutoBuildBlock(bel)) {
              buildBlock(blk);
            }
          }
        }
      }
      // Guarantee any dynamically added [data-b] outside a tracked [data-block] is visible
      scope.querySelectorAll<HTMLElement>('[data-b]').forEach((node) => {
        if (!node.closest('[data-block]')) {
          node.classList.add('rp-on');
        }
      });
    };

    // Initial scan-line & kickoff
    let bootStarted = false;
    let resolveBootReady = () => {};
    const bootReadyPromise = new Promise<void>((res) => {
      resolveBootReady = res;
    });

    const kickoff = async () => {
      if (bootStarted || destroyed) {
        resolveBootReady();
        return;
      }
      bootStarted = true;

      if (showScanLine && scanRef.current) {
        const scan = scanRef.current;
        scan.style.opacity = '1';
        await tween(440, (k) => {
          scan.style.transform = `translateY(${easeCubic(k) * window.innerHeight}px)`;
        });
        scan.style.opacity = '0';
      }

      scanDomBlocks();
      resolveBootReady();
    };

    const kickTimer = window.setTimeout(kickoff, initialDelayMs);

    if (triggerSectionRef) {
      triggerSectionRef.current = async (sectionEl: HTMLElement) => {
        await bootReadyPromise;
        if (destroyed || !sectionEl.isConnected) return;

        activeSectionOrchestrations++;
        wakeAgents();

        try {
          const sectionId = sectionEl.dataset.section || 'hero';
          const cfg = SECTION_CHOREOGRAPHY[sectionId] || SECTION_CHOREOGRAPHY.hero;
          activeChoreography = cfg.style;
          activeWireColor = cfg.wireColor;

          // Stage idle agents at the current viewport perimeter with this section's distinct cursor palette
          const sr = getStageRect();
          agents.forEach((agent, idx) => {
            const nextColor = cfg.colors[idx % cfg.colors.length];
            const nextRole = cfg.roles[idx % cfg.roles.length];
            agent.setTheme(nextColor, nextRole);
            if (agent.idle) {
              const onLeft = idx % 2 === 0;
              agent.x =
                (onLeft
                  ? rnd(28, 115)
                  : rnd(window.innerWidth - 135, window.innerWidth - 42)) - sr.left;
              agent.y = rnd(84, Math.max(220, window.innerHeight - 90)) - sr.top;
              agent.vx = 0;
              agent.vy = 0;
              agent.wt = null;
            }
          });

          const targets: HTMLElement[] = [];
          if (sectionEl.hasAttribute('data-block')) {
            targets.push(sectionEl);
          }
          sectionEl.querySelectorAll<HTMLElement>('[data-block]').forEach((child) => {
            targets.push(child);
          });
          if (targets.length === 0) return;

          // Build the section root block first, then cascade any nested sub-blocks cleanly
          const [rootEl, ...childEls] = targets;
          if (rootEl && !destroyed && rootEl.isConnected) {
            await buildBlock(registerBlockEl(rootEl), cfg.style, cfg.wireColor);
          }
          if (childEls.length > 0 && !destroyed) {
            await Promise.all(
              childEls.map(async (childEl, idx) => {
                if (idx > 0) await wait(idx * 85);
                if (destroyed || !childEl.isConnected) return;
                await buildBlock(registerBlockEl(childEl), cfg.style, cfg.wireColor);
              })
            );
          }

          // Guarantee every [data-b] node in the section is visibly revealed once assembly finishes
          sectionEl.querySelectorAll<HTMLElement>('[data-b]:not(.rp-on)').forEach((node) => {
            node.classList.add('rp-on');
          });
          lastBusyAt = performance.now();
        } finally {
          activeSectionOrchestrations = Math.max(0, activeSectionOrchestrations - 1);
        }
      };
    }

    // Watch for dynamic React renders (e.g. category filter change / Firestore load)
    let scanPending = false;
    const mo = new MutationObserver((mutations) => {
      if (!bootStarted || destroyed || scanPending) return;
      const hasExternalMutation = mutations.some((m) => !stage.contains(m.target));
      if (!hasExternalMutation) return;
      scanPending = true;
      window.requestAnimationFrame(() => {
        scanPending = false;
        scanDomBlocks();
      });
    });
    mo.observe(scope, { childList: true, subtree: true });

    let scrollFlushRaf = 0;
    const onManualScrollFlush = () => {
      if (scrollFlushRaf || (autoObserveRef && !autoObserveRef.current)) return;
      scrollFlushRaf = window.requestAnimationFrame(() => {
        scrollFlushRaf = 0;
        flushVisibleBlocks();
      });
    };
    window.addEventListener('scroll', onManualScrollFlush, { passive: true });

    // Safety fallback: never leave elements hidden in viewport if scroll moves fast
    const safetyInterval = window.setInterval(() => {
      if (destroyed) return;
      flushVisibleBlocks();
      const idleThreshold = autoObserveRef && !autoObserveRef.current ? 6500 : 2400;
      scope.querySelectorAll<HTMLElement>('[data-b]:not(.rp-on)').forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.top < window.innerHeight && r.bottom > 0 && performance.now() - lastBusyAt > idleThreshold) {
          el.classList.add('rp-on');
        }
      });
    }, 900);

    // Animation frame loop
    let rafId = 0;
    let last = performance.now();

    const frame = (now: number) => {
      if (destroyed) return;
      const dt = Math.min(50, now - last);
      last = now;
      vt += dt;

      for (const tm of Array.from(timers)) {
        if (vt >= tm.t) {
          timers.delete(tm);
          tm.res();
        }
      }
      for (const tw of Array.from(tweens)) {
        const k = Math.min(1, (vt - tw.t0) / tw.dur);
        tw.fn(k);
        if (k >= 1) {
          tweens.delete(tw);
          tw.res();
        }
      }

      const anyWorking =
        activeSectionOrchestrations > 0 || agents.some((a) => !a.idle) || queue.length > 0;
      if (anyWorking) {
        lastBusyAt = now;
        settled = false;
      } else if (now - lastBusyAt > 3600) {
        // Settle idle swarm cleanly into Header, Bottom, and gentle ambient viewport zones
        settled = true;
      }

      for (const a of agents) {
        if (a.idle) a.drift(dt, now);
        a.render();
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);

    return () => {
      destroyed = true;
      resolveBootReady();
      if (triggerSectionRef) {
        triggerSectionRef.current = null;
      }
      if (scrollFlushRaf) window.cancelAnimationFrame(scrollFlushRaf);
      window.removeEventListener('scroll', onManualScrollFlush);
      window.clearTimeout(kickTimer);
      window.clearInterval(safetyInterval);
      window.cancelAnimationFrame(rafId);
      io.disconnect();
      mo.disconnect();
      scope.classList.remove('rp-stage-active');
      scope.querySelectorAll<HTMLElement>('[data-b]').forEach((el) => el.classList.add('rp-on'));
      stage.innerHTML = '';
    };
  }, [active, agentCount, autoObserveRef, initialDelayMs, isFixedOverlay, scopeRef, showScanLine, triggerSectionRef]);

  return (
    <>
      {showScanLine && <div ref={scanRef} aria-hidden="true" className="rp-scan" />}
      <div
        ref={stageRef}
        aria-hidden="true"
        className={`${
          isFixedOverlay ? 'fixed' : 'absolute'
        } inset-0 z-[55] pointer-events-none overflow-hidden select-none`}
      />
    </>
  );
}
