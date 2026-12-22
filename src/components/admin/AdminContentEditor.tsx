import { useEffect, useState } from 'react';
import { Check, Eye, ImagePlus, Link2, Plus, Save, Trash2, Upload, X } from 'lucide-react';
import { useCmsData } from '../../context/CmsDataContext';
import {
  deleteTestimonial,
  publishWebsiteSettings,
  saveMediaRecord,
  saveSettingsDraft,
  saveTestimonial,
} from '../../lib/cmsService';
import { formatUploadErrorMessage, uploadMediaFile } from '../../lib/storageUpload';
import { TestimonialItem, WebsiteSettings } from '../../types/cms';
import { SafeImage } from '../common/SafeImage';
import { MediaPickerModal } from './MediaPickerModal';

type EditorSectionTab = 'hero' | 'about' | 'sections' | 'contact' | 'testimonials';

interface AdminContentEditorProps {
  onPreviewWebsite: () => void;
}

export function AdminContentEditor({ onPreviewWebsite }: AdminContentEditorProps) {
  const { draftSettings, allTestimonials, hasUnpublishedSettingsChanges } = useCmsData();

  const [tab, setTab] = useState<EditorSectionTab>('hero');
  const [form, setForm] = useState<WebsiteSettings>(draftSettings);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [heroPickerOpen, setHeroPickerOpen] = useState(false);
  const [uploadingHeroImg, setUploadingHeroImg] = useState(false);
  const [heroImgProgress, setHeroImgProgress] = useState(0);
  const [heroImgError, setHeroImgError] = useState<string | null>(null);
  const [heroImgDragOver, setHeroImgDragOver] = useState(false);
  const [heroUrlInput, setHeroUrlInput] = useState(draftSettings.heroVisualUrl || '');

  // Testimonial modal state
  const [testModalOpen, setTestModalOpen] = useState(false);
  const [isNewTest, setIsNewTest] = useState(true);
  const [testForm, setTestForm] = useState<Omit<TestimonialItem, 'createdAt' | 'updatedAt'>>({
    id: '',
    clientName: '',
    role: '',
    company: '',
    quote: '',
    outcomeMetric: '',
    published: true,
    displayOrder: 1,
  });

  useEffect(() => {
    setForm(draftSettings);
    setHeroUrlInput(draftSettings.heroVisualUrl || '');
  }, [draftSettings]);

  const handleDirectHeroUpload = async (file: File | undefined) => {
    if (!file) return;
    setHeroImgError(null);
    setUploadingHeroImg(true);
    setHeroImgProgress(0);
    try {
      const result = await uploadMediaFile(file, 'Hero & Brand', setHeroImgProgress);
      const saved = await saveMediaRecord({
        name: result.name,
        category: 'Hero & Brand',
        url: result.url,
        storagePath: result.storagePath,
        mimeType: result.mimeType,
        sizeBytes: result.sizeBytes,
      });
      setForm((prev) => ({ ...prev, heroVisualUrl: saved.url }));
      setHeroUrlInput(saved.url);
    } catch (err) {
      setHeroImgError(formatUploadErrorMessage(err, 'Hero image upload failed.'));
    } finally {
      setUploadingHeroImg(false);
    }
  };

  const handleSaveDraft = async () => {
    setSaving(true);
    setStatusMsg(null);
    try {
      await saveSettingsDraft(form);
      setStatusMsg('Draft saved. Use Preview Website to inspect before publishing.');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Failed to save draft.');
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async () => {
    setSaving(true);
    setStatusMsg(null);
    try {
      await publishWebsiteSettings(form);
      setStatusMsg('All homepage & global changes are now live on the public website.');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Failed to publish changes.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveTestimonial = async () => {
    if (testForm.clientName.trim().length < 2 || testForm.quote.trim().length < 10) return;
    await saveTestimonial(testForm, isNewTest);
    setTestModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <MediaPickerModal
        open={heroPickerOpen}
        onClose={() => setHeroPickerOpen(false)}
        defaultCategory="Hero & Brand"
        title="Select or Upload Hero Visual"
        onSelect={(url) => {
          setForm((prev) => ({ ...prev, heroVisualUrl: url }));
          setHeroUrlInput(url);
          setHeroImgError(null);
        }}
      />

      {/* Header + Draft / Preview / Publish Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#FF7138] mb-1">Homepage & Global Content</p>
          <h1 className="font-display text-3xl font-extrabold tracking-tight">
            Website Content CMS
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={async () => {
              await saveSettingsDraft(form);
              onPreviewWebsite();
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 border border-[#181818] text-xs font-bold hover:bg-[#181818] hover:text-[#F5F0E8] transition-colors cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            Preview Website
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSaveDraft()}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-white border border-[#181818]/25 text-xs font-bold hover:border-[#181818] cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            Save as Draft
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handlePublish()}
            className="inline-flex items-center gap-1.5 px-5 py-2 bg-[#FF7138] text-[#181818] text-xs font-bold hover:bg-[#ff8554] transition-colors cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
            {saving ? 'Publishing...' : 'Publish Changes'}
          </button>
        </div>
      </div>

      {(statusMsg || hasUnpublishedSettingsChanges) && (
        <div className="px-4 py-3 bg-white border border-[#FF7138]/50 text-xs flex items-center justify-between gap-4">
          <span className="font-semibold text-[#181818]">
            {statusMsg || 'You have saved draft edits that are not yet published to the live site.'}
          </span>
        </div>
      )}

      {/* Section Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto border-b border-[#181818]/12 pb-3">
        {(
          [
            { id: 'hero', label: 'Hero & Visuals' },
            { id: 'about', label: 'About & Statistics' },
            { id: 'sections', label: 'Service & Portfolio Headers' },
            { id: 'contact', label: 'Contact & Footer' },
            { id: 'testimonials', label: `Testimonials (${allTestimonials.length})` },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-4 py-2 text-xs font-bold whitespace-nowrap cursor-pointer ${
              tab === t.id
                ? 'bg-[#181818] text-[#F5F0E8]'
                : 'bg-white border border-[#181818]/12 text-[#181818]/75 hover:text-[#181818]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {tab === 'hero' && (
        <div className="bg-white border border-[#181818]/12 p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-4">
            <div>
              <label className="block text-xs font-semibold mb-1">Hero Eyebrow / Subheadline</label>
              <input
                type="text"
                maxLength={180}
                value={form.heroSubheadline}
                onChange={(e) => setForm({ ...form, heroSubheadline: e.target.value })}
                className="w-full px-3 py-2 bg-[#F5F0E8] border border-[#181818]/20 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Hero Main Headline</label>
              <textarea
                rows={2}
                maxLength={180}
                value={form.heroHeadline}
                onChange={(e) => setForm({ ...form, heroHeadline: e.target.value })}
                className="w-full px-3 py-2 bg-[#F5F0E8] border border-[#181818]/20 text-sm font-display font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Hero Description</label>
              <textarea
                rows={3}
                maxLength={800}
                value={form.heroDescription}
                onChange={(e) => setForm({ ...form, heroDescription: e.target.value })}
                className="w-full px-3 py-2 bg-[#F5F0E8] border border-[#181818]/20 text-sm"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Primary CTA Button Label</label>
                <input
                  type="text"
                  maxLength={60}
                  value={form.heroPrimaryCtaLabel}
                  onChange={(e) => setForm({ ...form, heroPrimaryCtaLabel: e.target.value })}
                  className="w-full px-3 py-2 bg-[#F5F0E8] border border-[#181818]/20 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Secondary CTA Button Label</label>
                <input
                  type="text"
                  maxLength={60}
                  value={form.heroSecondaryCtaLabel}
                  onChange={(e) => setForm({ ...form, heroSecondaryCtaLabel: e.target.value })}
                  className="w-full px-3 py-2 bg-[#F5F0E8] border border-[#181818]/20 text-sm"
                />
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label className="block text-xs font-semibold">Homepage Hero Backdrop Image</label>
              {form.heroVisualUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setForm((prev) => ({ ...prev, heroVisualUrl: '' }));
                    setHeroUrlInput('');
                    setHeroImgError(null);
                  }}
                  className="text-[11px] font-semibold text-red-700 hover:underline cursor-pointer"
                >
                  Clear Visual
                </button>
              )}
            </div>
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setHeroImgDragOver(true);
              }}
              onDragLeave={() => setHeroImgDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setHeroImgDragOver(false);
                void handleDirectHeroUpload(e.dataTransfer.files?.[0]);
              }}
              className={`relative aspect-[16/9] bg-[#181818] overflow-hidden border transition-colors ${
                heroImgDragOver ? 'border-[#FF7138] ring-2 ring-[#FF7138]' : 'border-[#181818]/15'
              }`}
            >
              <SafeImage
                src={form.heroVisualUrl}
                alt="Hero visual preview"
                fallbackTitle="Drop Hero Image Here"
                className="w-full h-full object-cover"
              />
              {uploadingHeroImg && (
                <div className="absolute inset-0 bg-[#181818]/80 text-[#F5F0E8] flex flex-col items-center justify-center gap-2 p-4">
                  <span className="text-xs font-bold">Uploading Hero Visual... {heroImgProgress}%</span>
                  <div className="w-full max-w-[200px] h-1.5 bg-[#F5F0E8]/20 overflow-hidden">
                    <div
                      className="h-full bg-[#FF7138] transition-all duration-150"
                      style={{ width: `${heroImgProgress}%` }}
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2">
              <label className="flex-1 py-2.5 bg-[#FF7138] text-[#181818] text-xs font-bold hover:bg-[#ff8554] transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                {uploadingHeroImg ? `${heroImgProgress}%` : 'Upload Custom Image'}
                <input
                  type="file"
                  accept="image/*"
                  disabled={uploadingHeroImg}
                  onChange={(e) => {
                    void handleDirectHeroUpload(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                  className="hidden"
                />
              </label>
              <button
                type="button"
                onClick={() => setHeroPickerOpen(true)}
                className="flex-1 py-2.5 border border-[#181818] text-xs font-bold hover:bg-[#181818] hover:text-[#F5F0E8] transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ImagePlus className="w-4 h-4" />
                Media Library
              </button>
            </div>

            <div className="relative">
              <Link2 className="w-3.5 h-3.5 text-[#181818]/45 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={heroUrlInput}
                onChange={(e) => {
                  const val = e.target.value;
                  setHeroUrlInput(val);
                  setForm((prev) => ({ ...prev, heroVisualUrl: val.trim() }));
                }}
                placeholder="Or paste custom hero image URL..."
                className="w-full pl-8 pr-2.5 py-1.5 bg-[#F5F0E8] border border-[#181818]/20 text-xs focus:outline-none focus:border-[#FF7138]"
              />
            </div>

            {heroImgError && (
              <p className="p-2 bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
                {heroImgError}
              </p>
            )}
          </div>
        </div>
      )}

      {tab === 'about' && (
        <div className="bg-white border border-[#181818]/12 p-6 space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="lg:col-span-2">
              <label className="block text-xs font-semibold mb-1">About Headline</label>
              <input
                type="text"
                maxLength={200}
                value={form.aboutHeadline}
                onChange={(e) => setForm({ ...form, aboutHeadline: e.target.value })}
                className="w-full px-3 py-2 bg-[#F5F0E8] border border-[#181818]/20 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Primary About Paragraph</label>
              <textarea
                rows={4}
                maxLength={2000}
                value={form.aboutDescription}
                onChange={(e) => setForm({ ...form, aboutDescription: e.target.value })}
                className="w-full px-3 py-2 bg-[#F5F0E8] border border-[#181818]/20 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Secondary About Paragraph</label>
              <textarea
                rows={4}
                maxLength={1200}
                value={form.aboutSecondaryText}
                onChange={(e) => setForm({ ...form, aboutSecondaryText: e.target.value })}
                className="w-full px-3 py-2 bg-[#F5F0E8] border border-[#181818]/20 text-sm"
              />
            </div>
          </div>

          <div className="pt-5 border-t border-[#181818]/12 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold">
                Studio Statistics ({form.stats.length}/6)
              </h3>
              {form.stats.length < 6 && (
                <button
                  type="button"
                  onClick={() =>
                    setForm({
                      ...form,
                      stats: [
                        ...form.stats,
                        { label: 'New Metric', value: '100%', context: 'Context description' },
                      ],
                    })
                  }
                  className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#181818] text-[#F5F0E8] text-xs font-bold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Stat
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {form.stats.map((stat, idx) => (
                <div
                  key={idx}
                  className="p-4 bg-[#F5F0E8] border border-[#181818]/12 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-mono-tabular font-bold text-[#FF7138]">
                      Stat #{idx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setForm({
                          ...form,
                          stats: form.stats.filter((_, i) => i !== idx),
                        })
                      }
                      className="text-red-700 hover:underline text-xs cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={stat.value}
                      onChange={(e) => {
                        const next = [...form.stats];
                        next[idx] = { ...stat, value: e.target.value };
                        setForm({ ...form, stats: next });
                      }}
                      placeholder="140+"
                      className="px-2.5 py-1.5 bg-white border border-[#181818]/15 text-sm font-mono-tabular font-bold"
                    />
                    <input
                      type="text"
                      value={stat.label}
                      onChange={(e) => {
                        const next = [...form.stats];
                        next[idx] = { ...stat, label: e.target.value };
                        setForm({ ...form, stats: next });
                      }}
                      placeholder="Projects Shipped"
                      className="col-span-2 px-2.5 py-1.5 bg-white border border-[#181818]/15 text-sm"
                    />
                  </div>
                  <input
                    type="text"
                    value={stat.context}
                    onChange={(e) => {
                      const next = [...form.stats];
                      next[idx] = { ...stat, context: e.target.value };
                      setForm({ ...form, stats: next });
                    }}
                    placeholder="Measurement context or timeframe"
                    className="w-full px-2.5 py-1.5 bg-white border border-[#181818]/15 text-xs"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'sections' && (
        <div className="bg-white border border-[#181818]/12 p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-4">
            <h3 className="font-display text-base font-bold">Services Section Header</h3>
            <div>
              <label className="block text-xs font-semibold mb-1">Section Title</label>
              <input
                type="text"
                maxLength={140}
                value={form.servicesSectionTitle}
                onChange={(e) => setForm({ ...form, servicesSectionTitle: e.target.value })}
                className="w-full px-3 py-2 bg-[#F5F0E8] border border-[#181818]/20 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Section Subtitle</label>
              <textarea
                rows={3}
                maxLength={400}
                value={form.servicesSectionSubtitle}
                onChange={(e) => setForm({ ...form, servicesSectionSubtitle: e.target.value })}
                className="w-full px-3 py-2 bg-[#F5F0E8] border border-[#181818]/20 text-sm"
              />
            </div>
          </div>

          <div className="space-y-4">
            <h3 className="font-display text-base font-bold">Portfolio Section Header</h3>
            <div>
              <label className="block text-xs font-semibold mb-1">Section Title</label>
              <input
                type="text"
                maxLength={140}
                value={form.portfolioSectionTitle}
                onChange={(e) => setForm({ ...form, portfolioSectionTitle: e.target.value })}
                className="w-full px-3 py-2 bg-[#F5F0E8] border border-[#181818]/20 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Section Subtitle</label>
              <textarea
                rows={3}
                maxLength={400}
                value={form.portfolioSectionSubtitle}
                onChange={(e) => setForm({ ...form, portfolioSectionSubtitle: e.target.value })}
                className="w-full px-3 py-2 bg-[#F5F0E8] border border-[#181818]/20 text-sm"
              />
            </div>
          </div>
        </div>
      )}

      {tab === 'contact' && (
        <div className="bg-white border border-[#181818]/12 p-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">Contact Email</label>
              <input
                type="email"
                maxLength={254}
                value={form.contactEmail}
                onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
                className="w-full px-3 py-2 bg-[#F5F0E8] border border-[#181818]/20 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Contact Phone</label>
              <input
                type="text"
                maxLength={60}
                value={form.contactPhone}
                onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
                className="w-full px-3 py-2 bg-[#F5F0E8] border border-[#181818]/20 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Studio Location</label>
              <input
                type="text"
                maxLength={160}
                value={form.contactLocation}
                onChange={(e) => setForm({ ...form, contactLocation: e.target.value })}
                className="w-full px-3 py-2 bg-[#F5F0E8] border border-[#181818]/20 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">Footer Tagline</label>
              <input
                type="text"
                maxLength={240}
                value={form.footerTagline}
                onChange={(e) => setForm({ ...form, footerTagline: e.target.value })}
                className="w-full px-3 py-2 bg-[#F5F0E8] border border-[#181818]/20 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Footer Copyright</label>
              <input
                type="text"
                maxLength={160}
                value={form.footerCopyright}
                onChange={(e) => setForm({ ...form, footerCopyright: e.target.value })}
                className="w-full px-3 py-2 bg-[#F5F0E8] border border-[#181818]/20 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-[#181818]/12">
            <div>
              <label className="block text-xs font-semibold mb-1">Instagram URL</label>
              <input
                type="url"
                value={form.instagramUrl}
                onChange={(e) => setForm({ ...form, instagramUrl: e.target.value })}
                className="w-full px-3 py-2 bg-[#F5F0E8] border border-[#181818]/20 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Behance URL</label>
              <input
                type="url"
                value={form.behanceUrl}
                onChange={(e) => setForm({ ...form, behanceUrl: e.target.value })}
                className="w-full px-3 py-2 bg-[#F5F0E8] border border-[#181818]/20 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Dribbble URL</label>
              <input
                type="url"
                value={form.dribbbleUrl}
                onChange={(e) => setForm({ ...form, dribbbleUrl: e.target.value })}
                className="w-full px-3 py-2 bg-[#F5F0E8] border border-[#181818]/20 text-xs"
              />
            </div>
          </div>
        </div>
      )}

      {tab === 'testimonials' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                setIsNewTest(true);
                setTestForm({
                  id: '',
                  clientName: '',
                  role: '',
                  company: '',
                  quote: '',
                  outcomeMetric: '',
                  published: true,
                  displayOrder: allTestimonials.length + 1,
                });
                setTestModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#181818] text-[#F5F0E8] text-xs font-bold hover:bg-[#FF7138] hover:text-[#181818] transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Testimonial
            </button>
          </div>

          <div className="bg-white border border-[#181818]/12 divide-y divide-[#181818]/10">
            {allTestimonials.map((item) => (
              <div
                key={item.id}
                className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1 max-w-2xl">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-bold">{item.clientName}</span>
                    <span className="text-[#181818]/50">·</span>
                    <span className="text-[#181818]/65">
                      {item.role} {item.company ? `at ${item.company}` : ''}
                    </span>
                    <span className="text-[#181818]/50">·</span>
                    <span className={item.published ? 'text-emerald-700 font-semibold' : 'text-amber-700 font-semibold'}>
                      {item.published ? 'Published' : 'Hidden'}
                    </span>
                  </div>
                  <p className="text-xs text-[#181818]/80 italic">“{item.quote}”</p>
                  {item.outcomeMetric && (
                    <p className="text-xs font-mono-tabular font-semibold text-[#FF7138]">
                      {item.outcomeMetric}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setIsNewTest(false);
                      setTestForm({
                        id: item.id,
                        clientName: item.clientName,
                        role: item.role,
                        company: item.company,
                        quote: item.quote,
                        outcomeMetric: item.outcomeMetric,
                        published: item.published,
                        displayOrder: item.displayOrder,
                      });
                      setTestModalOpen(true);
                    }}
                    className="px-3 py-1.5 bg-[#181818] text-[#F5F0E8] text-xs font-semibold cursor-pointer"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    aria-label="Delete testimonial"
                    onClick={() => void deleteTestimonial(item)}
                    className="p-1.5 border border-[#181818]/15 text-red-700 hover:bg-red-50 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Testimonial Edit Modal */}
      {testModalOpen && (
        <div
          className="fixed inset-0 z-[75] bg-[#181818]/80 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg bg-[#F5F0E8] text-[#181818] border border-[#181818]/20 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold">
                {isNewTest ? 'Add Client Testimonial' : 'Edit Testimonial'}
              </h3>
              <button
                type="button"
                onClick={() => setTestModalOpen(false)}
                className="p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Client Name *</label>
                <input
                  type="text"
                  value={testForm.clientName}
                  onChange={(e) => setTestForm({ ...testForm, clientName: e.target.value })}
                  className="w-full px-3 py-2 bg-white border border-[#181818]/20 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Company</label>
                <input
                  type="text"
                  value={testForm.company}
                  onChange={(e) => setTestForm({ ...testForm, company: e.target.value })}
                  className="w-full px-3 py-2 bg-white border border-[#181818]/20 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Role / Title</label>
                <input
                  type="text"
                  value={testForm.role}
                  onChange={(e) => setTestForm({ ...testForm, role: e.target.value })}
                  className="w-full px-3 py-2 bg-white border border-[#181818]/20 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Outcome Metric</label>
                <input
                  type="text"
                  value={testForm.outcomeMetric}
                  onChange={(e) => setTestForm({ ...testForm, outcomeMetric: e.target.value })}
                  placeholder="+45% Inbound Leads"
                  className="w-full px-3 py-2 bg-white border border-[#181818]/20 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Client Quote *</label>
              <textarea
                rows={3}
                value={testForm.quote}
                onChange={(e) => setTestForm({ ...testForm, quote: e.target.value })}
                className="w-full px-3 py-2 bg-white border border-[#181818]/20 text-sm"
              />
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={testForm.published}
                onChange={(e) => setTestForm({ ...testForm, published: e.target.checked })}
                className="accent-[#FF7138]"
              />
              Published on public website
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setTestModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleSaveTestimonial()}
                className="px-5 py-2 bg-[#FF7138] text-[#181818] text-xs font-bold cursor-pointer"
              >
                Save Testimonial
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
