import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronLeft, ChevronRight, Download, ExternalLink, FileArchive, X } from 'lucide-react';
import { ProjectItem } from '../../types/cms';
import { downloadProjectFile, formatUploadErrorMessage } from '../../lib/storageUpload';
import { formatBytes } from '../../lib/validation';
import { SafeImage } from '../common/SafeImage';

interface ProjectLightboxProps {
  project: ProjectItem | null;
  onClose: () => void;
  onInquireProject: (project: ProjectItem) => void;
}

export function ProjectLightbox({
  project,
  onClose,
  onInquireProject,
}: ProjectLightboxProps) {
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [downloadingFile, setDownloadingFile] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  useEffect(() => {
    setActiveImageIndex(0);
    setDownloadingFile(false);
    setDownloadError(null);
  }, [project?.id]);

  useEffect(() => {
    if (!project) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [project, onClose]);

  const gallery = project
    ? project.images && project.images.length > 0
      ? project.images
      : project.thumbnailUrl
      ? [project.thumbnailUrl]
      : []
    : [];

  const activeSrc = project ? gallery[activeImageIndex] || project.thumbnailUrl : '';

  return (
    <AnimatePresence>
      {project && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          className="fixed inset-0 z-[70] bg-[#07070B]/92 backdrop-blur-md flex items-center justify-center p-4 sm:p-8 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label={project.title}
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 40, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.97 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="w-full max-w-5xl bg-[#0D0E16] text-[#F5F0E8] border border-[#F5F0E8]/15 shadow-[0_24px_90px_rgba(0,0,0,0.65)] overflow-hidden my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Top bar */}
            <div className="px-6 py-4 border-b border-[#F5F0E8]/12 flex items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#F5F0E8]/75 font-medium">
                <span className="text-[#22D3EE] font-semibold">{project.category}</span>
                {project.clientName && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{project.clientName}</span>
                  </>
                )}
                {project.completionDate && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">{project.completionDate}</span>
                  </>
                )}
              </div>
              <motion.button
                whileHover={{ rotate: 90 }}
                whileTap={{ scale: 0.92 }}
                type="button"
                onClick={onClose}
                aria-label="Close project details"
                className="w-10 h-10 flex items-center justify-center border border-[#F5F0E8]/20 hover:bg-[#FF7138] hover:text-[#07070B] hover:border-[#FF7138] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </motion.button>
            </div>

            {/* Media Viewer */}
            <div className="relative bg-[#07070B] aspect-[16/9] overflow-hidden">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeSrc}
                  initial={{ opacity: 0, scale: 1.06, clipPath: 'inset(8% 0% 8% 0%)' }}
                  animate={{ opacity: 1, scale: 1, clipPath: 'inset(0% 0% 0% 0%)' }}
                  exit={{ opacity: 0, scale: 0.98 }}
                  transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
                  className="w-full h-full"
                >
                  <SafeImage
                    src={activeSrc}
                    alt={project.title}
                    fallbackTitle={project.title}
                    className="w-full h-full object-cover"
                  />
                </motion.div>
              </AnimatePresence>

              {gallery.length > 1 && (
                <>
                  <motion.button
                    whileTap={{ scale: 0.9 }}
                    type="button"
                    aria-label="Previous media"
                    onClick={() =>
                      setActiveImageIndex((prev) => (prev - 1 + gallery.length) % gallery.length)
                    }
                    className="absolute left-4 top-1/2 -translate-y-1/2 w-10 h-10 bg-[#07070B]/85 border border-[#F5F0E8]/20 text-[#F5F0E8] flex items-center justify-center hover:bg-[#FF7138] hover:text-[#07070B] transition-colors cursor-pointer"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </motion.button>
                  <motion.button
                    whileTap={{ scale: 0.9 }}
                    type="button"
                    aria-label="Next media"
                    onClick={() => setActiveImageIndex((prev) => (prev + 1) % gallery.length)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 w-10 h-10 bg-[#07070B]/85 border border-[#F5F0E8]/20 text-[#F5F0E8] flex items-center justify-center hover:bg-[#FF7138] hover:text-[#07070B] transition-colors cursor-pointer"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </motion.button>
                </>
              )}
            </div>

            {/* Gallery Thumbnails */}
            {gallery.length > 1 && (
              <div className="px-6 py-3 bg-[#07070B]/80 border-b border-[#F5F0E8]/12 flex items-center gap-3 overflow-x-auto">
                {gallery.map((imgUrl, idx) => (
                  <button
                    key={`${imgUrl}-${idx}`}
                    type="button"
                    onClick={() => setActiveImageIndex(idx)}
                    className={`w-20 h-14 overflow-hidden border-2 shrink-0 cursor-pointer transition-all ${
                      idx === activeImageIndex
                        ? 'border-[#FF7138] opacity-100 scale-105'
                        : 'border-transparent opacity-60 hover:opacity-100'
                    }`}
                  >
                    <SafeImage
                      src={imgUrl}
                      alt={`${project.title} frame ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}

            {/* Case Study Details */}
            <div className="p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-3 gap-8">
              <div className="lg:col-span-2 space-y-4">
                <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#F5F0E8]">
                  {project.title}
                </h2>
                <p className="text-[15px] leading-relaxed text-[#F5F0E8]/80 whitespace-pre-line">
                  {project.description}
                </p>
              </div>

              <div className="space-y-6 border-t lg:border-t-0 lg:border-l border-[#F5F0E8]/12 pt-6 lg:pt-0 lg:pl-6">
                {project.technologies.length > 0 && (
                  <div>
                    <h3 className="text-xs font-semibold text-[#22D3EE] mb-2">
                      Tools & Deliverables
                    </h3>
                    <p className="text-sm font-medium text-[#F5F0E8]">
                      {project.technologies.join(' · ')}
                    </p>
                  </div>
                )}

                {project.projectFileUrl && (
                  <div className="p-3.5 border border-[#F5F0E8]/15 bg-[#07070B]/75 space-y-2">
                    <div className="flex items-center gap-2.5">
                      <FileArchive className="w-4 h-4 text-[#FF7138] shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate">
                          {project.projectFileName || 'Project Package'}
                        </div>
                        {project.projectFileSize ? (
                          <div className="text-[11px] font-mono-tabular text-[#F5F0E8]/60">
                            {formatBytes(project.projectFileSize)}
                          </div>
                        ) : null}
                      </div>
                    </div>
                  </div>
                )}

                <div className="flex flex-col gap-3">
                  {project.projectUrl && (
                    <a
                      href={project.projectUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#22D3EE] text-[#07070B] text-sm font-bold hover:bg-[#67E8F9] transition-colors"
                    >
                      <ExternalLink className="w-4 h-4" />
                      Visit Live Project
                    </a>
                  )}

                  {project.projectFileUrl && (
                    <button
                      type="button"
                      disabled={downloadingFile}
                      onClick={async () => {
                        if (!project.projectFileUrl) return;
                        setDownloadError(null);
                        setDownloadingFile(true);
                        try {
                          await downloadProjectFile(
                            project.projectFileUrl,
                            project.projectFileName || `${project.title}-file`
                          );
                        } catch (err) {
                          setDownloadError(
                            formatUploadErrorMessage(err, 'Could not download project file.')
                          );
                        } finally {
                          setDownloadingFile(false);
                        }
                      }}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#FF7138] text-[#07070B] text-sm font-bold hover:bg-[#ff8554] transition-colors disabled:opacity-60 cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      {downloadingFile ? 'Preparing Download...' : 'Download Project File'}
                    </button>
                  )}

                  {downloadError && (
                    <p className="text-xs font-semibold text-red-300 bg-red-950/60 border border-red-800/60 px-3 py-2">
                      {downloadError}
                    </p>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onInquireProject(project);
                    }}
                    className="inline-flex items-center justify-center px-4 py-2.5 border border-[#F5F0E8]/30 text-[#F5F0E8] text-sm font-semibold hover:bg-[#F5F0E8] hover:text-[#07070B] transition-colors cursor-pointer"
                  >
                    Request Similar Project
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
