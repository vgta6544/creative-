import heroStudioImg from '../assets/images/hero_creative_studio_1794763588117.jpg';
import projectWebDevImg from '../assets/images/project_web_dev_1794763588824.jpg';
import projectWebDesignImg from '../assets/images/project_web_design_1794763589493.jpg';
import projectBrandImg from '../assets/images/project_brand_identity_1794763590273.jpg';
import projectSocialImg from '../assets/images/project_social_campaign_1794763589766.jpg';
import {
  MediaItem,
  ProjectItem,
  ServiceItem,
  TestimonialItem,
  WebsiteSettings,
} from '../types/cms';

export const DEFAULT_IMAGES = {
  heroStudio: heroStudioImg,
  webDev: projectWebDevImg,
  webDesign: projectWebDesignImg,
  brandIdentity: projectBrandImg,
  socialCampaign: projectSocialImg,
};

const BUNDLED_ASSET_ENTRIES: Array<[string, string]> = [
  ['hero_creative_studio_1794763588117', heroStudioImg],
  ['project_web_dev_1794763588824', projectWebDevImg],
  ['project_web_design_1794763589493', projectWebDesignImg],
  ['project_brand_identity_1794763590273', projectBrandImg],
  ['project_social_campaign_1794763589766', projectSocialImg],
];

export const LEGACY_SEED_PROJECT_IDS = new Set([
  'proj_statica_analytics',
  'proj_atelier_flagship',
  'proj_axon_rebrand',
  'proj_urban_form_campaign',
]);

export const LEGACY_SEED_TESTIMONIAL_IDS = new Set([
  'test_statica_vp',
  'test_atelier_founder',
  'test_axon_ceo',
]);

export const LEGACY_SEED_SERVICE_IDS = new Set([
  'svc_website_development',
  'svc_website_designing',
  'svc_graphic_designing',
]);

export const LEGACY_DEFAULT_HEADLINE = 'We engineer digital products and bold brand identities.';

/**
 * Ensures image URLs saved in Firestore from dev (/src/assets/...) or prior production builds
 * (/assets/...-oldhash.jpg) resolve cleanly to the current build's live bundled asset URL.
 */
export function resolveAssetUrl(
  url: string | undefined | null,
  fallback: string = DEFAULT_IMAGES.heroStudio
): string {
  if (!url) return fallback;
  const trimmed = url.trim();
  if (!trimmed) return fallback;

  for (const [token, liveUrl] of BUNDLED_ASSET_ENTRIES) {
    if (trimmed.includes(token)) {
      return liveUrl;
    }
  }

  // Legacy dev-only source path that cannot exist on a static production build
  if (trimmed.startsWith('/src/assets/') || trimmed.startsWith('src/assets/')) {
    return fallback;
  }

  return trimmed;
}

export const DEFAULT_WEBSITE_SETTINGS: WebsiteSettings = {
  heroHeadline: 'Turning Creative Ideas Into Digital Experiences.',
  heroSubheadline: 'Creative Designer | Website Developer | AI Creative Specialist',
  heroDescription:
    'I create visually stunning designs, modern websites, and creative digital experiences that help brands stand out.',
  heroPrimaryCtaLabel: 'Explore My Work',
  heroSecondaryCtaLabel: "Let's Work Together",
  heroVisualUrl: heroStudioImg,
  aboutHeadline: 'Crafted Visual Identity Meets Interactive Web Engineering.',
  aboutDescription:
    "I'm Zohair — a multidisciplinary creative professional passionate about graphic design, website development, AI-powered creativity, and digital content creation under Kre-Zoher Creative Boost.",
  aboutSecondaryText:
    'Every project blends bold composition, futuristic motion, and conversion-focused architecture — transforming raw ideas into memorable brand systems, 3D visual campaigns, and responsive web platforms.',
  servicesSectionTitle: 'My Services',
  servicesSectionSubtitle:
    'Nine specialized creative & digital disciplines built to elevate ambitious brands across every screen.',
  portfolioSectionTitle: 'My Work',
  portfolioSectionSubtitle:
    'Real client deliverables and curated digital productions added directly from the Zohair Studio CMS.',
  stats: [],
  contactEmail: 'vgta6544@gmail.com',
  contactPhone: '+92 (325) 214-7826',
  contactLocation: 'Worldwide · Remote Creative Studio',
  footerTagline: 'Kre-Zoher Creative Boost — Turning Creative Ideas Into Digital Experiences.',
  footerCopyright: '© 2026 Zohair · Kre-Zoher Creative Boost. All rights reserved.',
  instagramUrl: 'https://instagram.com',
  linkedinUrl: '',
  behanceUrl: 'https://behance.net',
  dribbbleUrl: 'https://dribbble.com',
  updatedBy: 'system',
};

export const LEGACY_CONTACT_PLACEHOLDERS = {
  email: 'hello@creativeboost.studio',
  phone: '+1 (415) 890-4420',
  location: 'San Francisco · Toronto · Remote Worldwide',
} as const;

export function resolveContactSettings(settings: WebsiteSettings): {
  contactEmail: string;
  contactPhone: string;
  contactLocation: string;
  changed: boolean;
} {
  const email =
    !settings.contactEmail || settings.contactEmail === LEGACY_CONTACT_PLACEHOLDERS.email
      ? DEFAULT_WEBSITE_SETTINGS.contactEmail
      : settings.contactEmail;
  const phone =
    !settings.contactPhone || settings.contactPhone === LEGACY_CONTACT_PLACEHOLDERS.phone
      ? DEFAULT_WEBSITE_SETTINGS.contactPhone
      : settings.contactPhone;
  const location =
    settings.contactLocation === LEGACY_CONTACT_PLACEHOLDERS.location || !settings.contactLocation
      ? DEFAULT_WEBSITE_SETTINGS.contactLocation
      : settings.contactLocation;

  const changed =
    email !== settings.contactEmail ||
    phone !== settings.contactPhone ||
    location !== settings.contactLocation;

  return {
    contactEmail: email,
    contactPhone: phone,
    contactLocation: location,
    changed,
  };
}

export const DEFAULT_SERVICES: Omit<ServiceItem, 'createdAt' | 'updatedAt'>[] = [
  {
    id: 'svc_graphic_design',
    name: 'Graphic Design',
    description:
      'High-impact visual compositions, editorial layouts, packaging art, and print-ready digital graphics crafted to command attention.',
    imageUrl: projectBrandImg,
    thumbnailUrl: projectBrandImg,
    startingPrice: 'Custom Quote',
    features: [
      'Campaign key visuals & digital artwork',
      'Print-ready packaging & marketing collateral',
      'Custom typography & color hierarchy',
    ],
    published: true,
    displayOrder: 1,
  },
  {
    id: 'svc_logo_branding',
    name: 'Logo Design & Branding',
    description:
      'Unmistakable geometric marks, cohesive typography pairings, and full brand identity kits built for long-term recognition.',
    imageUrl: projectBrandImg,
    thumbnailUrl: projectBrandImg,
    startingPrice: 'Custom Quote',
    features: [
      'Bespoke primary & responsive sub-mark logos',
      'Color palette, font system & brand book',
      'Vector source files (AI, SVG, EPS, PDF)',
    ],
    published: true,
    displayOrder: 2,
  },
  {
    id: 'svc_social_media_design',
    name: 'Social Media Design',
    description:
      'Scroll-stopping carousel systems, feed templates, and cohesive campaign creatives engineered for higher engagement.',
    imageUrl: projectSocialImg,
    thumbnailUrl: projectSocialImg,
    startingPrice: 'Custom Quote',
    features: [
      'Instagram, X & multi-platform post suites',
      'Story reels & interactive carousel layouts',
      'Editable templates & campaign style kits',
    ],
    published: true,
    displayOrder: 3,
  },
  {
    id: 'svc_youtube_thumbnails',
    name: 'YouTube Thumbnails',
    description:
      'High-CTR thumbnail compositions with dramatic lighting, crisp subject separation, and punchy storytelling hooks.',
    imageUrl: projectSocialImg,
    thumbnailUrl: projectSocialImg,
    startingPrice: 'Custom Quote',
    features: [
      'Click-optimized visual focal composition',
      'Pro color grading & lighting enhancement',
      'Fast turnaround for recurring creators',
    ],
    published: true,
    displayOrder: 4,
  },
  {
    id: 'svc_posters_flyers',
    name: 'Posters & Flyers',
    description:
      'Bold event posters, product launch flyers, and outdoor display layouts balancing brutalist typography with visual balance.',
    imageUrl: projectSocialImg,
    thumbnailUrl: projectSocialImg,
    startingPrice: 'Custom Quote',
    features: [
      'Print-calibrated CMYK & high-DPI RGB formats',
      'Concert, commercial & brand launch flyers',
      'Large-format exhibition & banner layouts',
    ],
    published: true,
    displayOrder: 5,
  },
  {
    id: 'svc_ai_creative_design',
    name: 'AI Creative Design',
    description:
      'Next-generation concept art, surreal commercial visual direction, and bespoke art-directed assets fusing modern tools with human craft.',
    imageUrl: heroStudioImg,
    thumbnailUrl: heroStudioImg,
    startingPrice: 'Custom Quote',
    features: [
      'Custom concept art & lookbook direction',
      'Precision retouching & Photoshop compositing',
      'High-resolution commercial visual workflows',
    ],
    published: true,
    displayOrder: 6,
  },
  {
    id: 'svc_cgi_product_ads',
    name: 'CGI & Product Advertisements',
    description:
      'Photorealistic 3D product renders, futuristic studio lighting setups, and dynamic CGI commercial visuals built in Blender.',
    imageUrl: projectWebDesignImg,
    thumbnailUrl: projectWebDesignImg,
    startingPrice: 'Custom Quote',
    features: [
      '3D product modeling & PBR material shading',
      'Studio lighting, reflections & camera animation',
      'Launch teasers & commercial ad sequences',
    ],
    published: true,
    displayOrder: 7,
  },
  {
    id: 'svc_video_motion_graphics',
    name: 'Video Editing & Motion Graphics',
    description:
      'Sharp rhythmic cuts, kinetic typography, title sequences, and smooth motion graphics that keep audiences watching.',
    imageUrl: heroStudioImg,
    thumbnailUrl: heroStudioImg,
    startingPrice: 'Custom Quote',
    features: [
      'Short-form reels, promos & brand showreels',
      'Kinetic typography & HUD motion overlays',
      'Sound design sync & cinematic color grade',
    ],
    published: true,
    displayOrder: 8,
  },
  {
    id: 'svc_website_design_dev',
    name: 'Website Design & Development',
    description:
      'Interactive 3D web experiences, responsive landing pages, and custom full-stack platforms engineered for speed and visual impact.',
    imageUrl: projectWebDevImg,
    thumbnailUrl: projectWebDevImg,
    startingPrice: 'Custom Quote',
    features: [
      'Custom UI/UX, Three.js 3D & smooth motion',
      'HTML, CSS, JavaScript, React & Firebase CMS',
      'Mobile-first responsiveness & SEO hygiene',
    ],
    published: true,
    displayOrder: 9,
  },
];

// Strictly empty by default: Zohair publishes real projects directly through the Admin Dashboard.
export const DEFAULT_PROJECTS: Omit<ProjectItem, 'createdAt' | 'updatedAt'>[] = [];

// Strictly empty by default: no fake client testimonials.
export const DEFAULT_TESTIMONIALS: Omit<TestimonialItem, 'createdAt' | 'updatedAt'>[] = [];

export const DEFAULT_MEDIA: Omit<MediaItem, 'createdAt'>[] = [
  {
    id: 'media_hero_studio',
    name: 'Studio Backdrop',
    category: 'Hero & Brand',
    url: heroStudioImg,
    storagePath: '',
    mimeType: 'image/jpeg',
    sizeBytes: 245000,
    uploadedBy: 'system',
  },
];

export interface SkillToolItem {
  id: string;
  name: string;
  category: string;
  level: number;
  accent: 'orange' | 'cyan' | 'white';
  summary: string;
  highlights: string[];
}

export const ZOHAIR_SKILLS_TOOLS: SkillToolItem[] = [
  {
    id: 'photoshop',
    name: 'Adobe Photoshop',
    category: 'Visual Compositing & Retouching',
    level: 96,
    accent: 'cyan',
    summary: 'High-contrast photo manipulation, YouTube thumbnails, key visuals, and layered lighting compositing.',
    highlights: ['Key Visuals', 'Color Grading', 'Thumbnails', 'Matte Compositing'],
  },
  {
    id: 'illustrator',
    name: 'Adobe Illustrator',
    category: 'Vector & Brand Identity',
    level: 94,
    accent: 'orange',
    summary: 'Precision geometric logos, custom typography, vector icon suites, and scalable print packaging.',
    highlights: ['Logo Systems', 'Custom Type', 'Vector Grids', 'Brand Guides'],
  },
  {
    id: 'figma',
    name: 'Figma',
    category: 'UI/UX & Design Systems',
    level: 93,
    accent: 'cyan',
    summary: 'Interactive web prototypes, modular component libraries, and responsive multi-screen layouts.',
    highlights: ['Wireframes', 'UI Systems', 'Prototyping', 'Micro-Interactions'],
  },
  {
    id: 'canva',
    name: 'Canva',
    category: 'Rapid Campaign Systems',
    level: 95,
    accent: 'white',
    summary: 'Fast-turnaround social media templates, client-editable brand kits, and campaign collateral.',
    highlights: ['Social Kits', 'Pitch Decks', 'Flyers', 'Brand Templates'],
  },
  {
    id: 'blender',
    name: 'Blender',
    category: '3D Modeling & CGI Ads',
    level: 90,
    accent: 'orange',
    summary: 'Photorealistic product renders, hard-surface 3D modeling, PBR shading, and CGI commercial ads.',
    highlights: ['CGI Renders', 'Product Ads', 'Studio Lighting', '3D Motion'],
  },
  {
    id: 'threejs',
    name: 'Three.js',
    category: 'Interactive WebGL & 3D Web',
    level: 89,
    accent: 'cyan',
    summary: 'Real-time 3D web canvases, interactive shaders, pointer-driven spatial scenes, and smooth WebGL rendering.',
    highlights: ['WebGL Scenes', 'Interactive 3D', 'Custom Lighting', '60fps Canvas'],
  },
  {
    id: 'ai-tools',
    name: 'AI Creative Tools',
    category: 'Next-Gen Ideation & Direction',
    level: 95,
    accent: 'orange',
    summary: 'Advanced generative concept workflows paired with human art direction for standout campaign visuals.',
    highlights: ['Concept Art', 'Art Direction', 'Visual Moodboards', 'Rapid Exploration'],
  },
  {
    id: 'web-core',
    name: 'HTML, CSS & JavaScript',
    category: 'Frontend Web Engineering',
    level: 92,
    accent: 'white',
    summary: 'Clean semantic markup, modern responsive CSS, TypeScript/React interactivity, and real-time Firebase apps.',
    highlights: ['Responsive UI', 'GSAP / Motion', 'React & TypeScript', 'Firebase CMS'],
  },
];
