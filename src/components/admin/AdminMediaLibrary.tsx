import React, { useMemo, useState } from 'react';
import { Check, Copy, Eye, Search, Trash2, Upload, X } from 'lucide-react';
import { useCmsData } from '../../context/CmsDataContext';
import { deleteMediaRecord, saveMediaRecord } from '../../lib/cmsService';
import { deleteStorageFile, formatUploadErrorMessage, uploadMediaFile } from '../../lib/storageUpload';
import { formatBytes } from '../../lib/validation';
import { MEDIA_CATEGORIES, MediaCategory, MediaItem } from '../../types/cms';
import { SafeImage } from '../common/SafeImage';

export function AdminMediaLibrary() {
  const { mediaItems } = useCmsData();

  const [categoryFilter, setCategoryFilter] = useState<'All' | MediaCategory>('All');
  const [uploadCategory, setUploadCategory] = useState<MediaCategory>('Projects');
  const [search, setSearch] = useState('');
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [previewItem, setPreviewItem] = useState<MediaItem | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    return mediaItems.filter((m) => {
      const matchCat = categoryFilter === 'All' || m.category === categoryFilter;
      const q = search.trim().toLowerCase();
      const matchText = !q || m.name.toLowerCase().includes(q);
      return matchCat && matchText;
    });
  }, [mediaItems, categoryFilter, search]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setError(null);
    setUploading(true);
    setProgress(0);

    try {
      for (const file of files) {
        const res = await uploadMediaFile(file, uploadCategory, setProgress);
        await saveMediaRecord({
          name: res.name,
          category: uploadCategory,
          url: res.url,
          storagePath: res.storagePath,
          mimeType: res.mimeType,
          sizeBytes: res.sizeBytes,
        });
      }
    } catch (err) {
      setError(formatUploadErrorMessage(err, 'Media upload failed.'));
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleCopy = async (item: MediaItem) => {
    try {
      await navigator.clipboard.writeText(item.url);
      setCopiedId(item.id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDelete = async (item: MediaItem) => {
    if (item.storagePath) {
      await deleteStorageFile(item.storagePath);
    }
    await deleteMediaRecord(item);
    setConfirmDeleteId(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#FF7138] mb-1">Studio Media Assets</p>
          <h1 className="font-display text-3xl font-extrabold tracking-tight">
            Media Library
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={uploadCategory}
            onChange={(e) => setUploadCategory(e.target.value as MediaCategory)}
            className="px-3 py-2 bg-white border border-[#181818]/20 text-xs font-semibold"
          >
            {MEDIA_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                Category: {c}
              </option>
            ))}
          </select>

          <label className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#FF7138] text-[#181818] text-xs font-bold hover:bg-[#ff8554] transition-colors cursor-pointer">
            <Upload className="w-4 h-4" />
            {uploading ? `Uploading ${progress}%` : 'Upload Images / Videos'}
            <input
              type="file"
              accept="image/*,video/*"
              multiple
              disabled={uploading}
              onChange={handleUpload}
              className="hidden"
            />
          </label>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 text-xs text-red-800 font-semibold">
          {error}
        </div>
      )}

      {/* Filter Bar */}
      <div className="bg-white border border-[#181818]/12 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {(['All', ...MEDIA_CATEGORIES] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                categoryFilter === cat
                  ? 'bg-[#181818] text-[#F5F0E8]'
                  : 'bg-[#F5F0E8] text-[#181818]/75 hover:text-[#181818]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-64">
          <Search className="w-3.5 h-3.5 text-[#181818]/45 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search files..."
            className="w-full pl-8 pr-3 py-1.5 bg-[#F5F0E8] border border-[#181818]/15 text-xs focus:outline-none focus:border-[#FF7138]"
          />
        </div>
      </div>

      {/* Media Grid */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-[#181818]/12 p-12 text-center space-y-2">
          <p className="font-display text-lg font-bold">No media assets in this category</p>
          <p className="text-xs text-[#181818]/60">
            Upload project photos, service banners, or thumbnails directly to your Studio Media Library.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="bg-white border border-[#181818]/12 flex flex-col overflow-hidden"
            >
              <div className="relative aspect-[4/3] bg-[#181818] group">
                <SafeImage
                  src={item.url}
                  alt={item.name}
                  fallbackTitle={item.name}
                  className="w-full h-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => setPreviewItem(item)}
                  aria-label={`Preview ${item.name}`}
                  className="absolute inset-0 bg-[#181818]/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center cursor-pointer"
                >
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#F5F0E8] text-[#181818] text-xs font-bold">
                    <Eye className="w-3.5 h-3.5" />
                    Preview
                  </span>
                </button>
              </div>

              <div className="p-3.5 space-y-2.5 flex-1 flex flex-col justify-between">
                <div>
                  <div className="text-xs font-bold truncate" title={item.name}>
                    {item.name}
                  </div>
                  <div className="text-[11px] text-[#181818]/55 font-mono-tabular">
                    {item.category} · {formatBytes(item.sizeBytes)}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#181818]/10">
                  <button
                    type="button"
                    onClick={() => void handleCopy(item)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#181818]/80 hover:text-[#FF7138] cursor-pointer"
                  >
                    {copiedId === item.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-700" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copy URL
                      </>
                    )}
                  </button>

                  {confirmDeleteId === item.id ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => void handleDelete(item)}
                        className="px-2 py-1 bg-red-600 text-white text-[11px] font-bold cursor-pointer"
                      >
                        Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="text-[11px] text-[#181818]/60 cursor-pointer"
                      >
                        No
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      aria-label={`Delete ${item.name}`}
                      onClick={() => setConfirmDeleteId(item.id)}
                      className="text-red-700 hover:bg-red-50 p-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Lightbox Preview */}
      {previewItem && (
        <div
          className="fixed inset-0 z-[80] bg-[#181818]/90 flex items-center justify-center p-6"
          role="dialog"
          aria-modal="true"
          onClick={() => setPreviewItem(null)}
        >
          <div
            className="max-w-4xl w-full bg-[#F5F0E8] border border-[#181818]/20 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3 border-b border-[#181818]/12 flex items-center justify-between">
              <div className="text-xs font-bold">
                {previewItem.name} ·{' '}
                <span className="font-mono-tabular text-[#181818]/60">
                  {formatBytes(previewItem.sizeBytes)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                className="p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-[#181818] max-h-[75vh] flex items-center justify-center">
              <SafeImage
                src={previewItem.url}
                alt={previewItem.name}
                className="max-h-[75vh] w-auto object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
