import React, { useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { CmsDataProvider, useCmsData } from './context/CmsDataContext';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import { CurtainTransition } from './components/common/CurtainTransition';
import { CustomCursor } from './components/common/CustomCursor';
import { setGlobalCursorContext } from './lib/pointerState';
import { PublicWebsite } from './components/public/PublicWebsite';
import { AdminLogin } from './components/admin/AdminLogin';
import { AdminDashboard } from './components/admin/AdminDashboard';

type AppRoute = 'public' | 'admin-login' | 'admin-dashboard';

function getInitialRoute(): AppRoute {
  const path = window.location.pathname.toLowerCase();
  if (path.startsWith('/admin/login')) return 'admin-login';
  if (path.startsWith('/admin')) return 'admin-dashboard';
  return 'public';
}

function updateSeoMetaTags(isAdminRoute: boolean, isPreviewMode: boolean) {
  const shouldNoIndex = isAdminRoute || isPreviewMode;
  const robotsValue = shouldNoIndex
    ? 'noindex, nofollow, noarchive, nosnippet, noimageindex'
    : 'index, follow';

  const ensureMeta = (name: string, content: string) => {
    let el = document.querySelector(`meta[name="${name}"]`);
    if (!el) {
      el = document.createElement('meta');
      el.setAttribute('name', name);
      document.head.appendChild(el);
    }
    el.setAttribute('content', content);
  };

  ensureMeta('robots', robotsValue);
  ensureMeta('googlebot', robotsValue);
  ensureMeta('bingbot', robotsValue);

  if (isAdminRoute) {
    document.title = 'Admin Portal — Zohair Creative Portfolio';
  } else if (isPreviewMode) {
    document.title = 'Draft Preview — Zohair Creative Portfolio';
  } else {
    document.title = 'Zohair — Creative Portfolio | Kre-Zoher Creative Boost';
  }
}

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message || 'Unexpected application error' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#181818] text-[#F5F0E8] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-[#222222] border border-[#FF7138]/40 p-8 space-y-4">
            <p className="text-xs font-semibold text-[#FF7138]">Application Notice</p>
            <h1 className="font-display text-2xl font-bold">Something went wrong</h1>
            <p className="text-xs text-[#F5F0E8]/75 break-words">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 bg-[#FF7138] text-[#181818] text-xs font-bold cursor-pointer"
            >
              Reload Application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function AppRouter() {
  const { authReady, isAdmin } = useAuth();
  const { previewMode, setPreviewMode } = useCmsData();
  const { isLightsOut } = useTheme();

  const [route, setRoute] = useState<AppRoute>(getInitialRoute);
  const [transitioning, setTransitioning] = useState(false);

  const navigateWithCurtain = (next: AppRoute, urlPath: string) => {
    setTransitioning(true);
    setTimeout(() => {
      try {
        window.history.pushState({}, '', urlPath);
      } catch {
        // ignore if sandbox restricts pushState
      }
      setRoute(next);
      window.scrollTo({ top: 0 });
      setTimeout(() => setTransitioning(false), 380);
    }, 280);
  };

  useEffect(() => {
    const onPop = () => {
      setRoute(getInitialRoute());
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Dynamically enforce noindex, nofollow on all admin & preview views
  useEffect(() => {
    updateSeoMetaTags(route !== 'public', previewMode);
  }, [route, previewMode]);

  // Automatically promote /admin/login -> /admin dashboard once verified as Admin
  useEffect(() => {
    if (authReady && isAdmin && route === 'admin-login') {
      setRoute('admin-dashboard');
      try {
        window.history.replaceState({}, '', '/admin');
      } catch {
        // ignore
      }
    }
  }, [authReady, isAdmin, route]);

  const handleOpenAdmin = () => {
    setPreviewMode(false);
    if (isAdmin) {
      navigateWithCurtain('admin-dashboard', '/admin');
    } else {
      navigateWithCurtain('admin-login', '/admin/login');
    }
  };

  const handlePreviewWebsite = () => {
    setPreviewMode(true);
    navigateWithCurtain('public', '/');
  };

  const handleViewLiveWebsite = () => {
    setPreviewMode(false);
    navigateWithCurtain('public', '/');
  };

  const showAdminDashboard = route === 'admin-dashboard' && authReady && isAdmin;
  const showAdminLogin =
    (route === 'admin-login' || (route === 'admin-dashboard' && !isAdmin)) && authReady;

  useEffect(() => {
    if (showAdminDashboard) {
      setGlobalCursorContext('admin', false);
    } else if (showAdminLogin || route !== 'public') {
      setGlobalCursorContext('auth', false);
    }
  }, [route, showAdminDashboard, showAdminLogin]);

  return (
    <>
      <CustomCursor torchActive={route === 'public' ? isLightsOut : false} />
      <CurtainTransition isTransitioning={transitioning} />

      {!authReady && route !== 'public' ? (
        <div className="min-h-screen bg-[#181818] text-[#F5F0E8] flex items-center justify-center text-xs font-semibold">
          Verifying admin session...
        </div>
      ) : showAdminDashboard ? (
        <AdminDashboard
          onPreviewWebsite={handlePreviewWebsite}
          onViewLiveWebsite={handleViewLiveWebsite}
        />
      ) : showAdminLogin ? (
        <AdminLogin onBackToSite={handleViewLiveWebsite} />
      ) : (
        <PublicWebsite
          onNavigateAdmin={handleOpenAdmin}
          onReturnToAdmin={() => navigateWithCurtain('admin-dashboard', '/admin')}
        />
      )}
    </>
  );
}

export default function App() {
  return (
    <AppErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
          <CmsDataProvider>
            <AppRouter />
          </CmsDataProvider>
        </AuthProvider>
      </ThemeProvider>
    </AppErrorBoundary>
  );
}
