import { Timestamp } from 'firebase/firestore';

export const PROJECT_CATEGORIES = [
  'Graphic Design',
  'Logo Design & Branding',
  'Social Media Design',
  'YouTube Thumbnails',
  'Posters & Flyers',
  'AI Creative Design',
  'CGI & Product Advertisements',
  'Video Editing & Motion Graphics',
  'Website Design & Development',
] as const;

export const LEGACY_PROJECT_CATEGORIES = [
  'Website Development',
  'Website Designing',
  'Graphic Designing',
  'Logo & Branding',
  'Advertising Creatives',
] as const;

export type ProjectCategory =
  | (typeof PROJECT_CATEGORIES)[number]
  | (typeof LEGACY_PROJECT_CATEGORIES)[number];

export type ProjectStatus = 'draft' | 'published';

export const INQUIRY_STATUSES = [
  'New',
  'Pending',
  'In Progress',
  'Completed',
  'Rejected',
] as const;

export type InquiryStatus = (typeof INQUIRY_STATUSES)[number];

export const MEDIA_CATEGORIES = [
  'Projects',
  'Services',
  'Hero & Brand',
  'Thumbnails',
  'Other',
] as const;

export type MediaCategory = (typeof MEDIA_CATEGORIES)[number];

export interface ServiceItem {
  id: string;
  name: string;
  description: string;
  imageUrl: string;
  thumbnailUrl: string;
  startingPrice: string;
  features: string[];
  published: boolean;
  displayOrder: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ProjectItem {
  id: string;
  title: string;
  description: string;
  category: ProjectCategory;
  technologies: string[];
  projectUrl: string;
  projectFileUrl?: string;
  projectFileName?: string;
  projectFileSize?: number;
  projectFileMimeType?: string;
  clientName: string;
  completionDate: string;
  thumbnailUrl: string;
  images: string[];
  status: ProjectStatus;
  featured: boolean;
  displayOrder: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface InquiryItem {
  id: string;
  clientName: string;
  clientEmail: string;
  company: string;
  selectedService: string;
  budget: string;
  description: string;
  status: InquiryStatus;
  adminNotes: string;
  lastResponse?: string;
  lastRepliedAt?: Timestamp;
  replyCount?: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface TestimonialItem {
  id: string;
  clientName: string;
  role: string;
  company: string;
  quote: string;
  outcomeMetric: string;
  published: boolean;
  displayOrder: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface StatItem {
  label: string;
  value: string;
  context: string;
}

export interface WebsiteSettings {
  heroHeadline: string;
  heroSubheadline: string;
  heroDescription: string;
  heroPrimaryCtaLabel: string;
  heroSecondaryCtaLabel: string;
  heroVisualUrl: string;
  aboutHeadline: string;
  aboutDescription: string;
  aboutSecondaryText: string;
  servicesSectionTitle: string;
  servicesSectionSubtitle: string;
  portfolioSectionTitle: string;
  portfolioSectionSubtitle: string;
  stats: StatItem[];
  contactEmail: string;
  contactPhone: string;
  contactLocation: string;
  footerTagline: string;
  footerCopyright: string;
  instagramUrl: string;
  linkedinUrl: string;
  behanceUrl: string;
  dribbbleUrl: string;
  updatedAt?: Timestamp;
  updatedBy: string;
}

export interface MediaItem {
  id: string;
  name: string;
  category: MediaCategory;
  url: string;
  storagePath: string;
  mimeType: string;
  sizeBytes: number;
  uploadedBy: string;
  createdAt?: Timestamp;
}

export type ActivityEntityType =
  | 'Project'
  | 'Service'
  | 'Inquiry'
  | 'Settings'
  | 'Testimonial'
  | 'Media'
  | 'Auth';

export interface ActivityLogItem {
  id: string;
  action: string;
  entityType: ActivityEntityType;
  entityTitle: string;
  actorUid: string;
  actorEmail: string;
  createdAt?: Timestamp;
}

export interface AdminRecord {
  uid: string;
  email: string;
  name: string;
  role: 'super_admin' | 'admin';
  createdAt?: Timestamp;
}
