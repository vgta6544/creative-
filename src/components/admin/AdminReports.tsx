import { useMemo, useState } from 'react';
import { BarChart3, Download, Printer } from 'lucide-react';
import { useCmsData } from '../../context/CmsDataContext';
import { formatBytes } from '../../lib/validation';
import { INQUIRY_STATUSES, InquiryStatus, PROJECT_CATEGORIES } from '../../types/cms';

type ReportPeriod = 'all' | '30d' | '7d';

function getDateCutoffMs(period: ReportPeriod): number {
  if (period === 'all') return 0;
  const days = period === '7d' ? 7 : 30;
  return Date.now() - days * 24 * 60 * 60 * 1000;
}

function escapeCsvCell(val: string | number | undefined): string {
  const s = String(val ?? '');
  return `"${s.replace(/"/g, '""')}"`;
}

export function AdminReports() {
  const { inquiries, allProjects, allServices, mediaItems, activityLogs } = useCmsData();
  const [period, setPeriod] = useState<ReportPeriod>('all');

  const cutoffMs = getDateCutoffMs(period);

  const periodInquiries = useMemo(() => {
    if (cutoffMs === 0) return inquiries;
    return inquiries.filter((inq) => {
      const ms = inq.createdAt?.toDate ? inq.createdAt.toDate().getTime() : Date.now();
      return ms >= cutoffMs;
    });
  }, [inquiries, cutoffMs]);

  const periodLogs = useMemo(() => {
    if (cutoffMs === 0) return activityLogs;
    return activityLogs.filter((log) => {
      const ms = log.createdAt?.toDate ? log.createdAt.toDate().getTime() : Date.now();
      return ms >= cutoffMs;
    });
  }, [activityLogs, cutoffMs]);

  const summary = useMemo(() => {
    const total = periodInquiries.length;
    const completed = periodInquiries.filter((i) => i.status === 'Completed').length;
    const active = periodInquiries.filter(
      (i) => i.status === 'New' || i.status === 'Pending' || i.status === 'In Progress'
    ).length;
    const replied = periodInquiries.filter((i) => (i.replyCount || 0) > 0 || Boolean(i.lastResponse)).length;

    const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;
    const responseCoverage = total > 0 ? Math.round((replied / total) * 100) : 0;

    const publishedProjects = allProjects.filter((p) => p.status === 'published').length;
    const draftProjects = allProjects.filter((p) => p.status === 'draft').length;
    const totalMediaBytes = mediaItems.reduce((acc, m) => acc + (m.sizeBytes || 0), 0);
    const totalDeliverableBytes = allProjects.reduce(
      (acc, p) => acc + (p.projectFileSize || 0),
      0
    );

    return {
      total,
      completed,
      active,
      replied,
      completionRate,
      responseCoverage,
      publishedProjects,
      draftProjects,
      totalStorageBytes: totalMediaBytes + totalDeliverableBytes,
    };
  }, [periodInquiries, allProjects, mediaItems]);

  const statusBreakdown = useMemo(() => {
    const total = Math.max(1, periodInquiries.length);
    return INQUIRY_STATUSES.map((status) => {
      const count = periodInquiries.filter((i) => i.status === status).length;
      return {
        status,
        count,
        pct: Math.round((count / total) * 100),
      };
    });
  }, [periodInquiries]);

  const serviceBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    periodInquiries.forEach((inq) => {
      const key = inq.selectedService || 'Unspecified';
      map.set(key, (map.get(key) || 0) + 1);
    });
    const maxCount = Math.max(1, ...Array.from(map.values()));
    return Array.from(map.entries())
      .map(([service, count]) => ({
        service,
        count,
        pct: Math.round((count / maxCount) * 100),
      }))
      .sort((a, b) => b.count - a.count);
  }, [periodInquiries]);

  const budgetBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    periodInquiries.forEach((inq) => {
      const key = inq.budget || 'Not specified';
      map.set(key, (map.get(key) || 0) + 1);
    });
    const maxCount = Math.max(1, ...Array.from(map.values()));
    return Array.from(map.entries())
      .map(([tier, count]) => ({
        tier,
        count,
        pct: Math.round((count / maxCount) * 100),
      }))
      .sort((a, b) => b.count - a.count);
  }, [periodInquiries]);

  const portfolioCategoryCoverage = useMemo(() => {
    return PROJECT_CATEGORIES.map((category) => {
      const matching = allProjects.filter((p) => p.category === category);
      return {
        category,
        published: matching.filter((p) => p.status === 'published').length,
        draft: matching.filter((p) => p.status === 'draft').length,
      };
    });
  }, [allProjects]);

  const handleExportCsv = () => {
    const headers = [
      'Inquiry ID',
      'Received Date',
      'Client Name',
      'Client Email',
      'Company',
      'Selected Service',
      'Budget',
      'Status',
      'Reply Count',
      'Last Response',
      'Project Brief',
    ];
    const rows = periodInquiries.map((inq) => [
      escapeCsvCell(inq.id),
      escapeCsvCell(
        inq.createdAt?.toDate ? inq.createdAt.toDate().toISOString() : ''
      ),
      escapeCsvCell(inq.clientName),
      escapeCsvCell(inq.clientEmail),
      escapeCsvCell(inq.company),
      escapeCsvCell(inq.selectedService),
      escapeCsvCell(inq.budget),
      escapeCsvCell(inq.status),
      escapeCsvCell(inq.replyCount || 0),
      escapeCsvCell(inq.lastResponse || ''),
      escapeCsvCell(inq.description),
    ]);
    const csv = [headers.map(escapeCsvCell).join(','), ...rows.map((r) => r.join(','))].join(
      '\n'
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `zohair-studio-report-${period}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const statusBarColor = (st: InquiryStatus) => {
    switch (st) {
      case 'New':
        return 'bg-[#FF7138]';
      case 'Pending':
        return 'bg-amber-500';
      case 'In Progress':
        return 'bg-sky-600';
      case 'Completed':
        return 'bg-emerald-600';
      case 'Rejected':
        return 'bg-red-600';
    }
  };

  return (
    <div className="space-y-8">
      {/* Header + Controls */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 print:hidden">
        <div>
          <p className="text-xs font-semibold text-[#FF7138] mb-1">Studio Reporting</p>
          <h1 className="font-display text-3xl font-extrabold tracking-tight">
            Reports & Analytics
          </h1>
          <p className="text-xs text-[#181818]/65 mt-1">
            Live metrics calculated directly from Firestore inquiries, projects, services, and media assets.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex border border-[#181818]/15 bg-white">
            {(
              [
                { id: 'all', label: 'All Time' },
                { id: '30d', label: 'Last 30 Days' },
                { id: '7d', label: 'Last 7 Days' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPeriod(opt.id)}
                className={`px-3.5 py-2 text-xs font-bold cursor-pointer transition-colors ${
                  period === opt.id
                    ? 'bg-[#181818] text-[#F5F0E8]'
                    : 'text-[#181818]/70 hover:text-[#181818]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#FF7138] text-[#181818] text-xs font-bold hover:bg-[#ff8554] transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-2 border border-[#181818] text-xs font-bold hover:bg-[#181818] hover:text-[#F5F0E8] transition-colors cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Print Report
          </button>
        </div>
      </div>

      {/* Print Header */}
      <div className="hidden print:block border-b border-[#181818] pb-4">
        <h1 className="font-display text-2xl font-extrabold">
          Zohair — Kre-Zoher Creative Boost Report ({period.toUpperCase()})
        </h1>
        <p className="text-xs text-[#181818]/70">
          Generated on {new Date().toLocaleString()}
        </p>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white border border-[#181818]/12 p-5 space-y-1">
          <div className="text-xs font-semibold text-[#181818]/60">Total Leads</div>
          <div className="font-display font-mono-tabular text-3xl font-extrabold">
            {summary.total}
          </div>
          <div className="text-[11px] text-[#181818]/55">{summary.active} open in pipeline</div>
        </div>

        <div className="bg-white border border-[#181818]/12 p-5 space-y-1">
          <div className="text-xs font-semibold text-[#181818]/60">Completion Rate</div>
          <div className="font-display font-mono-tabular text-3xl font-extrabold text-emerald-700">
            {summary.completionRate}%
          </div>
          <div className="text-[11px] text-[#181818]/55">
            {summary.completed} completed projects
          </div>
        </div>

        <div className="bg-white border border-[#181818]/12 p-5 space-y-1">
          <div className="text-xs font-semibold text-[#181818]/60">Reply Coverage</div>
          <div className="font-display font-mono-tabular text-3xl font-extrabold text-[#FF7138]">
            {summary.responseCoverage}%
          </div>
          <div className="text-[11px] text-[#181818]/55">
            {summary.replied} client inquiries replied
          </div>
        </div>

        <div className="bg-white border border-[#181818]/12 p-5 space-y-1">
          <div className="text-xs font-semibold text-[#181818]/60">Portfolio Works</div>
          <div className="font-display font-mono-tabular text-3xl font-extrabold">
            {summary.publishedProjects}
          </div>
          <div className="text-[11px] text-[#181818]/55">
            {summary.draftProjects} drafts · {allServices.filter((s) => s.published).length} services
          </div>
        </div>

        <div className="bg-white border border-[#181818]/12 p-5 space-y-1">
          <div className="text-xs font-semibold text-[#181818]/60">Asset Storage</div>
          <div className="font-display font-mono-tabular text-2xl font-extrabold pt-1">
            {formatBytes(summary.totalStorageBytes)}
          </div>
          <div className="text-[11px] text-[#181818]/55">{mediaItems.length} media assets</div>
        </div>
      </div>

      {/* Charts Split: Pipeline Funnel + Top Services */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Inquiry Pipeline Breakdown */}
        <div className="lg:col-span-6 bg-white border border-[#181818]/12 p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-[#181818]/10 pb-3">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[#FF7138]" />
              <h2 className="font-display text-base font-bold">Inquiry Pipeline Status</h2>
            </div>
            <span className="font-mono-tabular text-xs text-[#181818]/55">
              {periodInquiries.length} inquiries
            </span>
          </div>

          <div className="space-y-4">
            {statusBreakdown.map((item) => (
              <div key={item.status} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span>{item.status}</span>
                  <span className="font-mono-tabular">
                    {item.count} ({item.pct}%)
                  </span>
                </div>
                <div className="h-2.5 bg-[#F5F0E8] overflow-hidden">
                  <div
                    className={`h-full transition-all duration-500 ${statusBarColor(item.status)}`}
                    style={{ width: `${item.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Most Requested Services */}
        <div className="lg:col-span-6 bg-white border border-[#181818]/12 p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-[#181818]/10 pb-3">
            <h2 className="font-display text-base font-bold">Top Requested Services</h2>
            <span className="font-mono-tabular text-xs text-[#181818]/55">
              {serviceBreakdown.length} active
            </span>
          </div>

          {serviceBreakdown.length === 0 ? (
            <p className="text-xs text-[#181818]/60 py-6 text-center">
              No inquiry submissions in this reporting window yet.
            </p>
          ) : (
            <div className="space-y-3.5">
              {serviceBreakdown.map((item) => (
                <div key={item.service} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="truncate pr-3">{item.service}</span>
                    <span className="font-mono-tabular shrink-0">{item.count} leads</span>
                  </div>
                  <div className="h-2 bg-[#F5F0E8] overflow-hidden">
                    <div
                      className="h-full bg-[#181818] transition-all duration-500"
                      style={{ width: `${item.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Lower Split: Budget Tiers + Portfolio Discipline Coverage + Audit */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Budget Distribution */}
        <div className="lg:col-span-4 bg-white border border-[#181818]/12 p-6 space-y-4">
          <h2 className="font-display text-base font-bold border-b border-[#181818]/10 pb-3">
            Budget Tiers
          </h2>
          {budgetBreakdown.length === 0 ? (
            <p className="text-xs text-[#181818]/60 py-4 text-center">
              Budget breakdowns populate once client inquiries arrive.
            </p>
          ) : (
            <div className="space-y-3">
              {budgetBreakdown.map((b) => (
                <div key={b.tier} className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span>{b.tier}</span>
                    <span className="font-mono-tabular text-[#FF7138]">{b.count}</span>
                  </div>
                  <div className="h-1.5 bg-[#F5F0E8] overflow-hidden">
                    <div
                      className="h-full bg-[#FF7138]"
                      style={{ width: `${b.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Portfolio Coverage */}
        <div className="lg:col-span-4 bg-white border border-[#181818]/12 p-6 space-y-4">
          <h2 className="font-display text-base font-bold border-b border-[#181818]/10 pb-3">
            Portfolio Category Coverage
          </h2>
          <div className="space-y-2 text-xs">
            {portfolioCategoryCoverage.map((row) => (
              <div
                key={row.category}
                className="flex items-center justify-between py-1 border-b border-[#181818]/6 last:border-b-0"
              >
                <span className="truncate pr-2 font-medium">{row.category}</span>
                <span className="font-mono-tabular shrink-0 text-[#181818]/75">
                  <strong className="text-[#181818]">{row.published}</strong> pub
                  {row.draft > 0 ? ` · ${row.draft} draft` : ''}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Period CMS Activity Count */}
        <div className="lg:col-span-4 bg-white border border-[#181818]/12 p-6 space-y-4">
          <h2 className="font-display text-base font-bold border-b border-[#181818]/10 pb-3">
            Recent Studio Activity
          </h2>
          {periodLogs.length === 0 ? (
            <p className="text-xs text-[#181818]/60 py-4 text-center">
              No CMS audit events recorded in this period.
            </p>
          ) : (
            <div className="space-y-2.5 text-xs max-h-72 overflow-y-auto pr-1">
              {periodLogs.slice(0, 10).map((log) => (
                <div key={log.id} className="pb-2 border-b border-[#181818]/8 last:border-b-0">
                  <div className="font-semibold truncate">
                    {log.action}: <span className="text-[#FF7138]">{log.entityTitle}</span>
                  </div>
                  <div className="text-[11px] text-[#181818]/55 flex items-center justify-between">
                    <span>{log.entityType}</span>
                    <span className="font-mono-tabular">
                      {log.createdAt?.toDate
                        ? log.createdAt.toDate().toLocaleDateString()
                        : 'Today'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
