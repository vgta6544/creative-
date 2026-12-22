import React, { useState } from 'react';
import {
  ArrowLeft,
  AlertCircle,
  KeyRound,
  Lock,
  Mail,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

interface AdminLoginProps {
  onBackToSite: () => void;
}

export function AdminLogin({ onBackToSite }: AdminLoginProps) {
  const {
    user,
    isAdmin,
    needsEmailVerification,
    accessDenied,
    authError,
    popupBlockedInIframe,
    clearAuthError,
    loginWithGoogle,
    loginWithEmail,
    sendPasswordReset,
    resendVerification,
    refreshSession,
    logout,
  } = useAuth();

  const [email, setEmail] = useState('vgta6544@gmail.com');
  const [password, setPassword] = useState('');
  const [submittingGoogle, setSubmittingGoogle] = useState(false);
  const [submittingEmail, setSubmittingEmail] = useState(false);
  const [resetSentMessage, setResetSentMessage] = useState<string | null>(null);
  const [verificationSent, setVerificationSent] = useState(false);

  const isInsideIframe = typeof window !== 'undefined' && window.self !== window.top;

  const handleGoogleSignIn = async () => {
    setResetSentMessage(null);
    setSubmittingGoogle(true);
    try {
      await loginWithGoogle();
    } finally {
      setSubmittingGoogle(false);
    }
  };

  const handleEmailSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetSentMessage(null);
    setSubmittingEmail(true);
    try {
      await loginWithEmail(email, password);
    } finally {
      setSubmittingEmail(false);
    }
  };

  const handleSendPasswordReset = async () => {
    setResetSentMessage(null);
    const targetEmail = email.trim() || 'vgta6544@gmail.com';
    const ok = await sendPasswordReset(targetEmail);
    if (ok) {
      setResetSentMessage(
        `If ${targetEmail} has an email/password login, a password setup link was sent to its inbox.`
      );
    }
  };

  const handleResend = async () => {
    await resendVerification();
    setVerificationSent(true);
  };

  return (
    <div
      data-nosnippet=""
      className="min-h-screen bg-[#07070B] text-[#F5F0E8] flex flex-col justify-between"
    >
      {/* Top Bar */}
      <header className="max-w-[1440px] w-full mx-auto px-6 lg:px-10 h-16 flex items-center justify-between border-b border-[#F5F0E8]/10">
        <div className="flex items-center gap-3">
          <span className="font-display text-lg font-extrabold tracking-tight">
            ZOHAIR
          </span>
          <span className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#22D3EE]">
            Kre-Zoher CMS
          </span>
        </div>
        <button
          type="button"
          onClick={onBackToSite}
          className="inline-flex items-center gap-2 text-xs font-semibold text-[#F5F0E8]/75 hover:text-[#FF7138] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Public Portfolio
        </button>
      </header>

      {/* Main Centered Auth Card */}
      <main className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-md bg-[#0D0E16] border border-[#F5F0E8]/12 p-8 space-y-6 shadow-[0_24px_80px_rgba(0,0,0,0.6)]">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#22D3EE]">
              <Lock className="w-3.5 h-3.5" />
              Protected Studio Workspace
            </div>
            <h1 className="font-display text-3xl font-extrabold tracking-tight">
              Admin Sign In
            </h1>
            <p className="text-xs leading-relaxed text-[#F5F0E8]/65">
              Connect your authorized Google / Gmail account (<span className="text-[#F5F0E8]">vgta6544@gmail.com</span>) to enter the Kre-Zoher Admin Dashboard.
            </p>
          </div>

          {/* Unverified Email Notice */}
          {user && needsEmailVerification && (
            <div className="p-4 bg-[#FF7138]/10 border border-[#FF7138]/40 space-y-3 text-xs">
              <div className="flex items-start gap-2 font-semibold text-[#FF7138]">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>Email verification required for {user.email}</span>
              </div>
              <p className="text-[#F5F0E8]/80 leading-relaxed">
                This session signed in without a verified email claim. Click{' '}
                <strong className="text-[#F5F0E8]">Continue with Google</strong> below to sign in instantly, or verify via email.
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleResend}
                  className="px-3 py-1.5 bg-[#FF7138] text-[#07070B] font-bold cursor-pointer"
                >
                  {verificationSent ? 'Verification Email Sent' : 'Send Verification Email'}
                </button>
                <button
                  type="button"
                  onClick={() => void refreshSession()}
                  className="inline-flex items-center gap-1 px-3 py-1.5 border border-[#F5F0E8]/30 text-[#F5F0E8] font-semibold cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Refresh Status
                </button>
                <button
                  type="button"
                  onClick={() => void logout()}
                  className="px-3 py-1.5 text-[#F5F0E8]/70 hover:text-white cursor-pointer"
                >
                  Sign Out
                </button>
              </div>
            </div>
          )}

          {/* Unauthorized Account Notice */}
          {user && accessDenied && !isAdmin && (
            <div className="p-4 bg-red-950/60 border border-red-500/40 space-y-3 text-xs">
              <div className="flex items-start gap-2 font-semibold text-red-300">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                <span>Access Denied: {user.email} is not an authorized admin.</span>
              </div>
              <p className="text-[#F5F0E8]/75 leading-relaxed">
                Please sign in with your authorized Gmail (<span className="font-mono text-[#22D3EE]">vgta6544@gmail.com</span>), or register UID{' '}
                <code className="font-mono text-[#FF7138] select-all">{user.uid}</code> in the Admins collection.
              </p>
              <button
                type="button"
                onClick={() => void logout()}
                className="px-3 py-1.5 bg-[#F5F0E8] text-[#07070B] font-bold cursor-pointer"
              >
                Sign Out & Switch Google Account
              </button>
            </div>
          )}

          {authError && (
            <div className="p-3.5 bg-red-950/60 border border-red-500/40 text-xs text-red-200 space-y-2.5">
              <div className="flex items-start justify-between gap-3">
                <span className="leading-relaxed">{authError}</span>
                <button
                  type="button"
                  onClick={clearAuthError}
                  className="text-red-300 hover:text-white shrink-0 cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
              {(popupBlockedInIframe || isInsideIframe) && (
                <a
                  href="/admin/login"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block px-3 py-1.5 bg-[#22D3EE] text-[#07070B] font-bold hover:bg-[#4de3f7] transition-colors"
                >
                  Open Admin Login in New Tab →
                </a>
              )}
            </div>
          )}

          {resetSentMessage && (
            <div className="p-3.5 bg-[#22D3EE]/10 border border-[#22D3EE]/35 text-xs text-[#22D3EE] leading-relaxed">
              {resetSentMessage}
            </div>
          )}

          {/* Primary Google Sign-In CTA */}
          <div className="space-y-2">
            <button
              type="button"
              disabled={submittingGoogle || submittingEmail}
              onClick={() => void handleGoogleSignIn()}
              className="w-full py-3.5 px-4 bg-[#F5F0E8] text-[#07070B] hover:bg-white transition-colors text-sm font-extrabold flex items-center justify-center gap-3 disabled:opacity-50 cursor-pointer"
            >
              <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.37 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.37 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
              <span>{submittingGoogle ? 'Connecting Google...' : 'Continue with Google'}</span>
            </button>
            {isInsideIframe && (
              <div className="text-center">
                <a
                  href="/admin/login"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[11px] text-[#22D3EE]/85 hover:text-[#22D3EE] hover:underline"
                >
                  Popup blocked in preview? Open Admin Login in New Tab →
                </a>
              </div>
            )}
          </div>

          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-[#F5F0E8]/12" />
            <span className="shrink mx-3 text-[11px] font-mono uppercase tracking-[0.16em] text-[#F5F0E8]/45">
              or email & password
            </span>
            <div className="flex-grow border-t border-[#F5F0E8]/12" />
          </div>

          {/* Optional Email & Password Sign In (No PIN) */}
          <form onSubmit={handleEmailSignIn} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#F5F0E8]/80 mb-1.5" htmlFor="admin-email">
                Admin Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#F5F0E8]/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="admin-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="vgta6544@gmail.com"
                  className="w-full pl-10 pr-3.5 py-2.5 bg-[#07070B] border border-[#F5F0E8]/20 text-sm text-[#F5F0E8] focus:outline-none focus:border-[#22D3EE]"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold text-[#F5F0E8]/80" htmlFor="admin-password">
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => void handleSendPasswordReset()}
                  className="text-[11px] text-[#22D3EE] hover:underline cursor-pointer"
                >
                  Reset via Email
                </button>
              </div>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-[#F5F0E8]/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="admin-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter Firebase password"
                  className="w-full pl-10 pr-3.5 py-2.5 bg-[#07070B] border border-[#F5F0E8]/20 text-sm text-[#F5F0E8] focus:outline-none focus:border-[#22D3EE]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submittingGoogle || submittingEmail}
              className="w-full py-3 bg-[#FF7138] text-[#07070B] text-sm font-extrabold hover:bg-[#ff8554] transition-colors disabled:opacity-50 cursor-pointer"
            >
              {submittingEmail ? 'Signing In...' : 'Sign In with Email'}
            </button>
          </form>
        </div>
      </main>

      <footer className="max-w-[1440px] w-full mx-auto px-6 lg:px-10 py-4 border-t border-[#F5F0E8]/10 text-xs text-[#F5F0E8]/45 flex items-center justify-between">
        <span>Zohair · Kre-Zoher Creative Boost CMS</span>
        <span>Google & Firebase Auth Protected</span>
      </footer>
    </div>
  );
}
