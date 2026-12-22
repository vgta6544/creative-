import { ArrowRight, BarChart3, FolderKanban, Globe, Inbox, Layers } from 'lucide-react';
import { useCmsData } from '../../context/CmsDataContext';

export type AdminTab =
  | 'overview'
  | 'projects'
  | 'services'
  | 'content'
  | 'inquiries'
  | 'reports'
  | 'media'
  | 'team';

interface AdminOverviewProps {
  onNavigateTab: (tab: AdminTab) => void;
  onPreviewWebsite: () => void;
}

export function AdminOverview({
  onNavigateTab,
  onPreviewWebsite,
}: AdminOverviewProps) {
  const {
    allProjects,
    allServices,
    inquiries,
    activityLogs,
    mediaItems,
    allTestimonials,
    hasUnpublishedSettingsChanges,
  } = useCmsData();

  const publishedProjects = allProjects.filter((p) => p.status === 'published').length;
  const draftProjects = allProjects.filter((p) => p.status === 'draft').length;
  const publishedServices = allServices.filter((s) => s.published).length;
  const pendingInquiries = inquiries.filter(
    (i) => i.status === 'New' || i.status === 'Pending'
  ).length;

  const metrics = [
    {
      label: 'Total Projects',
      value: allProjects.length,
      sub: `${publishedProjects} published · ${draftProjects} draft`,
      tab: 'projects' as AdminTab,
    },
    {
      label: 'Published Projects',
      value: publishedProjects,
      sub: 'Live on public portfolio',
      tab: 'projects' as AdminTab,
    },
    {
      label: 'Draft Projects',
      value: draftProjects,
      sub: 'Saved awaiting publish',
      tab: 'projects' as AdminTab,
    },
    {
      label: 'Total Services',
      value: allServices.length,
      sub: `${publishedServices} active on site`,
      tab: 'services' as AdminTab,
    },
    {
      label: 'Total Client Inquiries',
      value: inquiries.length,
      sub: 'All incoming leads',
      tab: 'inquiries' as AdminTab,
    },
    {
      label: 'Pending Inquiries',
      value: pendingInquiries,
      sub: 'New & pending review',
      tab: 'inquiries' as AdminTab,
      highlight: pendingInquiries > 0,
    },
  ];

  return (
    <div className="space-y-8">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#FF7138] mb-1">Studio Operations</p>
          <h1 className="font-display text-3xl font-extrabold tracking-tight">
            Admin Overview
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {hasUnpublishedSettingsChanges && (
            <span className="text-xs font-semibold text-[#FF7138]">
              Unpublished homepage draft changes
            </span>
          )}
          <button
            type="button"
            onClick={() => onNavigateTab('reports')}
            className="inline-flex items-center gap-2 px-4 py-2 border border-[#181818] text-xs font-bold hover:bg-[#181818] hover:text-[#F5F0E8] transition-colors cursor-pointer"
          >
            <BarChart3 className="w-3.5 h-3.5" />
            View Reports
          </button>
          <button
            type="button"
            onClick={onPreviewWebsite}
            className="inline-flex items-center gap-2 px-4 py-2 border border-[#181818] text-xs font-bold hover:bg-[#181818] hover:text-[#F5F0E8] transition-colors cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5" />
            Preview Draft Site
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('projects')}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#FF7138] text-[#181818] text-xs font-bold hover:bg-[#ff8554] transition-colors cursor-pointer"
          >
            Add Project
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {metrics.map((m) => (
          <button
            key={m.label}
            type="button"
            onClick={() => onNavigateTab(m.tab)}
            className={`text-left p-6 border transition-colors cursor-pointer ${
              m.highlight
                ? 'bg-[#181818] text-[#F5F0E8] border-[#181818]'
                : 'bg-white border-[#181818]/12 hover:border-[#FF7138]'
            }`}
          >
            <div
              className={`text-xs font-semibold mb-2 ${
                m.highlight ? 'text-[#FF7138]' : 'text-[#181818]/65'
              }`}
            >
              {m.label}
            </div>
            <div className="font-display font-mono-tabular text-4xl font-extrabold tracking-tight">
              {m.value}
            </div>
            <div
              className={`mt-2 text-xs ${
                m.highlight ? 'text-[#F5F0E8]/70' : 'text-[#181818]/55'
              }`}
            >
              {m.sub}
            </div>
          </button>
        ))}
      </div>

      {/* Lower Split: Recent Activities + Quick Workspace Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Recent Activities */}
        <div className="lg:col-span-7 bg-white border border-[#181818]/12">
          <div className="px-6 py-4 border-b border-[#181818]/10 flex items-center justify-between">
            <h2 className="font-display text-base font-bold">Recent Activities</h2>
            <span className="font-mono-tabular text-xs text-[#181818]/55">
              Last {activityLogs.length} events
            </span>
          </div>

          {activityLogs.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#181818]/55">
              Actions taken in the CMS (publishing projects, updating services, handling inquiries)
              appear here in real time.
            </div>
          ) : (
            <div className="divide-y divide-[#181818]/10">
              {activityLogs.slice(0, 10).map((log) => (
                <div
                  key={log.id}
                  className="px-6 py-3.5 flex items-center justify-between gap-4 text-xs"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="font-semibold text-[#181818] truncate">
                      {log.action} — <span className="text-[#FF7138]">{log.entityTitle}</span>
                    </div>
                    <div className="text-[#181818]/55 truncate">
                      {log.entityType} · {log.actorEmail}
                    </div>
                  </div>
                  <div className="font-mono-tabular text-[11px] text-[#181818]/50 shrink-0">
                    {log.createdAt?.toDate
                      ? log.createdAt.toDate().toLocaleString([], {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                      : 'Just now'}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Latest Client Inquiries & Asset Summary */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white border border-[#181818]/12">
            <div className="px-6 py-4 border-b border-[#181818]/10 flex items-center justify-between">
              <h2 className="font-display text-base font-bold">Latest Inquiries</h2>
              <button
                type="button"
                onClick={() => onNavigateTab('inquiries')}
                className="text-xs font-semibold text-[#FF7138] hover:underline cursor-pointer"
              >
                View All
              </button>
            </div>
            {inquiries.length === 0 ? (
              <div className="p-6 text-xs text-[#181818]/60">
                No visitor inquiries submitted yet.
              </div>
            ) : (
              <div className="divide-y divide-[#181818]/10">
                {inquiries.slice(0, 4).map((inq) => (
                  <button
                    key={inq.id}
                    type="button"
                    onClick={() => onNavigateTab('inquiries')}
                    className="w-full text-left px-6 py-3.5 hover:bg-[#F5F0E8]/60 transition-colors flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">{inq.clientName}</div>
                      <div className="text-[11px] text-[#181818]/60 truncate">
                        {inq.selectedService} · {inq.clientEmail}
                      </div>
                    </div>
                    <span className="text-[11px] font-semibold text-[#FF7138] shrink-0">
                      {inq.status}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white border border-[#181818]/12 p-6 space-y-4">
            <h2 className="font-display text-base font-bold">Quick Shortcuts</h2>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <button
                type="button"
                onClick={() => onNavigateTab('projects')}
                className="p-3 border border-[#181818]/15 hover:border-[#FF7138] text-left font-semibold flex items-center gap-2 cursor-pointer"
              >
                <FolderKanban className="w-4 h-4 text-[#FF7138]" />
                Portfolio ({allProjects.length})
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('services')}
                className="p-3 border border-[#181818]/15 hover:border-[#FF7138] text-left font-semibold flex items-center gap-2 cursor-pointer"
              >
                <Layers className="w-4 h-4 text-[#FF7138]" />
                Services ({allServices.length})
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('inquiries')}
                className="p-3 border border-[#181818]/15 hover:border-[#FF7138] text-left font-semibold flex items-center gap-2 cursor-pointer"
              >
                <Inbox className="w-4 h-4 text-[#FF7138]" />
                Inquiries ({inquiries.length})
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('reports')}
                className="p-3 border border-[#181818]/15 hover:border-[#FF7138] text-left font-semibold flex items-center gap-2 cursor-pointer"
              >
                <BarChart3 className="w-4 h-4 text-[#FF7138]" />
                Reports & Analytics
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('media')}
                className="p-3 border border-[#181818]/15 hover:border-[#FF7138] text-left font-semibold flex items-center gap-2 cursor-pointer"
              >
                <Globe className="w-4 h-4 text-[#FF7138]" />
                Media ({mediaItems.length}) · Proof ({allTestimonials.length})
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
