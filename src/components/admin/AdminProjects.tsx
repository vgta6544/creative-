import React, { useMemo, useState } from 'react';
import {
  Camera,
  Check,
  Download,
  Edit3,
  Eye,
  EyeOff,
  FileArchive,
  ImagePlus,
  Link2,
  Plus,
  Search,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useCmsData } from '../../context/CmsDataContext';
import {
  deleteProject,
  saveMediaRecord,
  saveProject,
  toggleProjectFeatured,
  toggleProjectStatus,
} from '../../lib/cmsService';
import {
  deleteStorageFile,
  downloadProjectFile,
  formatUploadErrorMessage,
  uploadMediaFile,
  uploadProjectFile,
} from '../../lib/storageUpload';
import { formatBytes } from '../../lib/validation';
import {
  PROJECT_CATEGORIES,
  ProjectCategory,
  ProjectItem,
  ProjectStatus,
} from '../../types/cms';
import { SafeImage } from '../common/SafeImage';
import { MediaPickerModal } from './MediaPickerModal';

type EditorFormState = Omit<ProjectItem, 'createdAt' | 'updatedAt'>;

const EMPTY_FORM: EditorFormState = {
  id: '',
  title: '',
  description: '',
  category: 'Website Development',
  technologies: [],
  projectUrl: '',
  projectFileUrl: '',
  projectFileName: '',
  projectFileSize: 0,
  projectFileMimeType: '',
  clientName: '',
  completionDate: new Date().toISOString().slice(0, 7),
  thumbnailUrl: '',
  images: [],
  status: 'draft',
  featured: false,
  displayOrder: 1,
};

export function AdminProjects() {
  const { allProjects } = useCmsData();

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [statusFilter, setStatusFilter] = useState<'all' | ProjectStatus>('all');

  const [editorOpen, setEditorOpen] = useState(false);
  const [isNew, setIsNew] = useState(true);
  const [form, setForm] = useState<EditorFormState>(EMPTY_FORM);
  const [techInput, setTechInput] = useState('');
  const [saving, setSaving] = useState(false);

  // Project Deliverable File Upload state
  const [uploadingFile, setUploadingFile] = useState(false);
  const [fileUploadProgress, setFileUploadProgress] = useState(0);
  const [fileUploadError, setFileUploadError] = useState<string | null>(null);
  const [fileDragOver, setFileDragOver] = useState(false);

  // Direct Thumbnail Upload / Control state
  const [uploadingThumb, setUploadingThumb] = useState(false);
  const [thumbProgress, setThumbProgress] = useState(0);
  const [thumbError, setThumbError] = useState<string | null>(null);
  const [thumbDragOver, setThumbDragOver] = useState(false);
  const [customThumbUrlInput, setCustomThumbUrlInput] = useState('');

  // Quick list-level thumbnail editing for existing projects
  const [quickThumbProject, setQuickThumbProject] = useState<ProjectItem | null>(null);
  const [listActionError, setListActionError] = useState<string | null>(null);
  const [updatingThumbId, setUpdatingThumbId] = useState<string | null>(null);

  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [pickerTarget, setPickerTarget] = useState<'thumbnail' | 'gallery' | 'quick-thumb' | null>(
    null
  );

  const filtered = useMemo(() => {
    return allProjects.filter((p) => {
      const matchCat = categoryFilter === 'All' || p.category === categoryFilter;
      const matchStatus = statusFilter === 'all' || p.status === statusFilter;
      const q = search.trim().toLowerCase();
      const matchQuery =
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.clientName.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q);
      return matchCat && matchStatus && matchQuery;
    });
  }, [allProjects, categoryFilter, statusFilter, search]);

  const openCreate = () => {
    setIsNew(true);
    setForm({
      ...EMPTY_FORM,
      displayOrder: allProjects.length + 1,
    });
    setTechInput('');
    setCustomThumbUrlInput('');
    setFormError(null);
    setFileUploadError(null);
    setThumbError(null);
    setEditorOpen(true);
  };

  const openEdit = (project: ProjectItem) => {
    setIsNew(false);
    setForm({
      id: project.id,
      title: project.title,
      description: project.description,
      category: project.category,
      technologies: [...(project.technologies || [])],
      projectUrl: project.projectUrl || '',
      projectFileUrl: project.projectFileUrl || '',
      projectFileName: project.projectFileName || '',
      projectFileSize: project.projectFileSize || 0,
      projectFileMimeType: project.projectFileMimeType || '',
      clientName: project.clientName || '',
      completionDate: project.completionDate || '',
      thumbnailUrl: project.thumbnailUrl || '',
      images: [...(project.images || [])],
      status: project.status,
      featured: project.featured,
      displayOrder: project.displayOrder,
    });
    setTechInput('');
    setCustomThumbUrlInput(project.thumbnailUrl || '');
    setFormError(null);
    setFileUploadError(null);
    setThumbError(null);
    setEditorOpen(true);
  };

  const handleProjectFileSelected = async (file: File | undefined) => {
    if (!file) return;
    setFormError(null);
    setFileUploadError(null);
    setUploadingFile(true);
    setFileUploadProgress(0);
    try {
      const result = await uploadProjectFile(file, setFileUploadProgress);
      setForm((prev) => ({
        ...prev,
        projectFileUrl: result.url,
        projectFileName: result.name,
        projectFileSize: result.sizeBytes,
        projectFileMimeType: result.mimeType,
      }));
    } catch (err) {
      const msg = formatUploadErrorMessage(err, 'Project file upload failed.');
      setFileUploadError(msg);
      setFormError(msg);
    } finally {
      setUploadingFile(false);
    }
  };

  const handleDirectThumbnailUpload = async (file: File | undefined) => {
    if (!file) return;
    setThumbError(null);
    setFormError(null);
    setUploadingThumb(true);
    setThumbProgress(0);
    try {
      const result = await uploadMediaFile(file, 'Thumbnails', setThumbProgress);
      const saved = await saveMediaRecord({
        name: result.name,
        category: 'Thumbnails',
        url: result.url,
        storagePath: result.storagePath,
        mimeType: result.mimeType,
        sizeBytes: result.sizeBytes,
      });
      setForm((prev) => ({
        ...prev,
        thumbnailUrl: saved.url,
      }));
      setCustomThumbUrlInput(saved.url);
    } catch (err) {
      const msg = formatUploadErrorMessage(err, 'Thumbnail upload failed.');
      setThumbError(msg);
      setFormError(msg);
    } finally {
      setUploadingThumb(false);
    }
  };

  const handleQuickRowThumbnailUpload = async (
    project: ProjectItem,
    file: File | undefined
  ) => {
    if (!file) return;
    setListActionError(null);
    setUpdatingThumbId(project.id);
    try {
      const result = await uploadMediaFile(file, 'Thumbnails');
      const saved = await saveMediaRecord({
        name: result.name,
        category: 'Thumbnails',
        url: result.url,
        storagePath: result.storagePath,
        mimeType: result.mimeType,
        sizeBytes: result.sizeBytes,
      });
      await saveProject(
        {
          ...project,
          thumbnailUrl: saved.url,
        },
        false
      );
    } catch (err) {
      setListActionError(formatUploadErrorMessage(err, 'Could not update project thumbnail.'));
    } finally {
      setUpdatingThumbId(null);
    }
  };

  const handleAddTech = () => {
    const val = techInput.trim();
    if (!val || form.technologies.includes(val) || form.technologies.length >= 20) return;
    setForm((prev) => ({ ...prev, technologies: [...prev.technologies, val] }));
    setTechInput('');
  };

  const handleSave = async (targetStatus: ProjectStatus) => {
    setFormError(null);
    if (form.title.trim().length < 2) {
      setFormError('Project title must be at least 2 characters.');
      return;
    }
    if (form.description.trim().length < 5) {
      setFormError('Project description must be at least 5 characters.');
      return;
    }
    if (uploadingFile || uploadingThumb) {
      setFormError('Please wait for active file or thumbnail uploads to finish.');
      return;
    }
    setSaving(true);
    try {
      await saveProject({ ...form, status: targetStatus }, isNew);
      setEditorOpen(false);
    } catch (err) {
      setFormError(formatUploadErrorMessage(err, 'Failed to save project.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <MediaPickerModal
        open={pickerTarget !== null}
        onClose={() => {
          setPickerTarget(null);
          setQuickThumbProject(null);
        }}
        defaultCategory={pickerTarget === 'gallery' ? 'Projects' : 'Thumbnails'}
        title={
          pickerTarget === 'gallery'
            ? 'Add Project Gallery Image'
            : 'Select or Upload Project Thumbnail'
        }
        onSelect={(url) => {
          if (pickerTarget === 'quick-thumb' && quickThumbProject) {
            setListActionError(null);
            setUpdatingThumbId(quickThumbProject.id);
            void saveProject({ ...quickThumbProject, thumbnailUrl: url }, false)
              .catch((err) =>
                setListActionError(
                  formatUploadErrorMessage(err, 'Could not update project thumbnail.')
                )
              )
              .finally(() => setUpdatingThumbId(null));
          } else if (pickerTarget === 'thumbnail') {
            setForm((prev) => ({
              ...prev,
              thumbnailUrl: url,
            }));
            setCustomThumbUrlInput(url);
          } else if (pickerTarget === 'gallery') {
            setForm((prev) => {
              const nextThumb = prev.thumbnailUrl || url;
              setCustomThumbUrlInput(nextThumb);
              return {
                ...prev,
                thumbnailUrl: nextThumb,
                images: prev.images.includes(url) ? prev.images : [...prev.images, url].slice(0, 15),
              };
            });
          }
        }}
      />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#FF7138] mb-1">Portfolio / My Work</p>
          <h1 className="font-display text-3xl font-extrabold tracking-tight">
            Project Management
          </h1>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#FF7138] text-[#181818] text-xs font-bold hover:bg-[#ff8554] transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add New Project
        </button>
      </div>

      {listActionError && (
        <p className="p-3 bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
          {listActionError}
        </p>
      )}

      {/* Filters */}
      <div className="bg-white border border-[#181818]/12 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          {(['all', 'published', 'draft'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 text-xs font-semibold capitalize cursor-pointer ${
                statusFilter === st
                  ? 'bg-[#181818] text-[#F5F0E8]'
                  : 'bg-[#F5F0E8] text-[#181818]/75 hover:text-[#181818]'
              }`}
            >
              {st === 'all' ? `All (${allProjects.length})` : st}
            </button>
          ))}

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-1.5 bg-[#F5F0E8] border border-[#181818]/15 text-xs font-semibold"
          >
            <option value="All">All Categories</option>
            {PROJECT_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="relative w-full lg:w-64">
          <Search className="w-3.5 h-3.5 text-[#181818]/45 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search projects or clients..."
            className="w-full pl-8 pr-3 py-1.5 bg-[#F5F0E8] border border-[#181818]/15 text-xs focus:outline-none focus:border-[#FF7138]"
          />
        </div>
      </div>

      {/* Projects List */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-[#181818]/12 p-12 text-center space-y-3">
          <p className="font-display text-lg font-bold">No matching projects</p>
          <p className="text-xs text-[#181818]/60">
            Create a new project or adjust your status and category filters.
          </p>
          <button
            type="button"
            onClick={openCreate}
            className="px-4 py-2 bg-[#181818] text-[#F5F0E8] text-xs font-bold cursor-pointer"
          >
            Create First Project
          </button>
        </div>
      ) : (
        <div className="bg-white border border-[#181818]/12 divide-y divide-[#181818]/10">
          {filtered.map((project) => (
            <div
              key={project.id}
              className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-[#F5F0E8]/40 transition-colors"
            >
              <div className="flex items-start sm:items-center gap-4 min-w-0">
                <div className="relative group w-28 h-20 bg-[#181818] shrink-0 overflow-hidden border border-[#181818]/15">
                  <SafeImage
                    src={project.thumbnailUrl || project.images[0]}
                    alt={project.title}
                    fallbackTitle={project.title}
                    className="w-full h-full object-cover"
                  />
                  <label
                    title="Upload custom thumbnail"
                    className="absolute inset-0 bg-[#181818]/65 text-[#F5F0E8] opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-1 text-[10px] font-bold cursor-pointer"
                  >
                    <Camera className="w-4 h-4 text-[#FF7138]" />
                    <span>{updatingThumbId === project.id ? 'Saving...' : 'Upload Thumb'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      disabled={updatingThumbId === project.id}
                      onChange={(e) => {
                        void handleQuickRowThumbnailUpload(project, e.target.files?.[0]);
                        e.target.value = '';
                      }}
                      className="hidden"
                    />
                  </label>
                </div>

                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span
                      className={`font-semibold ${
                        project.status === 'published' ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                    >
                      {project.status === 'published' ? 'Published' : 'Draft'}
                    </span>
                    <span aria-hidden="true" className="text-[#181818]/30">·</span>
                    <span className="text-[#181818]/70">{project.category}</span>
                    {project.featured && (
                      <>
                        <span aria-hidden="true" className="text-[#181818]/30">·</span>
                        <span className="text-[#FF7138] font-semibold">Featured</span>
                      </>
                    )}
                  </div>
                  <h3 className="font-display text-base font-bold truncate">{project.title}</h3>
                  <div className="text-xs text-[#181818]/60 truncate">
                    {project.clientName || 'Internal Studio'}
                    {project.completionDate ? ` · ${project.completionDate}` : ''}
                    {project.images.length > 0 ? ` · ${project.images.length} images` : ''}
                    {project.projectFileUrl
                      ? ` · File: ${project.projectFileName || 'Attached'}`
                      : ''}
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setQuickThumbProject(project);
                    setPickerTarget('quick-thumb');
                  }}
                  title="Customize project thumbnail"
                  className="px-2.5 py-1.5 border border-[#181818]/15 text-xs font-semibold hover:border-[#FF7138] hover:text-[#181818] inline-flex items-center gap-1 cursor-pointer"
                >
                  <ImagePlus className="w-3.5 h-3.5 text-[#FF7138]" />
                  Thumbnail
                </button>

                <button
                  type="button"
                  onClick={() => void toggleProjectFeatured(project)}
                  title={project.featured ? 'Remove from Featured' : 'Feature on Homepage'}
                  className={`px-2.5 py-1.5 border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
                    project.featured
                      ? 'border-[#FF7138] bg-[#FF7138]/15 text-[#181818]'
                      : 'border-[#181818]/15 text-[#181818]/70 hover:border-[#181818]'
                  }`}
                >
                  <Star className="w-3.5 h-3.5" />
                  {project.featured ? 'Featured' : 'Feature'}
                </button>

                <button
                  type="button"
                  onClick={() => void toggleProjectStatus(project)}
                  className="px-2.5 py-1.5 border border-[#181818]/15 text-xs font-semibold hover:border-[#181818] inline-flex items-center gap-1 cursor-pointer"
                >
                  {project.status === 'published' ? (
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
                  onClick={() => openEdit(project)}
                  className="px-2.5 py-1.5 bg-[#181818] text-[#F5F0E8] text-xs font-semibold hover:bg-[#FF7138] hover:text-[#181818] transition-colors inline-flex items-center gap-1 cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Edit
                </button>

                {confirmDeleteId === project.id ? (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        if (project.projectFileUrl) {
                          void deleteStorageFile(project.projectFileUrl);
                        }
                        void deleteProject(project);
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
                    aria-label={`Delete ${project.title}`}
                    onClick={() => setConfirmDeleteId(project.id)}
                    className="p-1.5 border border-[#181818]/15 text-red-700 hover:bg-red-50 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Project Modal */}
      {editorOpen && (
        <div
          className="fixed inset-0 z-[75] bg-[#181818]/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label={isNew ? 'Add Project' : 'Edit Project'}
        >
          <div className="w-full max-w-4xl bg-[#F5F0E8] text-[#181818] border border-[#181818]/20 my-auto max-h-[92vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-[#181818]/12 flex items-center justify-between">
              <h2 className="font-display text-xl font-bold">
                {isNew ? 'Create New Portfolio Project' : `Edit: ${form.title}`}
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

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1">Project Title *</label>
                  <input
                    type="text"
                    maxLength={160}
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    placeholder="e.g., Nova Fintech Web Flagship"
                    className="w-full px-3 py-2 bg-white border border-[#181818]/20 text-sm focus:outline-none focus:border-[#FF7138]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">Category *</label>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm({ ...form, category: e.target.value as ProjectCategory })
                    }
                    className="w-full px-3 py-2 bg-white border border-[#181818]/20 text-sm focus:outline-none focus:border-[#FF7138]"
                  >
                    {PROJECT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">Client Name</label>
                  <input
                    type="text"
                    maxLength={160}
                    value={form.clientName}
                    onChange={(e) => setForm({ ...form, clientName: e.target.value })}
                    placeholder="Client or Brand Name"
                    className="w-full px-3 py-2 bg-white border border-[#181818]/20 text-sm focus:outline-none focus:border-[#FF7138]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Completion Date</label>
                    <input
                      type="text"
                      maxLength={40}
                      value={form.completionDate}
                      onChange={(e) => setForm({ ...form, completionDate: e.target.value })}
                      placeholder="2026-10"
                      className="w-full px-3 py-2 bg-white border border-[#181818]/20 text-sm font-mono-tabular focus:outline-none focus:border-[#FF7138]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Display Order</label>
                    <input
                      type="number"
                      min={0}
                      max={10000}
                      value={form.displayOrder}
                      onChange={(e) =>
                        setForm({ ...form, displayOrder: Number(e.target.value) || 0 })
                      }
                      className="w-full px-3 py-2 bg-white border border-[#181818]/20 text-sm font-mono-tabular focus:outline-none focus:border-[#FF7138]"
                    />
                  </div>
                </div>

                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold mb-1">
                    Live Project URL (Optional)
                  </label>
                  <input
                    type="url"
                    maxLength={2048}
                    value={form.projectUrl}
                    onChange={(e) => setForm({ ...form, projectUrl: e.target.value })}
                    placeholder="https://example.com or Behance / YouTube showcase link"
                    className="w-full px-3 py-2 bg-white border border-[#181818]/20 text-sm focus:outline-none focus:border-[#FF7138]"
                  />
                </div>
              </div>

              {/* Project Deliverable File Upload */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold">
                    Project Deliverable File Upload
                  </label>
                  <span className="text-[11px] font-mono-tabular text-[#181818]/55">
                    ZIP, PDF, Figma, HTML, Video, Images · Max 25 MB
                  </span>
                </div>

                {form.projectFileUrl ? (
                  <div className="p-4 bg-white border border-[#181818]/20 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 bg-[#181818] text-[#FF7138] flex items-center justify-center shrink-0">
                          <FileArchive className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-bold truncate">
                            {form.projectFileName || 'Uploaded Project File'}
                          </div>
                          <div className="text-xs text-[#181818]/60 font-mono-tabular">
                            {form.projectFileSize ? formatBytes(form.projectFileSize) : 'File ready'}
                            {form.projectFileMimeType ? ` · ${form.projectFileMimeType}` : ''}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            void downloadProjectFile(
                              form.projectFileUrl || '',
                              form.projectFileName
                            ).catch((err) =>
                              setFileUploadError(
                                formatUploadErrorMessage(err, 'Could not download file.')
                              )
                            )
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#181818]/20 text-xs font-semibold hover:border-[#181818] cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Download
                        </button>
                        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#181818] text-[#F5F0E8] text-xs font-semibold hover:bg-[#FF7138] hover:text-[#181818] transition-colors cursor-pointer">
                          <Upload className="w-3.5 h-3.5" />
                          {uploadingFile ? `Uploading ${fileUploadProgress}%` : 'Replace'}
                          <input
                            type="file"
                            disabled={uploadingFile}
                            onChange={(e) => {
                              void handleProjectFileSelected(e.target.files?.[0]);
                              e.target.value = '';
                            }}
                            className="hidden"
                          />
                        </label>
                        <button
                          type="button"
                          aria-label="Remove uploaded project file"
                          onClick={() => {
                            setFileUploadError(null);
                            setForm((prev) => ({
                              ...prev,
                              projectFileUrl: '',
                              projectFileName: '',
                              projectFileSize: 0,
                              projectFileMimeType: '',
                            }));
                          }}
                          className="p-1.5 border border-[#181818]/15 text-red-700 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {uploadingFile && (
                      <div className="w-full h-1.5 bg-[#181818]/10 overflow-hidden">
                        <div
                          className="h-full bg-[#FF7138] transition-all duration-150"
                          style={{ width: `${fileUploadProgress}%` }}
                        />
                      </div>
                    )}
                  </div>
                ) : (
                  <label
                    onDragOver={(e) => {
                      e.preventDefault();
                      setFileDragOver(true);
                    }}
                    onDragLeave={() => setFileDragOver(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setFileDragOver(false);
                      void handleProjectFileSelected(e.dataTransfer.files?.[0]);
                    }}
                    className={`flex flex-col gap-3 p-4 border-2 border-dashed transition-colors cursor-pointer ${
                      fileDragOver
                        ? 'border-[#FF7138] bg-[#FF7138]/10'
                        : 'border-[#181818]/20 bg-white hover:border-[#FF7138]'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-[#F5F0E8] border border-[#181818]/15 flex items-center justify-center shrink-0">
                          <Upload className="w-4 h-4 text-[#FF7138]" />
                        </div>
                        <div>
                          <div className="text-xs font-bold text-[#181818]">
                            {uploadingFile
                              ? `Uploading Project File... ${fileUploadProgress}%`
                              : 'Drop your project file here, or click to browse'}
                          </div>
                          <div className="text-[11px] text-[#181818]/60">
                            Upload ZIP archive, PDF case study, design source, HTML bundle, or media
                          </div>
                        </div>
                      </div>
                      <span className="px-4 py-2 bg-[#FF7138] text-[#181818] text-xs font-bold shrink-0">
                        {uploadingFile ? `${fileUploadProgress}%` : 'Upload Project File'}
                      </span>
                      <input
                        type="file"
                        disabled={uploadingFile}
                        onChange={(e) => {
                          void handleProjectFileSelected(e.target.files?.[0]);
                          e.target.value = '';
                        }}
                        className="hidden"
                      />
                    </div>
                    {uploadingFile && (
                      <div className="w-full h-1.5 bg-[#181818]/10 overflow-hidden">
                        <div
                          className="h-full bg-[#FF7138] transition-all duration-150"
                          style={{ width: `${fileUploadProgress}%` }}
                        />
                      </div>
                    )}
                  </label>
                )}

                {fileUploadError && (
                  <p className="mt-2 p-2.5 bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
                    {fileUploadError}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Detailed Description *</label>
                <textarea
                  rows={4}
                  maxLength={5000}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Describe the client challenge, creative strategy, technical execution, and measurable results..."
                  className="w-full px-3 py-2 bg-white border border-[#181818]/20 text-sm focus:outline-none focus:border-[#FF7138]"
                />
              </div>

              {/* Technologies */}
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Technologies & Deliverables ({form.technologies.length}/20)
                </label>
                <div className="flex gap-2 mb-2">
                  <input
                    type="text"
                    value={techInput}
                    onChange={(e) => setTechInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddTech();
                      }
                    }}
                    placeholder="Type technology (e.g., React, Figma, Brand Guidelines) and press Enter"
                    className="flex-1 px-3 py-2 bg-white border border-[#181818]/20 text-sm focus:outline-none focus:border-[#FF7138]"
                  />
                  <button
                    type="button"
                    onClick={handleAddTech}
                    className="px-4 py-2 bg-[#181818] text-[#F5F0E8] text-xs font-bold cursor-pointer"
                  >
                    Add
                  </button>
                </div>
                {form.technologies.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {form.technologies.map((tech, idx) => (
                      <span
                        key={`${tech}-${idx}`}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white border border-[#181818]/15 text-xs font-medium"
                      >
                        {tech}
                        <button
                          type="button"
                          onClick={() =>
                            setForm((prev) => ({
                              ...prev,
                              technologies: prev.technologies.filter((_, i) => i !== idx),
                            }))
                          }
                          className="text-[#181818]/50 hover:text-red-600 cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Custom Project Thumbnail + Multi-Image Gallery */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-3 border-t border-[#181818]/12">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-semibold">Custom Project Thumbnail</label>
                    {form.thumbnailUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          setForm((prev) => ({ ...prev, thumbnailUrl: '' }));
                          setCustomThumbUrlInput('');
                        }}
                        className="text-[11px] font-semibold text-red-700 hover:underline cursor-pointer"
                      >
                        Remove
                      </button>
                    )}
                  </div>

                  {/* Drag-and-drop & preview box */}
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setThumbDragOver(true);
                    }}
                    onDragLeave={() => setThumbDragOver(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setThumbDragOver(false);
                      void handleDirectThumbnailUpload(e.dataTransfer.files?.[0]);
                    }}
                    className={`relative aspect-[4/3] bg-[#181818] overflow-hidden border-2 transition-colors ${
                      thumbDragOver ? 'border-[#FF7138]' : 'border-[#181818]/15'
                    }`}
                  >
                    <SafeImage
                      src={form.thumbnailUrl}
                      alt="Project thumbnail preview"
                      fallbackTitle="Drop or Upload Thumbnail"
                      className="w-full h-full object-cover"
                    />
                    {uploadingThumb && (
                      <div className="absolute inset-0 bg-[#181818]/80 flex flex-col items-center justify-center gap-2 px-4 text-[#F5F0E8]">
                        <span className="text-xs font-bold">
                          Uploading Thumbnail... {thumbProgress}%
                        </span>
                        <div className="w-full h-1.5 bg-[#F5F0E8]/20 overflow-hidden">
                          <div
                            className="h-full bg-[#FF7138] transition-all duration-150"
                            style={{ width: `${thumbProgress}%` }}
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Direct 1-click upload + Library picker */}
                  <div className="grid grid-cols-2 gap-2">
                    <label className="py-2 px-2.5 bg-[#FF7138] text-[#181818] text-xs font-bold hover:bg-[#ff8554] transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      {uploadingThumb ? `${thumbProgress}%` : 'Upload Media'}
                      <input
                        type="file"
                        accept="image/*,video/*"
                        disabled={uploadingThumb}
                        onChange={(e) => {
                          void handleDirectThumbnailUpload(e.target.files?.[0]);
                          e.target.value = '';
                        }}
                        className="hidden"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => setPickerTarget('thumbnail')}
                      className="py-2 px-2.5 border border-[#181818] text-xs font-bold hover:bg-[#181818] hover:text-[#F5F0E8] transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <ImagePlus className="w-3.5 h-3.5" />
                      Library
                    </button>
                  </div>

                  {/* Direct custom URL input */}
                  <div className="flex items-center gap-1.5">
                    <div className="relative flex-1">
                      <Link2 className="w-3.5 h-3.5 text-[#181818]/45 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={customThumbUrlInput}
                        onChange={(e) => {
                          const val = e.target.value;
                          setCustomThumbUrlInput(val);
                          setForm((prev) => ({ ...prev, thumbnailUrl: val.trim() }));
                        }}
                        placeholder="Paste custom thumbnail URL..."
                        className="w-full pl-8 pr-2.5 py-1.5 bg-white border border-[#181818]/20 text-[11px] focus:outline-none focus:border-[#FF7138]"
                      />
                    </div>
                  </div>

                  {thumbError && (
                    <p className="p-2 bg-red-50 border border-red-200 text-[11px] font-semibold text-red-700">
                      {thumbError}
                    </p>
                  )}
                </div>

                <div className="md:col-span-2">
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-xs font-semibold">
                      Project Gallery Images ({form.images.length}/15)
                    </label>
                    <button
                      type="button"
                      onClick={() => setPickerTarget('gallery')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#181818] text-[#F5F0E8] text-xs font-bold hover:bg-[#FF7138] hover:text-[#181818] transition-colors cursor-pointer"
                    >
                      <ImagePlus className="w-3.5 h-3.5" />
                      Add Image
                    </button>
                  </div>

                  {form.images.length === 0 ? (
                    <div className="h-36 border border-dashed border-[#181818]/25 flex items-center justify-center text-xs text-[#181818]/55">
                      Add multiple showcase images for the project lightbox gallery.
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {form.images.map((url, idx) => {
                        const isCurrentThumb = form.thumbnailUrl === url;
                        return (
                          <div
                            key={`${url}-${idx}`}
                            className={`relative group aspect-[4/3] bg-[#181818] border overflow-hidden ${
                              isCurrentThumb ? 'border-[#FF7138] ring-1 ring-[#FF7138]' : 'border-[#181818]/15'
                            }`}
                          >
                            <SafeImage
                              src={url}
                              alt={`Gallery ${idx + 1}`}
                              className="w-full h-full object-cover"
                            />
                            <button
                              type="button"
                              aria-label="Remove gallery image"
                              onClick={() =>
                                setForm((prev) => ({
                                  ...prev,
                                  images: prev.images.filter((_, i) => i !== idx),
                                }))
                              }
                              className="absolute top-1 right-1 w-6 h-6 bg-[#181818]/85 text-[#F5F0E8] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setForm((prev) => ({ ...prev, thumbnailUrl: url }));
                                setCustomThumbUrlInput(url);
                              }}
                              className={`absolute bottom-1 left-1 right-1 py-1 text-[10px] font-bold text-center transition-opacity cursor-pointer ${
                                isCurrentThumb
                                  ? 'bg-[#FF7138] text-[#181818] opacity-100'
                                  : 'bg-[#181818]/85 text-[#F5F0E8] opacity-0 group-hover:opacity-100'
                              }`}
                            >
                              {isCurrentThumb ? 'Active Thumbnail' : 'Set as Thumbnail'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Featured Checkbox */}
              <label className="inline-flex items-center gap-2.5 text-xs font-semibold cursor-pointer pt-2">
                <input
                  type="checkbox"
                  checked={form.featured}
                  onChange={(e) => setForm({ ...form, featured: e.target.checked })}
                  className="w-4 h-4 accent-[#FF7138]"
                />
                Feature this project at the top of the public portfolio & homepage
              </label>
            </div>

            {/* Footer Action Buttons */}
            <div className="px-6 py-4 border-t border-[#181818]/12 bg-white flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-[#181818]/70 hover:text-[#181818] cursor-pointer"
              >
                Cancel
              </button>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSave('draft')}
                  className="px-4 py-2.5 border border-[#181818] text-xs font-bold hover:bg-[#181818] hover:text-[#F5F0E8] transition-colors disabled:opacity-50 cursor-pointer"
                >
                  Save as Draft
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSave('published')}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-[#FF7138] text-[#181818] text-xs font-bold hover:bg-[#ff8554] transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  {saving ? 'Saving...' : 'Publish Project'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
