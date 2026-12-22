import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useScroll,
  useTransform,
} from 'motion/react';
import {
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  Box,
  Check,
  Code2,
  ExternalLink,
  FileImage,
  FileText,
  Film,
  Layers,
  Mail,
  MessageCircle,
  Palette,
  PenTool,
  Phone,
  Share2,
  Sparkles,
  Youtube,
} from 'lucide-react';
import { useCmsData } from '../../context/CmsDataContext';
import { useTheme } from '../../context/ThemeContext';
import { submitPublicInquiry } from '../../lib/cmsService';
import { DEFAULT_IMAGES, ZOHAIR_SKILLS_TOOLS } from '../../lib/seedData';
import { PublicSectionId, setGlobalCursorContext } from '../../lib/pointerState';
import { PROJECT_CATEGORIES, ProjectItem } from '../../types/cms';
import { SafeImage } from '../common/SafeImage';
import { AgentAssemblyStage } from '../common/AgentAssemblyStage';
import { MotionChoreography } from '../common/MotionChoreography';
import { TorchlightOverlay } from '../common/TorchlightOverlay';
import { PublicNavbar } from './PublicNavbar';
import { KineticMenuOverlay } from './KineticMenuOverlay';
import { ProjectLightbox } from './ProjectLightbox';
import { Hero3DScene } from './Hero3DScene';

interface PublicWebsiteProps {
  onNavigateAdmin?: () => void;
  onReturnToAdmin: () => void;
}

const EASE_K72 = [0.16, 1, 0.3, 1] as const;

function getServiceIcon(serviceName: string) {
  const n = serviceName.toLowerCase();
  if (n.includes('logo') || n.includes('brand')) return PenTool;
  if (n.includes('social')) return Share2;
  if (n.includes('youtube') || n.includes('thumbnail')) return Youtube;
  if (n.includes('poster') || n.includes('flyer')) return FileImage;
  if (n.includes('ai')) return Sparkles;
  if (n.includes('cgi') || n.includes('3d') || n.includes('product')) return Box;
  if (n.includes('video') || n.includes('motion')) return Film;
  if (n.includes('web') || n.includes('develop')) return Code2;
  if (n.includes('graphic')) return Palette;
  return Layers;
}

export function PublicWebsite({
  onNavigateAdmin,
  onReturnToAdmin,
}: PublicWebsiteProps) {
  const {
    publicSettings,
    publicServices,
    publicProjects,
    publicTestimonials,
    previewMode,
  } = useCmsData();
  const { isLightsOut, setLightsOut } = useTheme();

  const [menuOpen, setMenuOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [activeProject, setActiveProject] = useState<ProjectItem | null>(null);
  const [hoveredServiceIdx, setHoveredServiceIdx] = useState<number | null>(null);
  const [activeSkillIdx, setActiveSkillIdx] = useState<number>(0);
  const [activeSection, setActiveSection] = useState<PublicSectionId>('hero');
  const [isSectionTransitioning, setIsSectionTransitioning] = useState(false);

  const pageRef = useRef<HTMLDivElement | null>(null);
  const triggerSectionAssemblyRef = useRef<((sectionEl: HTMLElement) => Promise<void>) | null>(null);
  const autoObserveRef = useRef<boolean>(true);

  // Manual scroll-glide cancellation ref (only used when user clicks a nav CTA)
  const tourGenRef = useRef(0);
  const isProgrammaticGlideRef = useRef(false);
  const menuOpenRef = useRef(menuOpen);

  menuOpenRef.current = menuOpen;

  const [liveTime, setLiveTime] = useState(() =>
    new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    })
  );

  // Contact form state
  const [clientName, setClientName] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [company, setCompany] = useState('');
  const [preferredProject, setPreferredProject] = useState('');
  const [selectedService, setSelectedService] = useState('');
  const [budget, setBudget] = useState('$1,000 – $3,000');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [lastWhatsAppUrl, setLastWhatsAppUrl] = useState('');
  const [lastWhatsAppPreview, setLastWhatsAppPreview] = useState('');

  const heroRef = useRef<HTMLElement | null>(null);
  const { scrollYProgress: heroScrollProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });
  const heroTextY = useTransform(heroScrollProgress, [0, 1], ['0%', '14%']);
  const heroOpacity = useTransform(heroScrollProgress, [0, 0.88], [1, 0.35]);

  // Live studio clock
  useEffect(() => {
    const id = setInterval(() => {
      setLiveTime(
        new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false,
        })
      );
    }, 1000);
    return () => clearInterval(id);
  }, []);

  const effectiveSelectedService =
    selectedService || publicServices[0]?.name || 'Graphic Design';

  // Smooth rAF cubic glide that yields immediately if tourGenRef changes
  const glideToY = useCallback((targetY: number, durationMs: number, gen: number) => {
    return new Promise<boolean>((resolve) => {
      const maxY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      const from = window.scrollY;
      const to = Math.max(0, Math.min(maxY, targetY));

      if (Math.abs(to - from) < 3) {
        resolve(gen === tourGenRef.current);
        return;
      }

      const start = performance.now();
      const dur = Math.max(240, durationMs);
      const easeInOutCubic = (t: number) =>
        t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

      const step = (now: number) => {
        if (gen !== tourGenRef.current) {
          resolve(false);
          return;
        }
        const k = Math.min(1, (now - start) / dur);
        const y = from + (to - from) * easeInOutCubic(k);
        window.scrollTo({ top: y, behavior: 'instant' as ScrollBehavior });
        if (k < 1) {
          window.requestAnimationFrame(step);
        } else {
          resolve(gen === tourGenRef.current);
        }
      };

      window.requestAnimationFrame(step);
    });
  }, []);

  const getOrderedSections = useCallback((): { id: PublicSectionId; el: HTMLElement }[] => {
    const scope = pageRef.current;
    if (!scope) return [];
    return Array.from(scope.querySelectorAll<HTMLElement>('[data-section]'))
      .map((el) => ({
        id: el.dataset.section as PublicSectionId,
        el,
      }))
      .filter((item) => Boolean(item.id));
  }, []);

  const computeSectionTargetY = useCallback((id: PublicSectionId, el: HTMLElement): number => {
    const maxY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    if (id === 'hero') return 0;
    if (id === 'footer') return maxY;
    const top = el.getBoundingClientRect().top + window.scrollY;
    return Math.max(0, Math.min(maxY, top - 16));
  }, []);

  // Unified navigation helper for Navbar, Menu Overlay, CTAs, and Footer Top button
  const scrollToSection = useCallback(
    async (sectionId: string) => {
      const targetId: PublicSectionId =
        sectionId === 'top' ? 'hero' : (sectionId as PublicSectionId);

      const gen = ++tourGenRef.current;
      const ordered = getOrderedSections();

      setIsSectionTransitioning(true);
      isProgrammaticGlideRef.current = true;

      const targetEl =
        targetId === 'hero'
          ? ordered.find((s) => s.id === 'hero')?.el || null
          : ordered.find((s) => s.id === targetId)?.el ||
            document.getElementById(sectionId);

      if (!targetEl) {
        if (targetId === 'hero') {
          await glideToY(0, 720, gen);
        }
        isProgrammaticGlideRef.current = false;
        if (gen === tourGenRef.current) {
          setActiveSection(targetId);
          setIsSectionTransitioning(false);
        }
        return;
      }

      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const targetY = computeSectionTargetY(targetId, targetEl);
      const dist = Math.abs(targetY - window.scrollY);
      const dur = reduced ? 1 : Math.max(520, Math.min(1100, dist * 0.65));

      const completed = await glideToY(targetY, dur, gen);
      isProgrammaticGlideRef.current = false;
      if (gen !== tourGenRef.current) return;

      setActiveSection(targetId);
      setIsSectionTransitioning(false);
      if (completed && triggerSectionAssemblyRef.current) {
        await triggerSectionAssemblyRef.current(targetEl);
      }
    },
    [computeSectionTargetY, getOrderedSections, glideToY]
  );

  // Active section detection via IntersectionObserver
  useEffect(() => {
    const scope = pageRef.current;
    if (!scope) return;

    const sections = Array.from(scope.querySelectorAll<HTMLElement>('[data-section]'));
    if (sections.length === 0) return;

    const ratios = new Map<PublicSectionId, number>();

    const pickDominantSection = () => {
      if (menuOpenRef.current || isProgrammaticGlideRef.current) return;
      if (window.scrollY < 80) {
        setActiveSection('hero');
        return;
      }
      const maxY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      if (maxY > 120 && window.scrollY >= maxY - 40) {
        setActiveSection('footer');
        return;
      }

      let bestId: PublicSectionId | null = null;
      let bestRatio = 0;
      ratios.forEach((ratio, id) => {
        if (ratio > bestRatio) {
          bestRatio = ratio;
          bestId = id;
        }
      });

      if (bestId && bestRatio > 0.08) {
        setActiveSection(bestId);
      }
    };

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const id = (entry.target as HTMLElement).dataset.section as PublicSectionId | undefined;
          if (!id) continue;
          ratios.set(id, entry.isIntersecting ? entry.intersectionRatio : 0);
        }
        pickDominantSection();
      },
      {
        threshold: [0.08, 0.25, 0.45, 0.65],
        rootMargin: '-10% 0px -25% 0px',
      }
    );

    sections.forEach((s) => io.observe(s));
    window.addEventListener('scroll', pickDominantSection, { passive: true });

    return () => {
      io.disconnect();
      window.removeEventListener('scroll', pickDominantSection);
    };
  }, [publicTestimonials.length]);

  // Initial Page-1 Hero cursor assembly without any automatic page scrolling
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const cancelClickGlide = () => {
      if (isProgrammaticGlideRef.current) {
        tourGenRef.current++;
        isProgrammaticGlideRef.current = false;
        setIsSectionTransitioning(false);
      }
    };

    window.addEventListener('wheel', cancelClickGlide, { passive: true });
    window.addEventListener('touchstart', cancelClickGlide, { passive: true });

    const bootTimer = window.setTimeout(() => {
      if (window.scrollY < 120 && !menuOpenRef.current && triggerSectionAssemblyRef.current) {
        const heroEl = getOrderedSections()[0]?.el;
        if (heroEl) {
          void triggerSectionAssemblyRef.current(heroEl);
        }
      }
    }, 180);

    return () => {
      window.clearTimeout(bootTimer);
      window.removeEventListener('wheel', cancelClickGlide);
      window.removeEventListener('touchstart', cancelClickGlide);
    };
  }, [getOrderedSections]);

  useEffect(() => {
    setGlobalCursorContext(menuOpen ? 'menu' : activeSection, isSectionTransitioning);
  }, [menuOpen, activeSection, isSectionTransitioning]);

  useEffect(() => {
    if (menuOpen || activeProject) {
      tourGenRef.current++;
      isProgrammaticGlideRef.current = false;
      setIsSectionTransitioning(false);
    }
  }, [menuOpen, activeProject]);

  const filteredProjects = useMemo(() => {
    const sorted = [...publicProjects].sort((a, b) => {
      if (a.featured !== b.featured) return a.featured ? -1 : 1;
      return a.displayOrder - b.displayOrder;
    });
    if (selectedCategory === 'All') return sorted;
    return sorted.filter((p) => p.category === selectedCategory);
  }, [publicProjects, selectedCategory]);

  const whatsappDigits = useMemo(() => {
    const cleaned = (publicSettings.contactPhone || '').replace(/\D/g, '');
    return cleaned.length >= 7 ? cleaned : '923252147826';
  }, [publicSettings.contactPhone]);

  const buildWhatsAppPayload = useCallback(
    (fields: {
      name: string;
      email: string;
      brand: string;
      projectLiked: string;
      service: string;
      budgetRange: string;
      brief: string;
    }) => {
      const lines = [
        'Hello Zohair (Kre-Zoher Creative Boost)! I just submitted a project inquiry:',
        '',
        `*Name:* ${fields.name.trim()}`,
        `*Email:* ${fields.email.trim()}`,
      ];
      if (fields.brand.trim()) {
        lines.push(`*Company / Brand:* ${fields.brand.trim()}`);
      }
      if (fields.projectLiked.trim()) {
        lines.push(`*Project Liked:* ${fields.projectLiked.trim()}`);
      }
      lines.push(`*Project Type:* ${fields.service}`);
      lines.push(`*Estimated Budget:* ${fields.budgetRange}`);
      lines.push(`*Message:* ${fields.brief.trim()}`);

      const text = lines.join('\n');
      const url = `https://wa.me/${whatsappDigits}?text=${encodeURIComponent(text)}`;
      return { text, url };
    },
    [whatsappDigits]
  );

  const handleInquirySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setSubmitting(true);

    const trimmedDesc = description.trim();
    const persistedDescription =
      preferredProject && !trimmedDesc.includes(preferredProject)
        ? `[Liked Project: ${preferredProject}] ${trimmedDesc}`
        : trimmedDesc;

    const { text: waText, url: waUrl } = buildWhatsAppPayload({
      name: clientName,
      email: clientEmail,
      brand: company,
      projectLiked: preferredProject,
      service: effectiveSelectedService,
      budgetRange: budget,
      brief: trimmedDesc,
    });

    try {
      await submitPublicInquiry({
        clientName,
        clientEmail,
        company,
        selectedService: effectiveSelectedService,
        budget,
        description: persistedDescription,
      });

      setLastWhatsAppUrl(waUrl);
      setLastWhatsAppPreview(waText);
      setSubmitSuccess(true);
      setClientName('');
      setClientEmail('');
      setCompany('');
      setPreferredProject('');
      setDescription('');

      if (window.self === window.top) {
        window.location.assign(waUrl);
      } else {
        const link = document.createElement('a');
        link.href = waUrl;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      }
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Could not send inquiry. Please check your details.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const tickerDisciplines = useMemo(
    () =>
      publicServices.length > 0
        ? publicServices.map((s) => s.name)
        : [...PROJECT_CATEGORIES],
    [publicServices]
  );

  const activeSkill = ZOHAIR_SKILLS_TOOLS[activeSkillIdx] || ZOHAIR_SKILLS_TOOLS[0];

  const directWhatsAppHref = `https://wa.me/${whatsappDigits}?text=${encodeURIComponent(
    'Hello Zohair! I visited your Kre-Zoher Creative Boost portfolio and would like to discuss a project.'
  )}`;

  return (
    <div
      id="top"
      ref={pageRef}
      className="relative min-h-screen bg-[#07070B] text-[#F5F0E8] overflow-x-clip transition-colors duration-500"
    >
      <TorchlightOverlay
        active={isLightsOut}
        showLampEmber={!menuOpen && !activeProject}
        onTurnLightsOn={() => {
          if (!menuOpen && !activeProject) {
            setLightsOut(false);
          }
        }}
      />

      <MotionChoreography
        scopeRef={pageRef}
        refreshKey={`${publicProjects.length}-${publicServices.length}-${publicTestimonials.length}-${selectedCategory}`}
      />

      <AgentAssemblyStage
        scopeRef={pageRef}
        active={true}
        agentCount={16}
        isFixedOverlay={false}
        showScanLine={true}
        triggerSectionRef={triggerSectionAssemblyRef}
        autoObserveRef={autoObserveRef}
      />

      <PublicNavbar
        activeSection={activeSection}
        onOpenMenu={() => setMenuOpen(true)}
        onNavigateSection={scrollToSection}
        onOpenAdmin={onNavigateAdmin}
        onReturnToAdmin={onReturnToAdmin}
      />

      <KineticMenuOverlay
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        onNavigateSection={scrollToSection}
        onOpenAdmin={onNavigateAdmin}
      />

      <ProjectLightbox
        project={activeProject}
        onClose={() => setActiveProject(null)}
        onInquireProject={(proj) => {
          setSubmitSuccess(false);
          setPreferredProject(proj.title);
          setSelectedService(proj.category);
          setDescription(`Interested in a project similar to "${proj.title}". `);
          scrollToSection('contact');
        }}
      />

      {/* 1. FUTURISTIC 3D HERO SECTION */}
      <section
        ref={heroRef}
        data-section="hero"
        data-block=""
        className="relative bg-[#07070B] text-[#F5F0E8] min-h-screen flex flex-col justify-between overflow-hidden pt-24 pb-10 border-b border-[#F5F0E8]/10"
      >
        {/* Atmospheric obsidian gradient + geometric blueprint grid backdrop */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          <div data-anim="hero-orb-1" className="absolute -top-40 -left-32 w-[520px] h-[520px] rounded-full bg-[#FF7138]/12 blur-[120px]" />
          <div data-anim="hero-orb-2" className="absolute top-1/4 -right-24 w-[520px] h-[520px] rounded-full bg-[#22D3EE]/12 blur-[130px]" />
          <div
            data-anim="hero-grid"
            className="absolute inset-0 opacity-[0.06]"
            style={{
              backgroundImage:
                'linear-gradient(to right, rgba(245,240,232,0.35) 1px, transparent 1px), linear-gradient(to bottom, rgba(245,240,232,0.35) 1px, transparent 1px)',
              backgroundSize: '64px 64px',
            }}
          />
        </div>

        {/* Split Hero Composition: Typography Left + Interactive 3D Object Right */}
        <motion.div
          style={{ y: heroTextY, opacity: heroOpacity }}
          className="relative z-10 max-w-[1440px] w-full mx-auto px-6 lg:px-10 my-auto py-6 lg:py-10"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
            {/* Left Identity & Headline */}
            <div className="lg:col-span-6 space-y-6">
              <div className="space-y-3">
                <p
                  data-b="text"
                  className="text-xs font-mono uppercase tracking-[0.26em] text-[#22D3EE]"
                >
                  Kre-Zoher Creative Boost
                </p>

                <div className="flex flex-wrap items-baseline gap-4">
                  <h1
                    data-b="text"
                    className="font-display font-extrabold tracking-tight leading-[0.9] text-[#F5F0E8]"
                    style={{ fontSize: 'clamp(3.25rem, 7vw, 6.25rem)' }}
                  >
                    ZOHAIR
                  </h1>
                  <span
                    aria-hidden="true"
                    className="inline-block w-3 h-3 bg-[#FF7138] rotate-45"
                  />
                </div>

                {publicSettings.heroSubheadline && (
                  <p
                    data-b="text"
                    className="text-sm sm:text-base font-semibold tracking-wide text-[#FF7138]"
                  >
                    {publicSettings.heroSubheadline}
                  </p>
                )}
              </div>

              <h2
                data-b="text"
                className="font-display text-2xl sm:text-4xl lg:text-[2.75rem] font-extrabold tracking-tight leading-[1.08] text-balance text-[#F5F0E8]"
              >
                {publicSettings.heroHeadline}
              </h2>

              <p
                data-b="text"
                className="max-w-xl text-sm sm:text-base leading-relaxed text-[#F5F0E8]/75"
              >
                {publicSettings.heroDescription}
              </p>

              {/* Magnetic CTAs */}
              <div className="flex flex-wrap items-center gap-4 pt-2">
                <motion.button
                  data-b="box"
                  data-magnetic="true"
                  data-magnetic-strength="9"
                  data-ripple="true"
                  whileHover={{ scale: 1.04, y: -2 }}
                  whileTap={{ scale: 0.96 }}
                  type="button"
                  onClick={() => scrollToSection('work')}
                  className="inline-flex items-center gap-2.5 px-7 py-3.5 bg-[#FF7138] text-[#07070B] font-display text-sm sm:text-base font-extrabold tracking-tight hover:bg-[#ff8554] transition-colors shadow-[0_12px_36px_rgba(255,113,56,0.28)] cursor-pointer"
                >
                  {publicSettings.heroPrimaryCtaLabel || 'Explore My Work'}
                  <ArrowRight className="w-4 h-4" />
                </motion.button>

                <motion.button
                  data-b="box"
                  data-magnetic="true"
                  data-magnetic-strength="9"
                  data-ripple="true"
                  whileHover={{ scale: 1.04, y: -2 }}
                  whileTap={{ scale: 0.96 }}
                  type="button"
                  onClick={() => scrollToSection('contact')}
                  className="inline-flex items-center gap-2.5 px-7 py-3.5 border border-[#22D3EE]/55 bg-[#0D0E16]/75 backdrop-blur-md text-[#F5F0E8] font-display text-sm sm:text-base font-bold tracking-tight hover:border-[#22D3EE] hover:bg-[#22D3EE] hover:text-[#07070B] transition-colors cursor-pointer"
                >
                  {publicSettings.heroSecondaryCtaLabel || "Let's Work Together"}
                </motion.button>
              </div>
            </div>

            {/* Right Interactive 3D Creative Object (No Personal Photo) */}
            <div className="lg:col-span-6">
              <div
                data-b="box"
                data-anim="hero-3d-frame"
                className="relative rounded-2xl bg-[#0D0E16]/65 backdrop-blur-md border border-[#F5F0E8]/12 shadow-[0_30px_100px_rgba(0,0,0,0.65)] overflow-hidden"
              >
                <Hero3DScene />
              </div>
            </div>
          </div>
        </motion.div>

        {/* Bottom Studio Footer Line inside Hero */}
        <div
          data-block=""
          className="relative z-10 max-w-[1440px] w-full mx-auto px-6 lg:px-10 pt-4 flex flex-wrap items-center justify-between gap-4 text-xs text-[#F5F0E8]/60"
        >
          <div data-b="box" className="font-mono-tabular font-semibold tracking-wider">
            KRE-ZOHER · {liveTime}
          </div>
          <div data-b="text" className="hidden sm:block tracking-wide text-[#F5F0E8]/55">
            Scroll to explore services, 3D crafts, skills & portfolio
          </div>
        </div>
      </section>

      {/* 2. KINETIC DISCIPLINE RIBBON + ABOUT ME SECTION */}
      <section
        id="about"
        data-section="about"
        data-block=""
        className="relative overflow-hidden bg-[#0A0B10] border-b border-[#F5F0E8]/10"
      >
        {/* Kinetic Discipline Marquee Ribbon */}
        <div
          aria-hidden="true"
          data-block=""
          data-b="box"
          className="bg-gradient-to-r from-[#FF7138] via-[#FF8554] to-[#22D3EE] text-[#07070B] py-3.5 border-y border-[#F5F0E8]/15 overflow-hidden"
        >
          <div className="animate-marquee-slow flex items-center gap-10">
            {[0, 1, 2, 3].map((copy) => (
              <div key={copy} className="flex items-center gap-10 shrink-0">
                {tickerDisciplines.map((label, idx) => (
                  <span
                    key={`${copy}-${idx}`}
                    className="font-display text-sm sm:text-base font-extrabold tracking-tight flex items-center gap-10 whitespace-nowrap"
                  >
                    <span>{label}</span>
                    <span className="text-[#07070B]/45">◆</span>
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>

        <div className="relative z-10 max-w-[1440px] mx-auto px-6 lg:px-10 py-20 lg:py-28 space-y-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <motion.div
              initial={{ opacity: 0, y: 40 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.7, ease: EASE_K72 }}
              className="lg:col-span-6 space-y-3"
            >
              <p data-b="text" className="text-xs font-mono uppercase tracking-[0.22em] text-[#22D3EE]">
                About Me · Zohair
              </p>
              <h2
                data-b="text"
                data-anim="mask-reveal"
                className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1.06] text-balance text-[#F5F0E8]"
              >
                {publicSettings.aboutHeadline}
              </h2>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 40 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.7, delay: 0.1, ease: EASE_K72 }}
              className="lg:col-span-6 space-y-5 text-[16px] leading-relaxed text-[#F5F0E8]/80"
            >
              <p data-b="text">{publicSettings.aboutDescription}</p>
              {publicSettings.aboutSecondaryText && (
                <p data-b="text" className="text-[#F5F0E8]/65">
                  {publicSettings.aboutSecondaryText}
                </p>
              )}
            </motion.div>
          </div>

          {/* Interactive Creative Pillars (No fake stats) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 border-t border-[#F5F0E8]/10 pt-10">
            {[
              {
                index: '01',
                title: 'Graphic & Brand Craft',
                detail: 'Identity systems, editorial posters, YouTube thumbnails, and visual campaigns.',
                accent: 'text-[#FF7138] border-[#FF7138]/30',
              },
              {
                index: '02',
                title: 'Website Engineering',
                detail: 'Responsive interactive React interfaces, smooth transitions, and Three.js spaces.',
                accent: 'text-[#22D3EE] border-[#22D3EE]/30',
              },
              {
                index: '03',
                title: 'AI Creative Direction',
                detail: 'Custom generative art direction, concept exploration, and brand-aligned visuals.',
                accent: 'text-[#FF7138] border-[#FF7138]/30',
              },
              {
                index: '04',
                title: 'CGI & Motion Stories',
                detail: 'Blender 3D product commercials, dynamic editing, and rhythmic motion graphics.',
                accent: 'text-[#22D3EE] border-[#22D3EE]/30',
              },
            ].map((pillar, idx) => (
              <motion.div
                key={pillar.index}
                data-b="box"
                data-tilt="true"
                initial={{ opacity: 0, y: 28 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.18 }}
                transition={{ duration: 0.55, delay: idx * 0.08, ease: EASE_K72 }}
                className={`relative overflow-hidden p-6 bg-[#0D0E16]/85 backdrop-blur-md border ${pillar.accent} space-y-3 transition-all`}
              >
                <span className={`font-mono-tabular text-xs font-bold ${pillar.accent.split(' ')[0]}`}>
                  {pillar.index}
                </span>
                <h3 data-b="text" className="font-display text-lg font-bold text-[#F5F0E8]">
                  {pillar.title}
                </h3>
                <p data-b="text" className="text-xs leading-relaxed text-[#F5F0E8]/68">
                  {pillar.detail}
                </p>
              </motion.div>
            ))}
          </div>

          {/* Optional CMS-configured Stats if intentionally added in Admin */}
          {publicSettings.stats && publicSettings.stats.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border-t border-[#F5F0E8]/10 pt-10 gap-8">
              {publicSettings.stats.map((stat, idx) => (
                <motion.div
                  key={`${stat.label}-${idx}`}
                  data-b="box"
                  initial={{ opacity: 0, y: 32 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.55, delay: idx * 0.08, ease: EASE_K72 }}
                  className="space-y-1.5"
                >
                  <div
                    data-b="text"
                    className="font-display font-mono-tabular text-4xl sm:text-5xl font-extrabold tracking-tight text-[#FF7138]"
                  >
                    {stat.value}
                  </div>
                  <div data-b="text" className="text-sm font-bold text-[#F5F0E8]">
                    {stat.label}
                  </div>
                  {stat.context && (
                    <p data-b="text" className="text-xs text-[#F5F0E8]/60 leading-relaxed">
                      {stat.context}
                    </p>
                  )}
                </motion.div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 3. MY SERVICES (9 PREMIUM ANIMATED SERVICE CARDS) */}
      <section
        id="services"
        data-section="services"
        data-block=""
        className="relative overflow-hidden py-20 lg:py-28 bg-[#07070B] border-b border-[#F5F0E8]/10"
      >
        <div className="relative z-10 max-w-[1440px] mx-auto px-6 lg:px-10">
          <motion.div
            initial={{ opacity: 0, y: 36 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.65, ease: EASE_K72 }}
            className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-14"
          >
            <div className="max-w-2xl">
              <p data-b="text" className="text-xs font-mono uppercase tracking-[0.22em] text-[#FF7138] mb-3">
                Creative Capabilities
              </p>
              <h2
                data-b="text"
                data-anim="mask-reveal"
                className="font-display text-4xl sm:text-6xl font-extrabold tracking-tight text-balance text-[#F5F0E8]"
              >
                {publicSettings.servicesSectionTitle || 'My Services'}
              </h2>
            </div>
            <p data-b="text" className="max-w-md text-sm leading-relaxed text-[#F5F0E8]/70">
              {publicSettings.servicesSectionSubtitle}
            </p>
          </motion.div>

          {publicServices.length === 0 ? (
            <div className="p-12 bg-[#0D0E16]/80 border border-[#F5F0E8]/12 text-center text-sm text-[#F5F0E8]/65">
              No published services available right now.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {publicServices.map((service, idx) => {
                const isHovered = hoveredServiceIdx === idx;
                const Icon = getServiceIcon(service.name);
                const useCyan = idx % 2 === 1;
                return (
                  <motion.article
                    key={service.id}
                    data-block=""
                    data-b="box"
                    data-tilt="true"
                    initial={{ opacity: 0, y: 38 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.12 }}
                    transition={{
                      duration: 0.55,
                      delay: Math.min((idx % 3) * 0.08, 0.24),
                      ease: EASE_K72,
                    }}
                    onMouseEnter={() => setHoveredServiceIdx(idx)}
                    onMouseLeave={() => setHoveredServiceIdx(null)}
                    className={`group relative overflow-hidden p-7 bg-[#0D0E16]/85 backdrop-blur-md border transition-all duration-300 flex flex-col justify-between gap-6 ${
                      isHovered
                        ? useCyan
                          ? 'border-[#22D3EE]/80 shadow-[0_18px_60px_rgba(34,211,238,0.14)]'
                          : 'border-[#FF7138]/80 shadow-[0_18px_60px_rgba(255,113,56,0.14)]'
                        : 'border-[#F5F0E8]/12'
                    }`}
                  >
                    {/* Subtle Corner Glow */}
                    <div
                      aria-hidden="true"
                      className={`pointer-events-none absolute -top-16 -right-16 w-40 h-40 rounded-full blur-3xl transition-opacity duration-300 ${
                        useCyan ? 'bg-[#22D3EE]/20' : 'bg-[#FF7138]/20'
                      } ${isHovered ? 'opacity-100' : 'opacity-0'}`}
                    />

                    <div className="relative z-10 space-y-5">
                      <div className="flex items-start justify-between gap-4">
                        <div
                          className={`w-12 h-12 flex items-center justify-center border transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3 ${
                            useCyan
                              ? 'border-[#22D3EE]/35 bg-[#22D3EE]/10 text-[#22D3EE]'
                              : 'border-[#FF7138]/35 bg-[#FF7138]/10 text-[#FF7138]'
                          }`}
                        >
                          <Icon className="w-5 h-5" />
                        </div>
                        <span className="font-mono-tabular text-xs font-bold text-[#F5F0E8]/45">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                      </div>

                      <div className="space-y-2.5">
                        <h3
                          data-b="text"
                          className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-[#F5F0E8]"
                        >
                          {service.name}
                        </h3>
                        <p
                          data-b="text"
                          className="text-sm leading-relaxed text-[#F5F0E8]/72"
                        >
                          {service.description}
                        </p>
                      </div>

                      {service.features.length > 0 && (
                        <ul className="space-y-2 pt-2 border-t border-[#F5F0E8]/10">
                          {service.features.slice(0, 4).map((feat, fIdx) => (
                            <li
                              key={fIdx}
                              className="flex items-start gap-2 text-xs text-[#F5F0E8]/80"
                            >
                              <Check
                                className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                                  useCyan ? 'text-[#22D3EE]' : 'text-[#FF7138]'
                                }`}
                              />
                              <span data-b="text">{feat}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <div className="relative z-10 pt-4 border-t border-[#F5F0E8]/10 flex items-center justify-between gap-3">
                      <span data-b="text" className="font-mono-tabular text-xs font-semibold text-[#F5F0E8]/60">
                        {service.startingPrice || 'Custom Scope'}
                      </span>

                      <button
                        type="button"
                        data-magnetic="true"
                        data-magnetic-strength="6"
                        data-ripple="true"
                        onClick={() => {
                          setSubmitSuccess(false);
                          setSelectedService(service.name);
                          scrollToSection('contact');
                        }}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold transition-colors cursor-pointer ${
                          useCyan
                            ? 'bg-[#22D3EE]/12 text-[#22D3EE] hover:bg-[#22D3EE] hover:text-[#07070B]'
                            : 'bg-[#FF7138]/12 text-[#FF7138] hover:bg-[#FF7138] hover:text-[#07070B]'
                        }`}
                      >
                        Start Project
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </motion.article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* 4. PORTFOLIO / PROJECTS SHOWCASE (ELEGANT EMPTY STATE WHEN NO REAL PROJECTS PUBLISHED) */}
      <section
        id="work"
        data-section="work"
        data-block=""
        className="relative overflow-hidden py-20 lg:py-28 bg-[#0A0B10] border-b border-[#F5F0E8]/10"
      >
        <div className="relative z-10 max-w-[1440px] mx-auto px-6 lg:px-10">
          <motion.div
            initial={{ opacity: 0, y: 36 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.65, ease: EASE_K72 }}
            className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10"
          >
            <div>
              <p data-b="text" className="text-xs font-mono uppercase tracking-[0.22em] text-[#FF7138] mb-3">
                Portfolio Showcase
              </p>
              <h2
                data-anim="mask-reveal"
                className="font-display text-4xl sm:text-6xl lg:text-7xl font-extrabold tracking-tight uppercase flex items-start gap-2 leading-none text-[#F5F0E8]"
              >
                <span data-b="text">{publicSettings.portfolioSectionTitle || 'Selected Works'}</span>
                <sup
                  data-b="box"
                  className="font-mono-tabular text-xl sm:text-3xl font-bold text-[#22D3EE] mt-2"
                >
                  {filteredProjects.length}
                </sup>
              </h2>
            </div>
            <p data-b="text" className="max-w-md text-sm leading-relaxed text-[#F5F0E8]/70">
              {publicSettings.portfolioSectionSubtitle}
            </p>
          </motion.div>

          {/* Category Filter Bar */}
          <div
            data-anim="stagger-children"
            className="flex items-center gap-2 overflow-x-auto pb-4 mb-10 border-b border-[#F5F0E8]/10"
          >
            {['All', ...PROJECT_CATEGORIES].map((cat) => {
              const active = selectedCategory === cat;
              return (
                <motion.button
                  key={cat}
                  data-b="box"
                  data-magnetic="true"
                  data-magnetic-strength="5"
                  data-ripple="true"
                  whileTap={{ scale: 0.96 }}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-4 py-2 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#FF7138] text-[#07070B]'
                      : 'bg-[#0D0E16] text-[#F5F0E8]/70 hover:text-[#F5F0E8] border border-[#F5F0E8]/12 hover:border-[#22D3EE]/50'
                  }`}
                >
                  {cat}
                </motion.button>
              );
            })}
          </div>

          {filteredProjects.length === 0 ? (
            /* Elegant Empty Portfolio State — Zero fake projects or admin shortcuts */
            <motion.div
              data-b="box"
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.6, ease: EASE_K72 }}
              className="relative overflow-hidden p-12 sm:p-16 bg-[#0D0E16]/85 backdrop-blur-md border border-[#F5F0E8]/12 text-center space-y-6"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(34,211,238,0.08),transparent_60%),radial-gradient(circle_at_bottom,rgba(255,113,56,0.08),transparent_60%)]"
              />
              <div className="relative z-10 mx-auto w-16 h-16 flex items-center justify-center border border-[#22D3EE]/35 bg-[#22D3EE]/10 text-[#22D3EE]">
                <Layers className="w-7 h-7" />
              </div>
              <div className="relative z-10 max-w-xl mx-auto space-y-2.5">
                <h3 data-b="text" className="font-display text-2xl sm:text-3xl font-extrabold text-[#F5F0E8]">
                  {selectedCategory === 'All'
                    ? 'Curated Showcase Launching Soon'
                    : `No Projects in ${selectedCategory} Yet`}
                </h3>
                <p data-b="text" className="text-sm leading-relaxed text-[#F5F0E8]/68">
                  {selectedCategory === 'All'
                    ? 'Every piece showcased here is crafted and published personally by Zohair. Check back shortly for newly released designs, CGI commercials, and interactive web builds—or start a custom project together.'
                    : 'Select "All" to view other disciplines or reach out to commission a bespoke project in this category.'}
                </p>
              </div>
              <div className="relative z-10 flex flex-wrap items-center justify-center gap-4 pt-2">
                {selectedCategory !== 'All' && (
                  <button
                    type="button"
                    onClick={() => setSelectedCategory('All')}
                    className="px-5 py-2.5 border border-[#F5F0E8]/25 text-xs font-bold text-[#F5F0E8] hover:border-[#22D3EE] hover:text-[#22D3EE] transition-colors cursor-pointer"
                  >
                    Show All Categories
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => scrollToSection('contact')}
                  className="inline-flex items-center gap-2 px-6 py-3 bg-[#FF7138] text-[#07070B] text-xs font-extrabold hover:bg-[#ff8554] transition-colors cursor-pointer"
                >
                  Commission a Custom Project
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </motion.div>
          ) : (
            <motion.div layout className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8">
              <AnimatePresence mode="popLayout">
                {filteredProjects.map((project, idx) => (
                  <motion.article
                    key={project.id}
                    layout
                    data-block=""
                    data-b="box"
                    data-tilt="true"
                    initial={{ opacity: 0, y: 48, scale: 0.96 }}
                    whileInView={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.94 }}
                    viewport={{ once: true, amount: 0.12 }}
                    transition={{
                      duration: 0.6,
                      delay: (idx % 2) * 0.08,
                      ease: EASE_K72,
                    }}
                    onClick={() => setActiveProject(project)}
                    className="group relative overflow-hidden cursor-pointer p-4 bg-[#0D0E16]/85 border border-[#F5F0E8]/12 hover:border-[#FF7138]/75 transition-colors space-y-3"
                  >
                    <div className="flex items-center justify-between gap-4 border-b border-[#F5F0E8]/10 pb-2.5 text-xs">
                      <span data-b="text" className="font-bold text-[#22D3EE] truncate">
                        {project.clientName || project.category}
                      </span>
                      <span data-b="text" className="text-[#F5F0E8]/65 truncate hidden sm:inline">
                        {project.category}
                        {project.featured ? ' · Featured' : ''}
                        {previewMode && project.status === 'draft' ? ' · Draft' : ''}
                      </span>
                      <span
                        data-b="text"
                        className="font-mono-tabular font-semibold text-[#F5F0E8]/60 shrink-0"
                      >
                        {project.completionDate || '2026'}
                      </span>
                    </div>

                    <div
                      data-b="box"
                      data-anim="media-mask"
                      className="relative aspect-[4/3] overflow-hidden bg-[#07070B] transition-[border-radius] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:rounded-[28px]"
                    >
                      <SafeImage
                        src={project.thumbnailUrl || project.images[0]}
                        fallbackSrc={DEFAULT_IMAGES.webDev}
                        alt={project.title}
                        fallbackTitle={project.title}
                        className="w-full h-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.07]"
                      />
                      <div className="absolute inset-0 bg-[#07070B]/55 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center">
                        <span className="px-7 py-2.5 border border-[#22D3EE] font-display text-xs sm:text-sm font-extrabold tracking-wide uppercase text-[#F5F0E8] bg-[#07070B]/85 backdrop-blur-md">
                          Inspect Project
                        </span>
                      </div>
                    </div>

                    <div className="flex items-start justify-between gap-4 pt-1">
                      <div className="space-y-1.5 min-w-0">
                        <h3
                          data-b="text"
                          className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#F5F0E8] group-hover:text-[#FF7138] transition-colors truncate"
                        >
                          {project.title}
                        </h3>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#F5F0E8]/60">
                          {project.technologies.length > 0 && (
                            <p data-b="text" className="truncate">
                              {project.technologies.slice(0, 4).join(' · ')}
                            </p>
                          )}
                          {project.projectUrl && (
                            <span className="inline-flex items-center gap-1 font-semibold text-[#22D3EE]">
                              <ExternalLink className="w-3 h-3" />
                              Live Link
                            </span>
                          )}
                          {project.projectFileUrl && (
                            <span className="inline-flex items-center gap-1 font-semibold text-[#FF7138]">
                              <FileText className="w-3 h-3" />
                              File Attached
                            </span>
                          )}
                        </div>
                      </div>
                      <ArrowUpRight className="w-5 h-5 shrink-0 mt-1 text-[#F5F0E8]/55 group-hover:text-[#FF7138] group-hover:translate-x-1 group-hover:-translate-y-1 transition-all duration-200" />
                    </div>
                  </motion.article>
                ))}
              </AnimatePresence>
            </motion.div>
          )}
        </div>
      </section>

      {/* 5. SKILLS & TOOLS SECTION */}
      <section
        id="skills"
        data-section="skills"
        data-block=""
        className="relative overflow-hidden py-20 lg:py-28 bg-[#07070B] border-b border-[#F5F0E8]/10"
      >
        <div className="relative z-10 max-w-[1440px] mx-auto px-6 lg:px-10 space-y-12">
          <motion.div
            initial={{ opacity: 0, y: 36 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.65, ease: EASE_K72 }}
            className="flex flex-col lg:flex-row lg:items-end justify-between gap-6"
          >
            <div className="max-w-2xl">
              <p data-b="text" className="text-xs font-mono uppercase tracking-[0.22em] text-[#22D3EE] mb-3">
                Creative & Engineering Stack
              </p>
              <h2
                data-b="text"
                data-anim="mask-reveal"
                className="font-display text-4xl sm:text-6xl font-extrabold tracking-tight text-[#F5F0E8]"
              >
                Skills & Tools
              </h2>
            </div>
            <p data-b="text" className="max-w-md text-sm leading-relaxed text-[#F5F0E8]/70">
              Combining precision design software, real-time 3D pipelines, and modern frontend architecture.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Interactive Skills Matrix */}
            <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {ZOHAIR_SKILLS_TOOLS.map((tool, idx) => {
                const selected = idx === activeSkillIdx;
                const isCyan = idx % 2 === 1;
                return (
                  <motion.button
                    key={tool.name}
                    type="button"
                    data-b="box"
                    data-tilt="true"
                    data-ripple="true"
                    onClick={() => setActiveSkillIdx(idx)}
                    onMouseEnter={() => setActiveSkillIdx(idx)}
                    initial={{ opacity: 0, y: 24 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.15 }}
                    transition={{ duration: 0.45, delay: Math.min(idx * 0.05, 0.3), ease: EASE_K72 }}
                    className={`relative overflow-hidden text-left p-5 bg-[#0D0E16]/85 backdrop-blur-md border transition-all cursor-pointer space-y-3 ${
                      selected
                        ? isCyan
                          ? 'border-[#22D3EE] shadow-[0_0_30px_rgba(34,211,238,0.12)]'
                          : 'border-[#FF7138] shadow-[0_0_30px_rgba(255,113,56,0.12)]'
                        : 'border-[#F5F0E8]/10 hover:border-[#F5F0E8]/30'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <div className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#F5F0E8]/50">
                          {tool.category}
                        </div>
                        <h3 className="font-display text-lg font-bold text-[#F5F0E8]">
                          {tool.name}
                        </h3>
                      </div>
                      <span
                        className={`font-mono-tabular text-sm font-extrabold ${
                          isCyan ? 'text-[#22D3EE]' : 'text-[#FF7138]'
                        }`}
                      >
                        {tool.level}%
                      </span>
                    </div>

                    {/* Animated Progress Indicator Bar */}
                    <div className="h-1.5 w-full bg-[#F5F0E8]/10 overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        whileInView={{ width: `${tool.level}%` }}
                        viewport={{ once: true, amount: 0.2 }}
                        transition={{ duration: 0.9, delay: 0.1 + idx * 0.05, ease: EASE_K72 }}
                        className={`h-full ${
                          isCyan
                            ? 'bg-gradient-to-r from-[#22D3EE] to-[#67E8F9]'
                            : 'bg-gradient-to-r from-[#FF7138] to-[#FFB02E]'
                        }`}
                      />
                    </div>
                  </motion.button>
                );
              })}
            </div>

            {/* Active Tool Inspector Spotlight */}
            <div className="lg:col-span-4">
              <motion.div
                key={activeSkill.name}
                data-b="box"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, ease: EASE_K72 }}
                className="p-7 bg-[#0D0E16]/90 backdrop-blur-md border border-[#22D3EE]/35 space-y-5 sticky top-24"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#22D3EE]">
                    {activeSkill.category}
                  </span>
                  <span className="font-mono-tabular text-xs font-bold text-[#FF7138]">
                    {activeSkill.level}% Focus
                  </span>
                </div>

                <h3 className="font-display text-3xl font-extrabold text-[#F5F0E8]">
                  {activeSkill.name}
                </h3>

                <p className="text-sm leading-relaxed text-[#F5F0E8]/75">
                  {activeSkill.summary}
                </p>

                <div className="flex flex-wrap gap-2">
                  {activeSkill.highlights.map((tag) => (
                    <span
                      key={tag}
                      className="px-2.5 py-1 text-[11px] font-mono uppercase tracking-[0.12em] bg-[#F5F0E8]/5 border border-[#F5F0E8]/15 text-[#F5F0E8]/80"
                    >
                      {tag}
                    </span>
                  ))}
                </div>

                <div className="pt-4 border-t border-[#F5F0E8]/10 flex items-center justify-between text-xs text-[#F5F0E8]/60">
                  <span>Used across Kre-Zoher projects</span>
                  <button
                    type="button"
                    onClick={() => scrollToSection('contact')}
                    className="font-bold text-[#FF7138] hover:underline cursor-pointer"
                  >
                    Hire with this stack →
                  </button>
                </div>
              </motion.div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. TESTIMONIALS SECTION (ONLY SHOWN IF ADMIN ADDS REAL TESTIMONIALS) */}
      {publicTestimonials.length > 0 && (
        <section
          id="testimonials"
          data-section="testimonials"
          data-block=""
          className="relative overflow-hidden py-20 lg:py-24 bg-[#0A0B10] border-b border-[#F5F0E8]/10 text-[#F5F0E8]"
        >
          <div className="relative z-10 max-w-[1440px] mx-auto px-6 lg:px-10">
            <motion.div
              initial={{ opacity: 0, y: 36 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.65, ease: EASE_K72 }}
              className="mb-12"
            >
              <p data-b="text" className="text-xs font-mono uppercase tracking-[0.22em] text-[#22D3EE] mb-2">
                Client Outcomes
              </p>
              <h2
                data-b="text"
                data-anim="mask-reveal"
                className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight"
              >
                Partner Feedback
              </h2>
            </motion.div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {publicTestimonials.map((item, idx) => (
                <motion.blockquote
                  key={item.id}
                  data-b="box"
                  data-tilt="true"
                  initial={{ opacity: 0, y: 36 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.15 }}
                  transition={{ duration: 0.55, delay: idx * 0.1, ease: EASE_K72 }}
                  className="relative overflow-hidden p-7 bg-[#0D0E16]/85 border border-[#F5F0E8]/12 hover:border-[#22D3EE]/60 transition-colors flex flex-col justify-between gap-6"
                >
                  <div className="space-y-4">
                    {item.outcomeMetric && (
                      <p data-b="text" className="font-mono-tabular text-xs font-semibold text-[#FF7138]">
                        {item.outcomeMetric}
                      </p>
                    )}
                    <p data-b="text" className="text-[15px] leading-relaxed text-[#F5F0E8]/90">
                      “{item.quote}”
                    </p>
                  </div>
                  <footer className="border-t border-[#F5F0E8]/10 pt-4 text-xs">
                    <div data-b="text" className="font-bold text-[#F5F0E8]">
                      {item.clientName}
                    </div>
                    <div data-b="text" className="text-[#F5F0E8]/60">
                      {item.role}
                      {item.company ? ` · ${item.company}` : ''}
                    </div>
                  </footer>
                </motion.blockquote>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 7. CONTACT / INQUIRY SECTION */}
      <section
        id="contact"
        data-section="contact"
        data-block=""
        className="relative overflow-hidden py-20 lg:py-28 bg-[#0A0B10]"
      >
        <div className="relative z-10 max-w-[1440px] mx-auto px-6 lg:px-10 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16">
          <motion.div
            initial={{ opacity: 0, y: 36 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.65, ease: EASE_K72 }}
            className="lg:col-span-5 space-y-7"
          >
            <p data-b="text" className="text-xs font-mono uppercase tracking-[0.22em] text-[#22D3EE]">
              Start a Project
            </p>
            <h2
              data-b="text"
              data-anim="mask-reveal"
              className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight text-balance text-[#F5F0E8]"
            >
              Let&apos;s build something unforgettable.
            </h2>
            <p data-b="text" className="text-[15px] leading-relaxed text-[#F5F0E8]/75">
              Share your project type, budget range, and creative goals. Inquiries are saved directly
              to Zohair&apos;s studio workspace and pre-filled for instant WhatsApp messaging.
            </p>

            {/* Direct Contact Cards */}
            <div className="space-y-3 pt-2">
              <a
                data-b="box"
                data-cursor-dock="bottom"
                href={directWhatsAppHref}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between gap-4 p-4 bg-[#0D0E16] border border-[#25D366]/40 hover:border-[#25D366] transition-colors group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 flex items-center justify-center bg-[#25D366]/15 text-[#25D366]">
                    <MessageCircle className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-[#25D366]">Instant WhatsApp Chat</div>
                    <div className="text-sm font-mono-tabular font-bold text-[#F5F0E8]">
                      {publicSettings.contactPhone}
                    </div>
                  </div>
                </div>
                <ArrowUpRight className="w-4 h-4 text-[#25D366] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
              </a>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <a
                  data-b="box"
                  data-cursor-dock="bottom"
                  href={`mailto:${publicSettings.contactEmail}`}
                  className="p-4 bg-[#0D0E16] border border-[#F5F0E8]/12 hover:border-[#22D3EE]/60 transition-colors space-y-1"
                >
                  <div className="flex items-center gap-2 text-xs text-[#22D3EE]">
                    <Mail className="w-3.5 h-3.5" />
                    <span>Email</span>
                  </div>
                  <div className="text-xs sm:text-sm font-semibold text-[#F5F0E8] truncate">
                    {publicSettings.contactEmail}
                  </div>
                </a>

                <a
                  data-b="box"
                  data-cursor-dock="bottom"
                  href={`tel:${publicSettings.contactPhone.replace(/[^+\d]/g, '')}`}
                  className="p-4 bg-[#0D0E16] border border-[#F5F0E8]/12 hover:border-[#FF7138]/60 transition-colors space-y-1"
                >
                  <div className="flex items-center gap-2 text-xs text-[#FF7138]">
                    <Phone className="w-3.5 h-3.5" />
                    <span>Phone</span>
                  </div>
                  <div className="text-xs sm:text-sm font-mono-tabular font-semibold text-[#F5F0E8] truncate">
                    {publicSettings.contactPhone}
                  </div>
                </a>
              </div>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 36 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.65, delay: 0.1, ease: EASE_K72 }}
            className="lg:col-span-7"
          >
            {submitSuccess ? (
              <motion.div
                data-b="box"
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                className="p-8 sm:p-10 border border-[#22D3EE]/35 bg-[#0D0E16] space-y-5"
              >
                <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#22D3EE]">
                  Inquiry Saved · WhatsApp Ready
                </p>
                <h3 className="font-display text-2xl font-bold text-[#F5F0E8]">
                  Thank you — your brief has been sent to Zohair.
                </h3>
                <p className="text-sm text-[#F5F0E8]/75">
                  Your message has been saved and pre-filled into WhatsApp. If WhatsApp did not launch
                  automatically, use the button below.
                </p>
                {lastWhatsAppPreview && (
                  <pre className="p-4 bg-[#07070B] border border-[#F5F0E8]/12 text-xs text-[#F5F0E8]/85 whitespace-pre-wrap font-sans leading-relaxed">
                    {lastWhatsAppPreview}
                  </pre>
                )}
                <div className="flex flex-wrap items-center gap-3">
                  {lastWhatsAppUrl && (
                    <a
                      href={lastWhatsAppUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#25D366] text-[#07070B] text-xs font-bold hover:brightness-95 transition-all"
                    >
                      <MessageCircle className="w-4 h-4" />
                      Open WhatsApp Now
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => setSubmitSuccess(false)}
                    className="px-5 py-2.5 bg-[#FF7138] text-[#07070B] text-xs font-bold hover:bg-[#ff8554] transition-colors cursor-pointer"
                  >
                    Send Another Message
                  </button>
                </div>
              </motion.div>
            ) : (
              <form
                onSubmit={handleInquirySubmit}
                data-b="box"
                className="p-6 sm:p-10 border border-[#F5F0E8]/12 bg-[#0D0E16]/90 backdrop-blur-md space-y-5"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div>
                    <label
                      data-b="text"
                      className="block text-xs font-semibold text-[#F5F0E8]/85 mb-1.5"
                      htmlFor="inq-name"
                    >
                      Name *
                    </label>
                    <input
                      id="inq-name"
                      data-b="box"
                      type="text"
                      required
                      maxLength={120}
                      value={clientName}
                      onChange={(e) => setClientName(e.target.value)}
                      placeholder="Your full name"
                      className="w-full px-3.5 py-2.5 bg-[#07070B] border border-[#F5F0E8]/18 text-sm text-[#F5F0E8] placeholder:text-[#F5F0E8]/35 focus:outline-none focus:border-[#22D3EE]"
                    />
                  </div>
                  <div>
                    <label
                      data-b="text"
                      className="block text-xs font-semibold text-[#F5F0E8]/85 mb-1.5"
                      htmlFor="inq-email"
                    >
                      Email *
                    </label>
                    <input
                      id="inq-email"
                      data-b="box"
                      type="email"
                      required
                      maxLength={254}
                      value={clientEmail}
                      onChange={(e) => setClientEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full px-3.5 py-2.5 bg-[#07070B] border border-[#F5F0E8]/18 text-sm text-[#F5F0E8] placeholder:text-[#F5F0E8]/35 focus:outline-none focus:border-[#22D3EE]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div>
                    <label
                      data-b="text"
                      className="block text-xs font-semibold text-[#F5F0E8]/85 mb-1.5"
                      htmlFor="inq-company"
                    >
                      Brand / Channel
                    </label>
                    <input
                      id="inq-company"
                      data-b="box"
                      type="text"
                      maxLength={160}
                      value={company}
                      onChange={(e) => setCompany(e.target.value)}
                      placeholder="Optional"
                      className="w-full px-3.5 py-2.5 bg-[#07070B] border border-[#F5F0E8]/18 text-sm text-[#F5F0E8] placeholder:text-[#F5F0E8]/35 focus:outline-none focus:border-[#22D3EE]"
                    />
                  </div>
                  <div>
                    <label
                      data-b="text"
                      className="block text-xs font-semibold text-[#F5F0E8]/85 mb-1.5"
                      htmlFor="inq-service"
                    >
                      Project Type *
                    </label>
                    <select
                      id="inq-service"
                      data-b="box"
                      value={effectiveSelectedService}
                      onChange={(e) => setSelectedService(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-[#07070B] border border-[#F5F0E8]/18 text-sm text-[#F5F0E8] focus:outline-none focus:border-[#22D3EE]"
                    >
                      {publicServices.map((s) => (
                        <option key={s.id} value={s.name}>
                          {s.name}
                        </option>
                      ))}
                      {PROJECT_CATEGORIES.filter(
                        (cat) => !publicServices.some((s) => s.name === cat)
                      ).map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div>
                    <label
                      data-b="text"
                      className="block text-xs font-semibold text-[#F5F0E8]/85 mb-1.5"
                      htmlFor="inq-budget"
                    >
                      Budget
                    </label>
                    <select
                      id="inq-budget"
                      data-b="box"
                      value={budget}
                      onChange={(e) => setBudget(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-[#07070B] border border-[#F5F0E8]/18 text-sm text-[#F5F0E8] focus:outline-none focus:border-[#22D3EE]"
                    >
                      <option value="Under $500">Under $500</option>
                      <option value="$500 – $1,000">$500 – $1,000</option>
                      <option value="$1,000 – $3,000">$1,000 – $3,000</option>
                      <option value="$3,000 – $8,000">$3,000 – $8,000</option>
                      <option value="$8,000+">$8,000+</option>
                    </select>
                  </div>

                  {publicProjects.length > 0 && (
                    <div>
                      <label
                        data-b="text"
                        className="block text-xs font-semibold text-[#F5F0E8]/85 mb-1.5"
                        htmlFor="inq-liked-project"
                      >
                        Reference Project
                      </label>
                      <select
                        id="inq-liked-project"
                        data-b="box"
                        value={preferredProject}
                        onChange={(e) => setPreferredProject(e.target.value)}
                        className="w-full px-3.5 py-2.5 bg-[#07070B] border border-[#F5F0E8]/18 text-sm text-[#F5F0E8] focus:outline-none focus:border-[#22D3EE]"
                      >
                        <option value="">Custom Concept</option>
                        {publicProjects.map((proj) => (
                          <option key={proj.id} value={proj.title}>
                            {proj.title}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                <div>
                  <label
                    data-b="text"
                    className="block text-xs font-semibold text-[#F5F0E8]/85 mb-1.5"
                    htmlFor="inq-desc"
                  >
                    Message *
                  </label>
                  <textarea
                    id="inq-desc"
                    data-b="box"
                    required
                    rows={4}
                    minLength={10}
                    maxLength={4000}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Tell Zohair about your vision, timeline, and deliverables..."
                    className="w-full px-3.5 py-2.5 bg-[#07070B] border border-[#F5F0E8]/18 text-sm text-[#F5F0E8] placeholder:text-[#F5F0E8]/35 focus:outline-none focus:border-[#22D3EE]"
                  />
                </div>

                {submitError && (
                  <p className="text-xs font-semibold text-red-300 bg-red-950/60 border border-red-800/60 px-3 py-2">
                    {submitError}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <motion.button
                    data-b="box"
                    data-magnetic="true"
                    data-magnetic-strength="8"
                    data-ripple="true"
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.97 }}
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center gap-2 px-6 py-3 bg-[#FF7138] text-[#07070B] text-sm font-extrabold hover:bg-[#ff8554] transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    <MessageCircle className="w-4 h-4" />
                    {submitting ? 'Submitting & Opening WhatsApp...' : 'Submit & Send via WhatsApp'}
                    <ArrowRight className="w-4 h-4" />
                  </motion.button>
                </div>
              </form>
            )}
          </motion.div>
        </div>
      </section>

      {/* 8. FOOTER (ZERO ADMIN CONTROLS, ZERO LINKEDIN/FIVERR) */}
      <footer
        id="footer"
        data-section="footer"
        data-block=""
        className="bg-[#07070B] text-[#F5F0E8] border-t border-[#F5F0E8]/10"
      >
        <div className="max-w-[1440px] mx-auto px-6 lg:px-10 py-14 space-y-12">
          <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8">
            <div className="space-y-2">
              <div className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-[#F5F0E8]">
                ZOHAIR
              </div>
              <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#22D3EE]">
                {publicSettings.footerTagline || 'Kre-Zoher Creative Boost'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {[
                { label: 'IG', href: publicSettings.instagramUrl },
                { label: 'BE', href: publicSettings.behanceUrl },
                { label: 'DR', href: publicSettings.dribbbleUrl },
              ]
                .filter((s) => Boolean(s.href))
                .map((s) => (
                  <a
                    key={s.label}
                    data-b="box"
                    data-magnetic="true"
                    data-magnetic-strength="6"
                    data-ripple="true"
                    href={s.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-5 py-2 border border-[#F5F0E8]/25 font-display text-lg font-extrabold hover:border-[#22D3EE] hover:text-[#22D3EE] transition-colors"
                  >
                    {s.label}
                  </a>
                ))}

              <a
                data-b="box"
                data-magnetic="true"
                data-magnetic-strength="7"
                data-ripple="true"
                href={directWhatsAppHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-2 border border-[#25D366]/60 text-[#25D366] font-display text-lg font-bold hover:bg-[#25D366] hover:text-[#07070B] transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                WHATSAPP
              </a>

              <button
                type="button"
                data-b="box"
                data-magnetic="true"
                data-magnetic-strength="8"
                data-ripple="true"
                onClick={() => scrollToSection('contact')}
                className="px-6 py-2 bg-[#FF7138] text-[#07070B] font-display text-lg font-extrabold hover:bg-[#ff8554] transition-colors cursor-pointer"
              >
                LET&apos;S WORK
              </button>
            </div>
          </div>

          <div className="pt-8 border-t border-[#F5F0E8]/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#F5F0E8]/60">
            <span data-b="box" data-cursor-dock="bottom" className="font-mono-tabular font-semibold">
              KRE-ZOHER · {liveTime}
            </span>
            <span data-b="text" data-cursor-dock="bottom">
              {publicSettings.footerCopyright}
            </span>
            <button
              type="button"
              data-b="box"
              data-magnetic="true"
              data-magnetic-strength="5"
              onClick={() => scrollToSection('top')}
              className="inline-flex items-center gap-1.5 font-bold hover:text-[#22D3EE] transition-colors cursor-pointer"
            >
              Back to Top
              <ArrowUp className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
