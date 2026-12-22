import React, { useEffect, useState } from 'react';
import { Check, Upload, X, Search } from 'lucide-react';
import { useCmsData } from '../../context/CmsDataContext';
import { formatUploadErrorMessage, uploadMediaFile } from '../../lib/storageUpload';
import { saveMediaRecord } from '../../lib/cmsService';
import { MEDIA_CATEGORIES, MediaCategory } from '../../types/cms';
import { SafeImage } from '../common/SafeImage';

interface MediaPickerModalProps {
  open: boolean;
  onClose: () => void;
  onSelect: (url: string) => void;
  defaultCategory?: MediaCategory;
  title?: string;
}

export function MediaPickerModal({
  open,
  onClose,
  onSelect,
  defaultCategory = 'Projects',
  title = 'Select or Upload Media',
}: MediaPickerModalProps) {
  const { mediaItems } = useCmsData();
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [uploadCategory, setUploadCategory] = useState<MediaCategory>(defaultCategory);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [customUrl, setCustomUrl] = useState('');
  const [dragOver, setDragOver] = useState(false);

  useEffect(() => {
    if (open) {
      setUploadCategory(defaultCategory);
      setUploadError(null);
      setProgress(0);
    }
  }, [open, defaultCategory]);

  if (!open) return null;

  const filtered = mediaItems.filter((item) => {
    const matchCat = categoryFilter === 'All' || item.category === categoryFilter;
    const matchText =
      !search.trim() || item.name.toLowerCase().includes(search.toLowerCase());
    return matchCat && matchText;
  });

  const processUpload = async (file: File | undefined) => {
    if (!file) return;
    setUploadError(null);
    setUploading(true);
    setProgress(0);

    try {
      const result = await uploadMediaFile(file, uploadCategory, setProgress);
      const saved = await saveMediaRecord({
        name: result.name,
        category: uploadCategory,
        url: result.url,
        storagePath: result.storagePath,
        mimeType: result.mimeType,
        sizeBytes: result.sizeBytes,
      });
      onSelect(saved.url);
      onClose();
    } catch (err) {
      setUploadError(formatUploadErrorMessage(err, 'Image upload failed.'));
    } finally {
      setUploading(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    await processUpload(file);
  };

  const handleUseCustomUrl = () => {
    if (!customUrl.trim()) return;
    onSelect(customUrl.trim());
    setCustomUrl('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[90] bg-[#181818]/80 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[88vh] bg-[#F5F0E8] text-[#181818] border border-[#181818]/20 flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[#181818]/12 flex items-center justify-between gap-4">
          <h3 className="font-display text-lg font-bold">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close media picker"
            className="w-9 h-9 flex items-center justify-center border border-[#181818]/15 hover:bg-[#181818] hover:text-[#F5F0E8] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Upload & URL Bar (supports click & drag-and-drop) */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            const file = e.dataTransfer.files?.[0];
            if (file) {
              void processUpload(file);
            }
          }}
          className={`px-6 py-4 border-b border-[#181818]/10 space-y-3 transition-colors ${
            dragOver ? 'bg-[#FF7138]/15' : 'bg-white/60'
          }`}
        >
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={uploadCategory}
              onChange={(e) => setUploadCategory(e.target.value as MediaCategory)}
              className="px-3 py-2 bg-[#F5F0E8] border border-[#181818]/20 text-xs font-semibold"
            >
              {MEDIA_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  Upload to: {c}
                </option>
              ))}
            </select>

            <label className="inline-flex items-center gap-2 px-4 py-2 bg-[#FF7138] text-[#181818] text-xs font-bold hover:bg-[#ff8554] transition-colors cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              {uploading ? `Uploading ${progress}%` : 'Upload Media'}
              <input
                type="file"
                accept="image/*,video/*"
                disabled={uploading}
                onChange={handleFileChange}
                className="hidden"
              />
            </label>

            <div className="flex-1 min-w-[220px] flex items-center gap-2">
              <input
                type="url"
                value={customUrl}
                onChange={(e) => setCustomUrl(e.target.value)}
                placeholder="Or paste an existing image URL..."
                className="flex-1 px-3 py-2 bg-[#F5F0E8] border border-[#181818]/20 text-xs focus:outline-none focus:border-[#FF7138]"
              />
              <button
                type="button"
                onClick={handleUseCustomUrl}
                disabled={!customUrl.trim()}
                className="px-3 py-2 bg-[#181818] text-[#F5F0E8] text-xs font-semibold disabled:opacity-40 cursor-pointer"
              >
                Use URL
              </button>
            </div>
          </div>

          {uploading && (
            <div className="w-full h-1.5 bg-[#181818]/10 overflow-hidden">
              <div
                className="h-full bg-[#FF7138] transition-all duration-150"
                style={{ width: `${progress}%` }}
              />
            </div>
          )}

          {uploadError && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 px-3 py-2 font-semibold">
              {uploadError}
            </p>
          )}
        </div>

        {/* Filter Bar */}
        <div className="px-6 py-3 border-b border-[#181818]/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto">
            {['All', ...MEDIA_CATEGORIES].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-1 text-xs font-semibold whitespace-nowrap cursor-pointer ${
                  categoryFilter === cat
                    ? 'bg-[#181818] text-[#F5F0E8]'
                    : 'text-[#181818]/70 hover:text-[#181818]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
          <div className="relative w-56">
            <Search className="w-3.5 h-3.5 text-[#181818]/45 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter library..."
              className="w-full pl-8 pr-3 py-1.5 bg-white/70 border border-[#181818]/15 text-xs focus:outline-none focus:border-[#FF7138]"
            />
          </div>
        </div>

        {/* Grid */}
        <div className="flex-1 overflow-y-auto p-6">
          {filtered.length === 0 ? (
            <div className="py-12 text-center text-sm text-[#181818]/60">
              No media assets match your filter. Upload a new image above.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              {filtered.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelect(item.url);
                    onClose();
                  }}
                  className="group text-left border border-[#181818]/15 bg-white hover:border-[#FF7138] transition-colors overflow-hidden cursor-pointer"
                >
                  <div className="relative aspect-[4/3] bg-[#181818]">
                    <SafeImage
                      src={item.url}
                      alt={item.name}
                      fallbackTitle={item.name}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-[#181818]/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#FF7138] text-[#181818] text-xs font-bold">
                        <Check className="w-3.5 h-3.5" />
                        Select
                      </span>
                    </div>
                  </div>
                  <div className="p-2.5">
                    <div className="text-xs font-semibold truncate">{item.name}</div>
                    <div className="text-[11px] text-[#181818]/55">{item.category}</div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
