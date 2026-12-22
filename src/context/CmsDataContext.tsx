import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { collection, doc, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { useAuth } from './AuthContext';
import { ensureInitialSeed } from '../lib/cmsService';
import {
  DEFAULT_IMAGES,
  DEFAULT_SERVICES,
  DEFAULT_WEBSITE_SETTINGS,
  LEGACY_DEFAULT_HEADLINE,
  LEGACY_SEED_PROJECT_IDS,
  LEGACY_SEED_SERVICE_IDS,
  LEGACY_SEED_TESTIMONIAL_IDS,
  resolveAssetUrl,
  resolveContactSettings,
} from '../lib/seedData';
import {
  ActivityLogItem,
  AdminRecord,
  InquiryItem,
  MediaItem,
  ProjectItem,
  ServiceItem,
  TestimonialItem,
  WebsiteSettings,
} from '../types/cms';

interface CmsDataContextValue {
  // Public resolved data (respects previewMode when admin previews draft)
  publicSettings: WebsiteSettings;
  publicServices: ServiceItem[];
  publicProjects: ProjectItem[];
  publicTestimonials: TestimonialItem[];

  // Admin full datasets
  allServices: ServiceItem[];
  allProjects: ProjectItem[];
  allTestimonials: TestimonialItem[];
  inquiries: InquiryItem[];
  mediaItems: MediaItem[];
  activityLogs: ActivityLogItem[];
  admins: AdminRecord[];
  draftSettings: WebsiteSettings;
  liveSettings: WebsiteSettings;
  hasUnpublishedSettingsChanges: boolean;

  loadingPublic: boolean;
  loadingAdmin: boolean;
  previewMode: boolean;
  setPreviewMode: (val: boolean) => void;
  seedReady: boolean;
}

const CmsDataContext = createContext<CmsDataContextValue | null>(null);

export function CmsDataProvider({ children }: { children: React.ReactNode }) {
  const { isAdmin, authReady } = useAuth();

  const [previewMode, setPreviewMode] = useState(false);
  const [seedReady, setSeedReady] = useState(false);

  // Public Firestore state
  const [liveSettingsDoc, setLiveSettingsDoc] = useState<WebsiteSettings | null>(null);
  const [publicServicesDoc, setPublicServicesDoc] = useState<ServiceItem[] | null>(null);
  const [publicProjectsDoc, setPublicProjectsDoc] = useState<ProjectItem[] | null>(null);
  const [publicTestimonialsDoc, setPublicTestimonialsDoc] = useState<TestimonialItem[] | null>(null);
  const [loadingPublic, setLoadingPublic] = useState(true);

  // Admin Firestore state
  const [draftSettingsDoc, setDraftSettingsDoc] = useState<WebsiteSettings | null>(null);
  const [allServices, setAllServices] = useState<ServiceItem[]>([]);
  const [allProjects, setAllProjects] = useState<ProjectItem[]>([]);
  const [allTestimonials, setAllTestimonials] = useState<TestimonialItem[]>([]);
  const [inquiries, setInquiries] = useState<InquiryItem[]>([]);
  const [mediaItems, setMediaItems] = useState<MediaItem[]>([]);
  const [activityLogs, setActivityLogs] = useState<ActivityLogItem[]>([]);
  const [admins, setAdmins] = useState<AdminRecord[]>([]);
  const [loadingAdmin, setLoadingAdmin] = useState(false);

  // Public real-time listeners (wait for authReady so Firebase SDK initializes cleanly)
  useEffect(() => {
    if (!authReady) return;

    let settledCount = 0;
    const markSettled = () => {
      settledCount += 1;
      if (settledCount >= 4) setLoadingPublic(false);
    };

    const unsubSettings = onSnapshot(
      doc(db, 'websiteSettings', 'live'),
      (snap) => {
        if (snap.exists()) {
          setLiveSettingsDoc(snap.data() as WebsiteSettings);
        } else {
          setLiveSettingsDoc(null);
        }
        markSettled();
      },
      (err) => {
        console.warn('Public settings listener notice:', err.message);
        markSettled();
      }
    );

    const unsubServices = onSnapshot(
      query(collection(db, 'services'), where('published', '==', true)),
      (snap) => {
        const items = snap.docs
          .map((d) => d.data() as ServiceItem)
          .sort((a, b) => a.displayOrder - b.displayOrder);
        setPublicServicesDoc(items);
        markSettled();
      },
      (err) => {
        console.warn('Public services listener notice:', err.message);
        markSettled();
      }
    );

    const unsubProjects = onSnapshot(
      query(collection(db, 'projects'), where('status', '==', 'published')),
      (snap) => {
        const items = snap.docs
          .map((d) => d.data() as ProjectItem)
          .sort((a, b) => a.displayOrder - b.displayOrder);
        setPublicProjectsDoc(items);
        markSettled();
      },
      (err) => {
        console.warn('Public projects listener notice:', err.message);
        markSettled();
      }
    );

    const unsubTestimonials = onSnapshot(
      query(collection(db, 'testimonials'), where('published', '==', true)),
      (snap) => {
        const items = snap.docs
          .map((d) => d.data() as TestimonialItem)
          .sort((a, b) => a.displayOrder - b.displayOrder);
        setPublicTestimonialsDoc(items);
        markSettled();
      },
      (err) => {
        console.warn('Public testimonials listener notice:', err.message);
        markSettled();
      }
    );

    return () => {
      unsubSettings();
      unsubServices();
      unsubProjects();
      unsubTestimonials();
    };
  }, [authReady]);

  // Admin real-time listeners (only when verified admin is authenticated)
  useEffect(() => {
    if (!authReady || !isAdmin) {
      setLoadingAdmin(false);
      setPreviewMode(false);
      return;
    }

    setLoadingAdmin(true);
    let active = true;

    // Seed initial Firebase documents if collections are empty on first admin login
    void ensureInitialSeed()
      .then(() => {
        if (active) setSeedReady(true);
      })
      .catch((err) => console.error('Seed check error:', err));

    const unsubDraft = onSnapshot(
      doc(db, 'websiteSettings', 'draft'),
      (snap) => {
        if (snap.exists()) {
          setDraftSettingsDoc(snap.data() as WebsiteSettings);
        }
        setLoadingAdmin(false);
      },
      (err) => handleFirestoreError(err, OperationType.GET, 'websiteSettings/draft')
    );

    const unsubAllServices = onSnapshot(
      collection(db, 'services'),
      (snap) => {
        const items = snap.docs
          .map((d) => d.data() as ServiceItem)
          .sort((a, b) => a.displayOrder - b.displayOrder);
        setAllServices(items);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'services')
    );

    const unsubAllProjects = onSnapshot(
      collection(db, 'projects'),
      (snap) => {
        const items = snap.docs
          .map((d) => d.data() as ProjectItem)
          .sort((a, b) => a.displayOrder - b.displayOrder);
        setAllProjects(items);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'projects')
    );

    const unsubAllTestimonials = onSnapshot(
      collection(db, 'testimonials'),
      (snap) => {
        const items = snap.docs
          .map((d) => d.data() as TestimonialItem)
          .sort((a, b) => a.displayOrder - b.displayOrder);
        setAllTestimonials(items);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'testimonials')
    );

    const unsubInquiries = onSnapshot(
      query(collection(db, 'inquiries'), orderBy('createdAt', 'desc')),
      (snap) => {
        setInquiries(snap.docs.map((d) => d.data() as InquiryItem));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'inquiries')
    );

    const unsubMedia = onSnapshot(
      query(collection(db, 'media'), orderBy('createdAt', 'desc')),
      (snap) => {
        setMediaItems(snap.docs.map((d) => d.data() as MediaItem));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'media')
    );

    const unsubLogs = onSnapshot(
      query(collection(db, 'activityLogs'), orderBy('createdAt', 'desc')),
      (snap) => {
        setActivityLogs(snap.docs.map((d) => d.data() as ActivityLogItem).slice(0, 30));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'activityLogs')
    );

    const unsubAdmins = onSnapshot(
      collection(db, 'admins'),
      (snap) => {
        setAdmins(snap.docs.map((d) => d.data() as AdminRecord));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'admins')
    );

    return () => {
      active = false;
      unsubDraft();
      unsubAllServices();
      unsubAllProjects();
      unsubAllTestimonials();
      unsubInquiries();
      unsubMedia();
      unsubLogs();
      unsubAdmins();
    };
  }, [authReady, isAdmin]);

  const liveSettings = useMemo<WebsiteSettings>(() => {
    const raw = liveSettingsDoc ?? DEFAULT_WEBSITE_SETTINGS;
    const base =
      raw.heroHeadline === LEGACY_DEFAULT_HEADLINE ? DEFAULT_WEBSITE_SETTINGS : raw;
    const contact = resolveContactSettings(base);
    return {
      ...base,
      linkedinUrl: '',
      contactEmail: contact.contactEmail,
      contactPhone: contact.contactPhone,
      contactLocation: contact.contactLocation,
      heroVisualUrl: resolveAssetUrl(base.heroVisualUrl, DEFAULT_IMAGES.heroStudio),
    };
  }, [liveSettingsDoc]);

  const draftSettings = useMemo<WebsiteSettings>(() => {
    const raw = draftSettingsDoc ?? liveSettings;
    const base =
      raw.heroHeadline === LEGACY_DEFAULT_HEADLINE ? DEFAULT_WEBSITE_SETTINGS : raw;
    const contact = resolveContactSettings(base);
    return {
      ...base,
      linkedinUrl: '',
      contactEmail: contact.contactEmail,
      contactPhone: contact.contactPhone,
      contactLocation: contact.contactLocation,
      heroVisualUrl: resolveAssetUrl(base.heroVisualUrl, DEFAULT_IMAGES.heroStudio),
    };
  }, [draftSettingsDoc, liveSettings]);

  const normalizedAllServices = useMemo(
    () =>
      allServices.map((s, idx) => {
        const fallback = idx % 2 === 0 ? DEFAULT_IMAGES.webDev : DEFAULT_IMAGES.webDesign;
        return {
          ...s,
          imageUrl: resolveAssetUrl(s.imageUrl, fallback),
          thumbnailUrl: resolveAssetUrl(s.thumbnailUrl || s.imageUrl, fallback),
        };
      }),
    [allServices]
  );

  const normalizedAllProjects = useMemo(
    () =>
      allProjects
        .filter((p) => !LEGACY_SEED_PROJECT_IDS.has(p.id))
        .map((p, idx) => {
          const fallback = idx % 2 === 0 ? DEFAULT_IMAGES.webDev : DEFAULT_IMAGES.brandIdentity;
          const thumb = resolveAssetUrl(p.thumbnailUrl, fallback);
          return {
            ...p,
            thumbnailUrl: thumb,
            images: (p.images && p.images.length > 0 ? p.images : [thumb]).map((img) =>
              resolveAssetUrl(img, thumb)
            ),
          };
        }),
    [allProjects]
  );

  const normalizedMediaItems = useMemo(
    () =>
      mediaItems.map((m) => ({
        ...m,
        url: resolveAssetUrl(m.url, DEFAULT_IMAGES.heroStudio),
      })),
    [mediaItems]
  );

  const publicSettings = useMemo(() => {
    if (previewMode && isAdmin) return draftSettings;
    return liveSettings;
  }, [previewMode, isAdmin, draftSettings, liveSettings]);

  const publicServices = useMemo(() => {
    if (previewMode && isAdmin && normalizedAllServices.length > 0) {
      const onlyLegacy = normalizedAllServices.every((s) => LEGACY_SEED_SERVICE_IDS.has(s.id));
      return onlyLegacy ? DEFAULT_SERVICES : normalizedAllServices;
    }
    if (publicServicesDoc !== null && publicServicesDoc.length > 0) {
      const onlyLegacy = publicServicesDoc.every((s) => LEGACY_SEED_SERVICE_IDS.has(s.id));
      if (onlyLegacy) {
        return DEFAULT_SERVICES.filter((s) => s.published);
      }
      return publicServicesDoc.map((s, idx) => {
        const fallback = idx % 2 === 0 ? DEFAULT_IMAGES.webDev : DEFAULT_IMAGES.webDesign;
        return {
          ...s,
          imageUrl: resolveAssetUrl(s.imageUrl, fallback),
          thumbnailUrl: resolveAssetUrl(s.thumbnailUrl || s.imageUrl, fallback),
        };
      });
    }
    return DEFAULT_SERVICES.filter((s) => s.published);
  }, [previewMode, isAdmin, normalizedAllServices, publicServicesDoc]);

  const publicProjects = useMemo(() => {
    if (previewMode && isAdmin) return normalizedAllProjects;
    if (publicProjectsDoc !== null) {
      return publicProjectsDoc
        .filter((p) => !LEGACY_SEED_PROJECT_IDS.has(p.id))
        .map((p, idx) => {
          const fallback = idx % 2 === 0 ? DEFAULT_IMAGES.webDev : DEFAULT_IMAGES.brandIdentity;
          const thumb = resolveAssetUrl(p.thumbnailUrl, fallback);
          return {
            ...p,
            thumbnailUrl: thumb,
            images: (p.images && p.images.length > 0 ? p.images : [thumb]).map((img) =>
              resolveAssetUrl(img, thumb)
            ),
          };
        });
    }
    return [];
  }, [previewMode, isAdmin, normalizedAllProjects, publicProjectsDoc]);

  const publicTestimonials = useMemo(() => {
    if (previewMode && isAdmin) {
      return allTestimonials.filter((t) => !LEGACY_SEED_TESTIMONIAL_IDS.has(t.id));
    }
    if (publicTestimonialsDoc !== null) {
      return publicTestimonialsDoc.filter((t) => !LEGACY_SEED_TESTIMONIAL_IDS.has(t.id));
    }
    return [];
  }, [previewMode, isAdmin, allTestimonials, publicTestimonialsDoc]);

  const hasUnpublishedSettingsChanges = useMemo(() => {
    if (!draftSettingsDoc || !liveSettingsDoc) return false;
    const keys: (keyof WebsiteSettings)[] = [
      'heroHeadline',
      'heroSubheadline',
      'heroDescription',
      'heroPrimaryCtaLabel',
      'heroSecondaryCtaLabel',
      'heroVisualUrl',
      'aboutHeadline',
      'aboutDescription',
      'aboutSecondaryText',
      'servicesSectionTitle',
      'servicesSectionSubtitle',
      'portfolioSectionTitle',
      'portfolioSectionSubtitle',
      'contactEmail',
      'contactPhone',
      'contactLocation',
      'footerTagline',
      'footerCopyright',
      'instagramUrl',
      'linkedinUrl',
      'behanceUrl',
      'dribbbleUrl',
    ];
    const scalarDiff = keys.some((k) => draftSettingsDoc[k] !== liveSettingsDoc[k]);
    const statsDiff =
      JSON.stringify(draftSettingsDoc.stats || []) !==
      JSON.stringify(liveSettingsDoc.stats || []);
    return scalarDiff || statsDiff;
  }, [draftSettingsDoc, liveSettingsDoc]);

  return (
    <CmsDataContext.Provider
      value={{
        publicSettings,
        publicServices,
        publicProjects,
        publicTestimonials,
        allServices: normalizedAllServices,
        allProjects: normalizedAllProjects,
        allTestimonials,
        inquiries,
        mediaItems: normalizedMediaItems,
        activityLogs,
        admins,
        draftSettings,
        liveSettings,
        hasUnpublishedSettingsChanges,
        loadingPublic,
        loadingAdmin,
        previewMode,
        setPreviewMode,
        seedReady,
      }}
    >
      {children}
    </CmsDataContext.Provider>
  );
}

export function useCmsData() {
  const ctx = useContext(CmsDataContext);
  if (!ctx) {
    throw new Error('useCmsData must be used inside CmsDataProvider');
  }
  return ctx;
}
