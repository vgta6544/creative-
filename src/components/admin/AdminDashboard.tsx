import { useState } from 'react';
import {
  BarChart3,
  ExternalLink,
  Eye,
  FileEdit,
  FolderKanban,
  Image as ImageIcon,
  Inbox,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCmsData } from '../../context/CmsDataContext';
import { AdminOverview, AdminTab } from './AdminOverview';
import { AdminProjects } from './AdminProjects';
import { AdminServices } from './AdminServices';
import { AdminContentEditor } from './AdminContentEditor';
import { AdminInquiries } from './AdminInquiries';
import { AdminReports } from './AdminReports';
import { AdminMediaLibrary } from './AdminMediaLibrary';
import { AdminTeam } from './AdminTeam';

interface AdminDashboardProps {
  onPreviewWebsite: () => void;
  onViewLiveWebsite: () => void;
}

export function AdminDashboard({
  onPreviewWebsite,
  onViewLiveWebsite,
}: AdminDashboardProps) {
  const { user, logout } = useAuth();
  const { inquiries, allProjects } = useCmsData();

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const pendingInquiryCount = inquiries.filter(
    (i) => i.status === 'New' || i.status === 'Pending'
  ).length;
  const draftProjectCount = allProjects.filter((p) => p.status === 'draft').length;

  const navItems: {
    id: AdminTab;
    label: string;
    icon: typeof LayoutDashboard;
    count?: number;
  }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'projects', label: 'Portfolio Projects', icon: FolderKanban, count: draftProjectCount || undefined },
    { id: 'services', label: 'Services', icon: Layers },
    { id: 'content', label: 'Homepage CMS', icon: FileEdit },
    { id: 'inquiries', label: 'Client Inquiries', icon: Inbox, count: pendingInquiryCount || undefined },
    { id: 'reports', label: 'Reports & Analytics', icon: BarChart3 },
    { id: 'media', label: 'Media Library', icon: ImageIcon },
    { id: 'team', label: 'Admin Access', icon: ShieldCheck },
  ];

  const activeLabel = navItems.find((n) => n.id === activeTab)?.label || 'Overview';

  const SidebarContent = (
    <div className="flex flex-col h-full justify-between bg-[#181818] text-[#F5F0E8] p-5">
      <div className="space-y-8">
        <div className="flex items-center justify-between">
          <div>
            <div className="font-display text-lg font-extrabold tracking-tight">
              ZOHAIR CMS
            </div>
            <div className="text-[11px] text-[#FF7138] font-semibold">Kre-Zoher Creative Boost</div>
          </div>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            className="lg:hidden p-1.5 text-[#F5F0E8]/70 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="space-y-1" aria-label="Admin sidebar navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileNavOpen(false);
                }}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#FF7138] text-[#181818]'
                    : 'text-[#F5F0E8]/75 hover:bg-[#F5F0E8]/8 hover:text-[#F5F0E8]'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.count !== undefined && (
                  <span
                    className={`font-mono-tabular text-[11px] font-bold ${
                      active ? 'text-[#181818]' : 'text-[#FF7138]'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="pt-5 border-t border-[#F5F0E8]/12 space-y-3">
        <div className="text-xs">
          <div className="font-semibold truncate">{user?.displayName || 'Administrator'}</div>
          <div className="text-[11px] text-[#F5F0E8]/55 truncate">{user?.email}</div>
        </div>
        <button
          type="button"
          onClick={() => void logout()}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 border border-[#F5F0E8]/20 text-xs font-semibold hover:border-[#FF7138] hover:text-[#FF7138] transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div data-nosnippet="" className="min-h-screen bg-[#F5F0E8] text-[#181818] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-72 h-full">{SidebarContent}</div>
          <div
            className="flex-1 bg-[#181818]/60"
            onClick={() => setMobileNavOpen(false)}
          />
        </div>
      )}

      {/* Main Content Viewport */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract: Breadcrumb left, 2 primary actions right */}
        <header className="sticky top-0 z-30 bg-[#F5F0E8]/95 backdrop-blur-sm border-b border-[#181818]/12 px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open admin menu"
              className="lg:hidden p-2 border border-[#181818]/15 cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="text-xs font-medium text-[#181818]/60 truncate">
              Kre-Zoher Studio <span className="mx-1.5">/</span>{' '}
              <span className="font-bold text-[#181818]">{activeLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onPreviewWebsite}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#181818] text-xs font-bold hover:bg-[#181818] hover:text-[#F5F0E8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              Preview Website
            </button>
            <button
              type="button"
              onClick={onViewLiveWebsite}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#181818] text-[#F5F0E8] text-xs font-bold hover:bg-[#FF7138] hover:text-[#181818] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              View Live Site
            </button>
          </div>
        </header>

        <main className="flex-1 p-6 lg:p-8 max-w-[1320px] w-full mx-auto">
          {activeTab === 'overview' && (
            <AdminOverview
              onNavigateTab={setActiveTab}
              onPreviewWebsite={onPreviewWebsite}
            />
          )}
          {activeTab === 'projects' && <AdminProjects />}
          {activeTab === 'services' && <AdminServices />}
          {activeTab === 'content' && (
            <AdminContentEditor onPreviewWebsite={onPreviewWebsite} />
          )}
          {activeTab === 'inquiries' && <AdminInquiries />}
          {activeTab === 'reports' && <AdminReports />}
          {activeTab === 'media' && <AdminMediaLibrary />}
          {activeTab === 'team' && <AdminTeam />}
        </main>
      </div>
    </div>
  );
}
