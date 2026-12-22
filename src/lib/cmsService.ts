import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import {
  ActivityEntityType,
  AdminRecord,
  InquiryItem,
  InquiryStatus,
  MediaCategory,
  MediaItem,
  ProjectItem,
  ServiceItem,
  TestimonialItem,
  WebsiteSettings,
} from '../types/cms';
import {
  clampArray,
  clampStr,
  generateSafeId,
  isValidEmail,
  isValidSafeId,
} from './validation';
import {
  DEFAULT_MEDIA,
  DEFAULT_PROJECTS,
  DEFAULT_SERVICES,
  DEFAULT_TESTIMONIALS,
  DEFAULT_WEBSITE_SETTINGS,
  resolveContactSettings,
} from './seedData';

export async function logActivity(
  action: string,
  entityType: ActivityEntityType,
  entityTitle: string
): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const id = generateSafeId('log');
  const path = `activityLogs/${id}`;
  try {
    await setDoc(doc(db, 'activityLogs', id), {
      id,
      action: clampStr(action, 80),
      entityType,
      entityTitle: clampStr(entityTitle, 200),
      actorUid: user.uid,
      actorEmail: clampStr(user.email || 'admin', 254),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function ensureInitialSeed(): Promise<boolean> {
  const user = auth.currentUser;
  if (!user) return false;
  try {
    const [svcSnap, settingsSnap] = await Promise.all([
      getDocs(query(collection(db, 'services'), limit(1))),
      getDocs(query(collection(db, 'websiteSettings'), limit(1))),
    ]);

    if (!svcSnap.empty && !settingsSnap.empty) {
      // Sync untouched starter contact placeholders if present in existing live/draft docs
      const [liveSnap, draftSnap] = await Promise.all([
        getDoc(doc(db, 'websiteSettings', 'live')),
        getDoc(doc(db, 'websiteSettings', 'draft')),
      ]);
      const syncBatch = writeBatch(db);
      let needsSync = false;

      if (liveSnap.exists()) {
        const liveData = liveSnap.data() as WebsiteSettings;
        const resolved = resolveContactSettings(liveData);
        if (resolved.changed) {
          syncBatch.set(
            doc(db, 'websiteSettings', 'live'),
            sanitizeSettings({
              ...liveData,
              contactEmail: resolved.contactEmail,
              contactPhone: resolved.contactPhone,
              contactLocation: resolved.contactLocation,
            })
          );
          needsSync = true;
        }
      }

      if (draftSnap.exists()) {
        const draftData = draftSnap.data() as WebsiteSettings;
        const resolved = resolveContactSettings(draftData);
        if (resolved.changed) {
          syncBatch.set(
            doc(db, 'websiteSettings', 'draft'),
            sanitizeSettings({
              ...draftData,
              contactEmail: resolved.contactEmail,
              contactPhone: resolved.contactPhone,
              contactLocation: resolved.contactLocation,
            })
          );
          needsSync = true;
        }
      }

      if (needsSync) {
        await syncBatch.commit();
      }
      return false;
    }

    const batch = writeBatch(db);
    const now = serverTimestamp();
    let hasSeedWrites = false;

    if (svcSnap.empty) {
      for (const svc of DEFAULT_SERVICES) {
        batch.set(doc(db, 'services', svc.id), {
          ...svc,
          createdAt: now,
          updatedAt: now,
        });
        hasSeedWrites = true;
      }
    }

    if (DEFAULT_PROJECTS.length > 0) {
      const projSnap = await getDocs(query(collection(db, 'projects'), limit(1)));
      if (projSnap.empty) {
        for (const proj of DEFAULT_PROJECTS) {
          batch.set(doc(db, 'projects', proj.id), {
            ...proj,
            createdAt: now,
            updatedAt: now,
          });
          hasSeedWrites = true;
        }
      }
    }

    if (settingsSnap.empty) {
      const baseSettings = {
        ...DEFAULT_WEBSITE_SETTINGS,
        updatedBy: clampStr(user.email || 'admin', 254),
        updatedAt: now,
      };
      batch.set(doc(db, 'websiteSettings', 'live'), baseSettings);
      batch.set(doc(db, 'websiteSettings', 'draft'), baseSettings);
      hasSeedWrites = true;

      for (const t of DEFAULT_TESTIMONIALS) {
        batch.set(doc(db, 'testimonials', t.id), {
          ...t,
          createdAt: now,
          updatedAt: now,
        });
      }

      for (const m of DEFAULT_MEDIA) {
        batch.set(doc(db, 'media', m.id), {
          ...m,
          createdAt: now,
        });
      }
    }

    if (hasSeedWrites) {
      await batch.commit();
      await logActivity('Initialized Starter CMS Content', 'Settings', 'Creative Boost Baseline');
    }
    return hasSeedWrites;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'seed');
  }
}

// --- Services CRUD ---
export async function saveService(
  input: Omit<ServiceItem, 'createdAt' | 'updatedAt'>,
  isNew: boolean
): Promise<void> {
  const id = isNew ? generateSafeId('svc') : input.id;
  if (!isValidSafeId(id)) throw new Error('Invalid service ID');
  const path = `services/${id}`;
  const payload = {
    id,
    name: clampStr(input.name, 120),
    description: clampStr(input.description, 2000),
    imageUrl: clampStr(input.imageUrl, 2048),
    thumbnailUrl: clampStr(input.thumbnailUrl || input.imageUrl, 2048),
    startingPrice: clampStr(input.startingPrice, 80),
    features: clampArray(input.features, 15, 160),
    published: Boolean(input.published),
    displayOrder: Math.max(0, Math.min(10000, Number(input.displayOrder) || 0)),
    updatedAt: serverTimestamp(),
  };

  try {
    if (isNew) {
      await setDoc(doc(db, 'services', id), {
        ...payload,
        createdAt: serverTimestamp(),
      });
      await logActivity('Created Service', 'Service', payload.name);
    } else {
      await updateDoc(doc(db, 'services', id), payload);
      await logActivity('Updated Service', 'Service', payload.name);
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function toggleServicePublished(service: ServiceItem): Promise<void> {
  const path = `services/${service.id}`;
  try {
    await updateDoc(doc(db, 'services', service.id), {
      published: !service.published,
      updatedAt: serverTimestamp(),
    });
    await logActivity(
      !service.published ? 'Published Service' : 'Unpublished Service',
      'Service',
      service.name
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateServiceOrder(serviceId: string, newOrder: number): Promise<void> {
  const path = `services/${serviceId}`;
  try {
    await updateDoc(doc(db, 'services', serviceId), {
      displayOrder: Math.max(0, Math.min(10000, newOrder)),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteService(service: ServiceItem): Promise<void> {
  const path = `services/${service.id}`;
  try {
    await deleteDoc(doc(db, 'services', service.id));
    await logActivity('Deleted Service', 'Service', service.name);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// --- Projects CRUD ---
export async function saveProject(
  input: Omit<ProjectItem, 'createdAt' | 'updatedAt'>,
  isNew: boolean
): Promise<void> {
  const id = isNew ? generateSafeId('proj') : input.id;
  if (!isValidSafeId(id)) throw new Error('Invalid project ID');
  const path = `projects/${id}`;
  const payload = {
    id,
    title: clampStr(input.title, 160),
    description: clampStr(input.description, 5000),
    category: input.category,
    technologies: clampArray(input.technologies, 20, 80),
    projectUrl: clampStr(input.projectUrl || '', 2048),
    projectFileUrl: clampStr(input.projectFileUrl || '', 2048),
    projectFileName: clampStr(input.projectFileName || '', 255),
    projectFileSize: Math.max(0, Math.min(52428800, Number(input.projectFileSize) || 0)),
    projectFileMimeType: clampStr(input.projectFileMimeType || '', 120),
    clientName: clampStr(input.clientName, 160),
    completionDate: clampStr(input.completionDate, 40),
    thumbnailUrl: clampStr(input.thumbnailUrl || '', 2048),
    images: clampArray(input.images, 15, 2048),
    status: input.status,
    featured: Boolean(input.featured),
    displayOrder: Math.max(0, Math.min(10000, Number(input.displayOrder) || 0)),
    updatedAt: serverTimestamp(),
  };

  try {
    if (isNew) {
      await setDoc(doc(db, 'projects', id), {
        ...payload,
        createdAt: serverTimestamp(),
      });
      await logActivity(
        payload.status === 'published' ? 'Published New Project' : 'Saved Project Draft',
        'Project',
        payload.title
      );
    } else {
      await updateDoc(doc(db, 'projects', id), payload);
      await logActivity('Updated Project', 'Project', payload.title);
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function toggleProjectStatus(project: ProjectItem): Promise<void> {
  const nextStatus = project.status === 'published' ? 'draft' : 'published';
  const path = `projects/${project.id}`;
  try {
    await updateDoc(doc(db, 'projects', project.id), {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
    await logActivity(
      nextStatus === 'published' ? 'Published Project' : 'Unpublished Project to Draft',
      'Project',
      project.title
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function toggleProjectFeatured(project: ProjectItem): Promise<void> {
  const path = `projects/${project.id}`;
  try {
    await updateDoc(doc(db, 'projects', project.id), {
      featured: !project.featured,
      updatedAt: serverTimestamp(),
    });
    await logActivity(
      !project.featured ? 'Featured Project on Homepage' : 'Unfeatured Project',
      'Project',
      project.title
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteProject(project: ProjectItem): Promise<void> {
  const path = `projects/${project.id}`;
  try {
    await deleteDoc(doc(db, 'projects', project.id));
    await logActivity('Deleted Project', 'Project', project.title);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// --- Inquiries CRUD ---
export async function submitPublicInquiry(input: {
  clientName: string;
  clientEmail: string;
  company: string;
  selectedService: string;
  budget: string;
  description: string;
}): Promise<string> {
  if (!isValidEmail(input.clientEmail)) {
    throw new Error('Please enter a valid email address.');
  }
  const clientName = clampStr(input.clientName, 120);
  const description = clampStr(input.description, 4000);
  if (clientName.length < 2) throw new Error('Please provide your name.');
  if (description.length < 10) {
    throw new Error('Please describe your project in at least 10 characters.');
  }

  const id = generateSafeId('inq');
  const path = `inquiries/${id}`;
  try {
    await setDoc(doc(db, 'inquiries', id), {
      id,
      clientName,
      clientEmail: clampStr(input.clientEmail, 254),
      company: clampStr(input.company, 160),
      selectedService: clampStr(input.selectedService || 'Website Development', 120),
      budget: clampStr(input.budget, 80),
      description,
      status: 'New',
      adminNotes: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateInquiry(
  inquiry: InquiryItem,
  updates: { status?: InquiryStatus; adminNotes?: string }
): Promise<void> {
  const path = `inquiries/${inquiry.id}`;
  try {
    await updateDoc(doc(db, 'inquiries', inquiry.id), {
      status: updates.status ?? inquiry.status,
      adminNotes: clampStr(updates.adminNotes ?? inquiry.adminNotes, 3000),
      updatedAt: serverTimestamp(),
    });
    await logActivity(
      `Updated Inquiry (${updates.status ?? inquiry.status})`,
      'Inquiry',
      inquiry.clientName
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function respondToInquiry(
  inquiry: InquiryItem,
  input: {
    responseText: string;
    nextStatus: InquiryStatus;
    channel: 'Email' | 'WhatsApp' | 'Studio Log';
  }
): Promise<void> {
  const path = `inquiries/${inquiry.id}`;
  const trimmedResponse = clampStr(input.responseText, 2000);
  if (!trimmedResponse) {
    throw new Error('Response message cannot be empty.');
  }
  const stampedNote = `[${new Date().toLocaleDateString()} · ${input.channel} Reply] ${trimmedResponse}`;
  const mergedNotes = clampStr(
    [inquiry.adminNotes?.trim(), stampedNote].filter(Boolean).join('\n\n'),
    3000
  );
  const nextReplyCount = Math.min(10000, Math.max(1, (inquiry.replyCount || 0) + 1));

  try {
    await updateDoc(doc(db, 'inquiries', inquiry.id), {
      status: input.nextStatus,
      adminNotes: mergedNotes,
      lastResponse: trimmedResponse,
      lastRepliedAt: serverTimestamp(),
      replyCount: nextReplyCount,
      updatedAt: serverTimestamp(),
    });
    await logActivity(
      `Replied to Inquiry via ${input.channel} (${input.nextStatus})`,
      'Inquiry',
      inquiry.clientName
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteInquiry(inquiry: InquiryItem): Promise<void> {
  const path = `inquiries/${inquiry.id}`;
  try {
    await deleteDoc(doc(db, 'inquiries', inquiry.id));
    await logActivity('Deleted Inquiry', 'Inquiry', inquiry.clientName);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// --- Website Settings (Draft & Live Publish) ---
function sanitizeSettings(settings: WebsiteSettings) {
  const actor = clampStr(auth.currentUser?.email || settings.updatedBy || 'admin', 254);
  return {
    heroHeadline: clampStr(settings.heroHeadline, 180) || 'Creative Boost Studio',
    heroSubheadline: clampStr(settings.heroSubheadline, 180),
    heroDescription: clampStr(settings.heroDescription, 800) || 'Digital agency.',
    heroPrimaryCtaLabel: clampStr(settings.heroPrimaryCtaLabel, 60) || 'Explore Work',
    heroSecondaryCtaLabel: clampStr(settings.heroSecondaryCtaLabel, 60) || 'Start a Project',
    heroVisualUrl: clampStr(settings.heroVisualUrl, 2048),
    aboutHeadline: clampStr(settings.aboutHeadline, 200) || 'About Creative Boost',
    aboutDescription: clampStr(settings.aboutDescription, 2000) || 'Creative agency.',
    aboutSecondaryText: clampStr(settings.aboutSecondaryText, 1200),
    servicesSectionTitle: clampStr(settings.servicesSectionTitle, 140),
    servicesSectionSubtitle: clampStr(settings.servicesSectionSubtitle, 400),
    portfolioSectionTitle: clampStr(settings.portfolioSectionTitle, 140),
    portfolioSectionSubtitle: clampStr(settings.portfolioSectionSubtitle, 400),
    stats: (settings.stats || []).slice(0, 6).map((s) => ({
      label: clampStr(s.label, 80),
      value: clampStr(s.value, 40),
      context: clampStr(s.context, 140),
    })),
    contactEmail: clampStr(settings.contactEmail, 254),
    contactPhone: clampStr(settings.contactPhone, 60),
    contactLocation: clampStr(settings.contactLocation, 160),
    footerTagline: clampStr(settings.footerTagline, 240),
    footerCopyright: clampStr(settings.footerCopyright, 160),
    instagramUrl: clampStr(settings.instagramUrl, 512),
    linkedinUrl: clampStr(settings.linkedinUrl, 512),
    behanceUrl: clampStr(settings.behanceUrl, 512),
    dribbbleUrl: clampStr(settings.dribbbleUrl, 512),
    updatedAt: serverTimestamp(),
    updatedBy: actor,
  };
}

export async function saveSettingsDraft(settings: WebsiteSettings): Promise<void> {
  const path = 'websiteSettings/draft';
  try {
    await setDoc(doc(db, 'websiteSettings', 'draft'), sanitizeSettings(settings));
    await logActivity('Saved Homepage Draft', 'Settings', 'Website Draft');
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function publishWebsiteSettings(settings: WebsiteSettings): Promise<void> {
  const sanitized = sanitizeSettings(settings);
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'websiteSettings', 'draft'), sanitized);
    batch.set(doc(db, 'websiteSettings', 'live'), sanitized);
    await batch.commit();
    await logActivity('Published Homepage Changes', 'Settings', 'Live Website');
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'websiteSettings/live');
  }
}

// --- Testimonials CRUD ---
export async function saveTestimonial(
  input: Omit<TestimonialItem, 'createdAt' | 'updatedAt'>,
  isNew: boolean
): Promise<void> {
  const id = isNew ? generateSafeId('test') : input.id;
  if (!isValidSafeId(id)) throw new Error('Invalid testimonial ID');
  const path = `testimonials/${id}`;
  const payload = {
    id,
    clientName: clampStr(input.clientName, 120),
    role: clampStr(input.role, 120),
    company: clampStr(input.company, 120),
    quote: clampStr(input.quote, 1200),
    outcomeMetric: clampStr(input.outcomeMetric, 120),
    published: Boolean(input.published),
    displayOrder: Math.max(0, Math.min(10000, Number(input.displayOrder) || 0)),
    updatedAt: serverTimestamp(),
  };
  try {
    if (isNew) {
      await setDoc(doc(db, 'testimonials', id), {
        ...payload,
        createdAt: serverTimestamp(),
      });
      await logActivity('Added Testimonial', 'Testimonial', payload.clientName);
    } else {
      await updateDoc(doc(db, 'testimonials', id), payload);
      await logActivity('Updated Testimonial', 'Testimonial', payload.clientName);
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteTestimonial(item: TestimonialItem): Promise<void> {
  const path = `testimonials/${item.id}`;
  try {
    await deleteDoc(doc(db, 'testimonials', item.id));
    await logActivity('Deleted Testimonial', 'Testimonial', item.clientName);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// --- Media Library CRUD ---
export async function saveMediaRecord(input: {
  name: string;
  category: MediaCategory;
  url: string;
  storagePath: string;
  mimeType: string;
  sizeBytes: number;
}): Promise<MediaItem> {
  const id = generateSafeId('med');
  const path = `media/${id}`;
  const uploadedBy = clampStr(auth.currentUser?.email || 'admin', 254);
  const record = {
    id,
    name: clampStr(input.name, 160),
    category: input.category,
    url: clampStr(input.url, 2048),
    storagePath: clampStr(input.storagePath, 512),
    mimeType: clampStr(input.mimeType, 100),
    sizeBytes: Math.max(0, Math.min(52428800, Number(input.sizeBytes) || 0)),
    uploadedBy,
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'media', id), record);
    await logActivity('Uploaded Media Asset', 'Media', record.name);
    return { ...record, createdAt: undefined };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteMediaRecord(item: MediaItem): Promise<void> {
  const path = `media/${item.id}`;
  try {
    await deleteDoc(doc(db, 'media', item.id));
    await logActivity('Deleted Media Asset', 'Media', item.name);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// --- Admin Team CRUD ---
export async function addAuthorizedAdmin(input: {
  uid: string;
  email: string;
  name: string;
  role: 'admin' | 'super_admin';
}): Promise<void> {
  const uid = clampStr(input.uid, 128);
  if (!isValidSafeId(uid)) {
    throw new Error('Firebase Auth UID must only contain letters, numbers, underscores, or hyphens.');
  }
  const path = `admins/${uid}`;
  try {
    await setDoc(doc(db, 'admins', uid), {
      uid,
      email: clampStr(input.email, 254),
      name: clampStr(input.name, 100),
      role: input.role,
      createdAt: serverTimestamp(),
    });
    await logActivity('Authorized Admin Account', 'Auth', input.email);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function removeAuthorizedAdmin(admin: AdminRecord): Promise<void> {
  const path = `admins/${admin.uid}`;
  try {
    await deleteDoc(doc(db, 'admins', admin.uid));
    await logActivity('Revoked Admin Access', 'Auth', admin.email);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
