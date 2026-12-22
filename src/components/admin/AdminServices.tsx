import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Camera,
  Check,
  Edit3,
  Eye,
  EyeOff,
  ImagePlus,
  Link2,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useCmsData } from '../../context/CmsDataContext';
import {
  deleteService,
  saveMediaRecord,
  saveService,
  toggleServicePublished,
  updateServiceOrder,
} from '../../lib/cmsService';
import { formatUploadErrorMessage, uploadMediaFile } from '../../lib/storageUpload';
import { ServiceItem } from '../../types/cms';
import { SafeImage } from '../common/SafeImage';
import { MediaPickerModal } from './MediaPickerModal';

type ServiceFormState = Omit<ServiceItem, 'createdAt' | 'updatedAt'>;

const EMPTY_SERVICE: ServiceFormState = {
  id: '',
  name: '',
  description: '',
  imageUrl: '',
  thumbnailUrl: '',
  startingPrice: 'From $2,500',
  features: [],
  published: true,
  displayOrder: 1,
};

export function AdminServices() {
  const { allServices } = useCmsData();

  const [editorOpen, setEditorOpen] = useState(false);
  const [isNew, setIsNew] = useState(true);
  const [form, setForm] = useState<ServiceFormState>(EMPTY_SERVICE);
  const [featureInput, setFeatureInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [pickerTarget, setPickerTarget] = useState<'image' | 'thumbnail' | null>(null);

  const [uploadingSlot, setUploadingSlot] = useState<'thumbnail' | 'image' | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [slotError, setSlotError] = useState<string | null>(null);
  const [thumbUrlInput, setThumbUrlInput] = useState('');
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [updatingThumbId, setUpdatingThumbId] = useState<string | null>(null);
  const [listError, setListError] = useState<string | null>(null);

  const openCreate = () => {
    setIsNew(true);
    setForm({
      ...EMPTY_SERVICE,
      displayOrder: allServices.length + 1,
    });
    setFeatureInput('');
    setThumbUrlInput('');
    setImageUrlInput('');
    setFormError(null);
    setSlotError(null);
    setEditorOpen(true);
  };

  const openEdit = (svc: ServiceItem) => {
    setIsNew(false);
    setForm({
      id: svc.id,
      name: svc.name,
      description: svc.description,
      imageUrl: svc.imageUrl,
      thumbnailUrl: svc.thumbnailUrl,
      startingPrice: svc.startingPrice,
      features: [...(svc.features || [])],
      published: svc.published,
      displayOrder: svc.displayOrder,
    });
    setFeatureInput('');
    setThumbUrlInput(svc.thumbnailUrl || '');
    setImageUrlInput(svc.imageUrl || '');
    setFormError(null);
    setSlotError(null);
    setEditorOpen(true);
  };

  const handleDirectSlotUpload = async (
    slot: 'thumbnail' | 'image',
    file: File | undefined
  ) => {
    if (!file) return;
    setSlotError(null);
    setFormError(null);
    setUploadingSlot(slot);
    setUploadProgress(0);
    try {
      const result = await uploadMediaFile(file, 'Services', setUploadProgress);
      const saved = await saveMediaRecord({
        name: result.name,
        category: 'Services',
        url: result.url,
        storagePath: result.storagePath,
        mimeType: result.mimeType,
        sizeBytes: result.sizeBytes,
      });
      if (slot === 'thumbnail') {
        setForm((prev) => ({
          ...prev,
          thumbnailUrl: saved.url,
          imageUrl: prev.imageUrl || saved.url,
        }));
        setThumbUrlInput(saved.url);
      } else {
        setForm((prev) => ({
          ...prev,
          imageUrl: saved.url,
          thumbnailUrl: prev.thumbnailUrl || saved.url,
        }));
        setImageUrlInput(saved.url);
      }
    } catch (err) {
      const msg = formatUploadErrorMessage(err, 'Service image upload failed.');
      setSlotError(msg);
      setFormError(msg);
    } finally {
      setUploadingSlot(null);
    }
  };

  const handleQuickRowThumbnailUpload = async (
    svc: ServiceItem,
    file: File | undefined
  ) => {
    if (!file) return;
    setListError(null);
    setUpdatingThumbId(svc.id);
    try {
      const result = await uploadMediaFile(file, 'Services');
      const saved = await saveMediaRecord({
        name: result.name,
        category: 'Services',
        url: result.url,
        storagePath: result.storagePath,
        mimeType: result.mimeType,
        sizeBytes: result.sizeBytes,
      });
      await saveService(
        {
          ...svc,
          thumbnailUrl: saved.url,
          imageUrl: svc.imageUrl || saved.url,
        },
        false
      );
    } catch (err) {
      setListError(formatUploadErrorMessage(err, 'Could not update service thumbnail.'));
    } finally {
      setUpdatingThumbId(null);
    }
  };

  const handleAddFeature = () => {
    const val = featureInput.trim();
    if (!val || form.features.length >= 15) return;
    setForm((prev) => ({ ...prev, features: [...prev.features, val] }));
    setFeatureInput('');
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= allServices.length) return;
    const current = allServices[index];
    const swap = allServices[targetIdx];
    await Promise.all([
      updateServiceOrder(current.id, swap.displayOrder),
      updateServiceOrder(swap.id, current.displayOrder),
    ]);
  };

  const handleSave = async (publishState: boolean) => {
    setFormError(null);
    if (form.name.trim().length < 2) {
      setFormError('Service name must be at least 2 characters.');
      return;
    }
    if (form.description.trim().length < 5) {
      setFormError('Service description must be at least 5 characters.');
      return;
    }
    setSaving(true);
    try {
      await saveService({ ...form, published: publishState }, isNew);
      setEditorOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save service.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <MediaPickerModal
        open={pickerTarget !== null}
        onClose={() => setPickerTarget(null)}
        defaultCategory="Services"
        title={
          pickerTarget === 'thumbnail'
            ? 'Select or Upload Service Thumbnail'
            : 'Select or Upload Service Hero Image'
        }
        onSelect={(url) => {
          if (pickerTarget === 'image') {
            setForm((prev) => ({
              ...prev,
              imageUrl: url,
              thumbnailUrl: prev.thumbnailUrl || url,
            }));
            setImageUrlInput(url);
          } else {
            setForm((prev) => ({
              ...prev,
              thumbnailUrl: url,
              imageUrl: prev.imageUrl || url,
            }));
            setThumbUrlInput(url);
          }
        }}
      />

      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#FF7138] mb-1">Agency Offerings</p>
          <h1 className="font-display text-3xl font-extrabold tracking-tight">
            Service Management
          </h1>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#FF7138] text-[#181818] text-xs font-bold hover:bg-[#ff8554] transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add New Service
        </button>
      </div>

      {listError && (
        <div className="p-3 bg-red-50 border border-red-200 text-xs font-semibold text-red-700 flex items-center justify-between gap-3">
          <span>{listError}</span>
          <button
            type="button"
            onClick={() => setListError(null)}
            className="text-red-700 hover:underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="bg-white border border-[#181818]/12 divide-y divide-[#181818]/10">
        {allServices.map((svc, idx) => (
          <div
            key={svc.id}
            className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-5"
          >
            <div className="flex items-start sm:items-center gap-4 min-w-0">
              <div className="group/svc-thumb relative w-24 h-16 bg-[#181818] shrink-0 overflow-hidden">
                <SafeImage
                  src={svc.thumbnailUrl || svc.imageUrl}
                  alt={svc.name}
                  fallbackTitle={svc.name}
                  className="w-full h-full object-cover"
                />
                <label
                  title="Upload custom thumbnail"
                  className="absolute inset-0 bg-[#181818]/75 text-[#F5F0E8] opacity-0 group-hover/svc-thumb:opacity-100 transition-opacity flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5 text-[#FF7138]" />
                  <span>{updatingThumbId === svc.id ? 'Saving...' : 'Upload Thumb'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    disabled={updatingThumbId === svc.id}
                    onChange={(e) => {
                      void handleQuickRowThumbnailUpload(svc, e.target.files?.[0]);
                      e.target.value = '';
                    }}
                    className="hidden"
                  />
                </label>
              </div>

              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-mono-tabular font-bold text-[#FF7138]">
                    #{svc.displayOrder}
                  </span>
                  <span aria-hidden="true" className="text-[#181818]/30">·</span>
                  <span className={svc.published ? 'text-emerald-700 font-semibold' : 'text-amber-700 font-semibold'}>
                    {svc.published ? 'Published' : 'Unpublished'}
                  </span>
                  {svc.startingPrice && (
                    <>
                      <span aria-hidden="true" className="text-[#181818]/30">·</span>
                      <span className="font-mono-tabular text-[#181818]/75">
                        {svc.startingPrice}
                      </span>
                    </>
                  )}
                </div>
                <h3 className="font-display text-lg font-bold truncate">{svc.name}</h3>
                <p className="text-xs text-[#181818]/65 line-clamp-1">{svc.description}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={idx === 0}
                onClick={() => void handleMove(idx, -1)}
                title="Move Up"
                className="p-1.5 border border-[#181818]/15 disabled:opacity-30 hover:border-[#181818] cursor-pointer"
              >
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={idx === allServices.length - 1}
                onClick={() => void handleMove(idx, 1)}
                title="Move Down"
                className="p-1.5 border border-[#181818]/15 disabled:opacity-30 hover:border-[#181818] cursor-pointer"
              >
                <ArrowDown className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => void toggleServicePublished(svc)}
                className="px-3 py-1.5 border border-[#181818]/15 text-xs font-semibold hover:border-[#181818] inline-flex items-center gap-1.5 cursor-pointer"
              >
                {svc.published ? (
                  <>
                    <EyeOff className="w-3.5 h-3.5" />
                    Unpublish
                  </>
                ) : (
                  <>
                    <Eye className="w-3.5 h-3.5 text-[#FF7138]" />
                    Publish
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => openEdit(svc)}
                className="px-3 py-1.5 bg-[#181818] text-[#F5F0E8] text-xs font-semibold hover:bg-[#FF7138] hover:text-[#181818] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
                Edit
              </button>

              {confirmDeleteId === svc.id ? (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      void deleteService(svc);
                      setConfirmDeleteId(null);
                    }}
                    className="px-2.5 py-1.5 bg-red-600 text-white text-xs font-bold cursor-pointer"
                  >
                    Confirm
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(null)}
                    className="px-2 py-1.5 text-xs text-[#181818]/60 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  aria-label={`Delete ${svc.name}`}
                  onClick={() => setConfirmDeleteId(svc.id)}
                  className="p-1.5 border border-[#181818]/15 text-red-700 hover:bg-red-50 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Editor Modal */}
      {editorOpen && (
        <div
          className="fixed inset-0 z-[75] bg-[#181818]/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-3xl bg-[#F5F0E8] text-[#181818] border border-[#181818]/20 my-auto max-h-[92vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-[#181818]/12 flex items-center justify-between">
              <h2 className="font-display text-xl font-bold">
                {isNew ? 'Add New Service' : `Edit Service: ${form.name}`}
              </h2>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="w-9 h-9 flex items-center justify-center border border-[#181818]/15 hover:bg-[#181818] hover:text-[#F5F0E8] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              {formError && (
                <p className="p-3 bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
                  {formError}
                </p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold mb-1">Service Name *</label>
                  <input
                    type="text"
                    maxLength={120}
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g., Website Development"
                    className="w-full px-3 py-2 bg-white border border-[#181818]/20 text-sm focus:outline-none focus:border-[#FF7138]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Starting Price</label>
                  <input
                    type="text"
                    maxLength={80}
                    value={form.startingPrice}
                    onChange={(e) => setForm({ ...form, startingPrice: e.target.value })}
                    placeholder="From $2,500"
                    className="w-full px-3 py-2 bg-white border border-[#181818]/20 text-sm font-mono-tabular focus:outline-none focus:border-[#FF7138]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Description *</label>
                <textarea
                  rows={3}
                  maxLength={2000}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full px-3 py-2 bg-white border border-[#181818]/20 text-sm focus:outline-none focus:border-[#FF7138]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">
                  Included Service Features ({form.features.length}/15)
                </label>
                <div className="flex gap-2 mb-2">
                  <input
                    type="text"
                    value={featureInput}
                    onChange={(e) => setFeatureInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddFeature();
                      }
                    }}
                    placeholder="Add deliverable feature and press Enter..."
                    className="flex-1 px-3 py-2 bg-white border border-[#181818]/20 text-sm focus:outline-none focus:border-[#FF7138]"
                  />
                  <button
                    type="button"
                    onClick={handleAddFeature}
                    className="px-4 py-2 bg-[#181818] text-[#F5F0E8] text-xs font-bold cursor-pointer"
                  >
                    Add
                  </button>
                </div>
                <div className="space-y-1.5">
                  {form.features.map((feat, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between gap-2 px-3 py-1.5 bg-white border border-[#181818]/12 text-xs"
                    >
                      <span>{feat}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setForm((prev) => ({
                            ...prev,
                            features: prev.features.filter((_, i) => i !== idx),
                          }))
                        }
                        className="text-[#181818]/50 hover:text-red-600 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-2 border-t border-[#181818]/12 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="block text-xs font-semibold">Service Thumbnail</label>
                      {form.thumbnailUrl && (
                        <button
                          type="button"
                          onClick={() => {
                            setForm((prev) => ({ ...prev, thumbnailUrl: '' }));
                            setThumbUrlInput('');
                          }}
                          className="text-[11px] font-semibold text-red-700 hover:underline cursor-pointer"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                    <div className="relative aspect-[4/3] bg-[#181818] overflow-hidden border border-[#181818]/15">
                      <SafeImage
                        src={form.thumbnailUrl}
                        alt="Thumbnail"
                        fallbackTitle="No Thumbnail"
                        className="w-full h-full object-cover"
                      />
                      {uploadingSlot === 'thumbnail' && (
                        <div className="absolute inset-0 bg-[#181818]/80 text-[#F5F0E8] flex flex-col items-center justify-center gap-2 p-4">
                          <span className="text-xs font-bold">Uploading... {uploadProgress}%</span>
                          <div className="w-full max-w-[160px] h-1.5 bg-[#F5F0E8]/20 overflow-hidden">
                            <div
                              className="h-full bg-[#FF7138] transition-all duration-150"
                              style={{ width: `${uploadProgress}%` }}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <label className="flex-1 py-2 bg-[#FF7138] text-[#181818] text-xs font-bold hover:bg-[#ff8554] transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer">
                        <Upload className="w-3.5 h-3.5" />
                        {uploadingSlot === 'thumbnail' ? `${uploadProgress}%` : 'Upload Image'}
                        <input
                          type="file"
                          accept="image/*"
                          disabled={uploadingSlot !== null}
                          onChange={(e) => {
                            void handleDirectSlotUpload('thumbnail', e.target.files?.[0]);
                            e.target.value = '';
                          }}
                          className="hidden"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => setPickerTarget('thumbnail')}
                        className="flex-1 py-2 border border-[#181818] text-xs font-bold hover:bg-[#181818] hover:text-[#F5F0E8] transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <ImagePlus className="w-3.5 h-3.5" />
                        Library
                      </button>
                    </div>
                    <div className="relative">
                      <Link2 className="w-3.5 h-3.5 text-[#181818]/45 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={thumbUrlInput}
                        onChange={(e) => {
                          const val = e.target.value;
                          setThumbUrlInput(val);
                          setForm((prev) => ({ ...prev, thumbnailUrl: val.trim() }));
                        }}
                        placeholder="Or paste custom thumbnail URL..."
                        className="w-full pl-8 pr-2.5 py-1.5 bg-white border border-[#181818]/20 text-xs focus:outline-none focus:border-[#FF7138]"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="block text-xs font-semibold">Service Feature Image</label>
                      {form.imageUrl && (
                        <button
                          type="button"
                          onClick={() => {
                            setForm((prev) => ({ ...prev, imageUrl: '' }));
                            setImageUrlInput('');
                          }}
                          className="text-[11px] font-semibold text-red-700 hover:underline cursor-pointer"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                    <div className="relative aspect-[4/3] bg-[#181818] overflow-hidden border border-[#181818]/15">
                      <SafeImage
                        src={form.imageUrl}
                        alt="Feature Image"
                        fallbackTitle="No Feature Image"
                        className="w-full h-full object-cover"
                      />
                      {uploadingSlot === 'image' && (
                        <div className="absolute inset-0 bg-[#181818]/80 text-[#F5F0E8] flex flex-col items-center justify-center gap-2 p-4">
                          <span className="text-xs font-bold">Uploading... {uploadProgress}%</span>
                          <div className="w-full max-w-[160px] h-1.5 bg-[#F5F0E8]/20 overflow-hidden">
                            <div
                              className="h-full bg-[#FF7138] transition-all duration-150"
                              style={{ width: `${uploadProgress}%` }}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <label className="flex-1 py-2 bg-[#FF7138] text-[#181818] text-xs font-bold hover:bg-[#ff8554] transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer">
                        <Upload className="w-3.5 h-3.5" />
                        {uploadingSlot === 'image' ? `${uploadProgress}%` : 'Upload Image'}
                        <input
                          type="file"
                          accept="image/*"
                          disabled={uploadingSlot !== null}
                          onChange={(e) => {
                            void handleDirectSlotUpload('image', e.target.files?.[0]);
                            e.target.value = '';
                          }}
                          className="hidden"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => setPickerTarget('image')}
                        className="flex-1 py-2 border border-[#181818] text-xs font-bold hover:bg-[#181818] hover:text-[#F5F0E8] transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <ImagePlus className="w-3.5 h-3.5" />
                        Library
                      </button>
                    </div>
                    <div className="relative">
                      <Link2 className="w-3.5 h-3.5 text-[#181818]/45 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={imageUrlInput}
                        onChange={(e) => {
                          const val = e.target.value;
                          setImageUrlInput(val);
                          setForm((prev) => ({ ...prev, imageUrl: val.trim() }));
                        }}
                        placeholder="Or paste custom feature image URL..."
                        className="w-full pl-8 pr-2.5 py-1.5 bg-white border border-[#181818]/20 text-xs focus:outline-none focus:border-[#FF7138]"
                      />
                    </div>
                  </div>
                </div>

                {slotError && (
                  <p className="p-2.5 bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
                    {slotError}
                  </p>
                )}
              </div>
            </div>

            <div className="px-6 py-4 border-t border-[#181818]/12 bg-white flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-[#181818]/70 cursor-pointer"
              >
                Cancel
              </button>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSave(false)}
                  className="px-4 py-2.5 border border-[#181818] text-xs font-bold hover:bg-[#181818] hover:text-[#F5F0E8] transition-colors cursor-pointer"
                >
                  Save Unpublished
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSave(true)}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-[#FF7138] text-[#181818] text-xs font-bold hover:bg-[#ff8554] transition-colors cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  {saving ? 'Saving...' : 'Save & Publish'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
