import React, { useState } from 'react';
import {
  EmailAuthProvider,
  linkWithCredential,
  updatePassword,
} from 'firebase/auth';
import { KeyRound, ShieldCheck, Trash2, UserPlus } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCmsData } from '../../context/CmsDataContext';
import { addAuthorizedAdmin, logActivity, removeAuthorizedAdmin } from '../../lib/cmsService';
import { auth } from '../../lib/firebase';

export function AdminTeam() {
  const { user, isBootstrappedOwner } = useAuth();
  const { admins } = useCmsData();

  const [uid, setUid] = useState('');
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState<'admin' | 'super_admin'>('admin');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [newPassword, setNewPassword] = useState('');
  const [pwSaving, setPwSaving] = useState(false);
  const [pwMsg, setPwMsg] = useState<string | null>(null);
  const [pwError, setPwError] = useState<string | null>(null);

  const hasPasswordProvider = Boolean(
    user?.providerData?.some((p) => p.providerId === 'password')
  );

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSaving(true);
    try {
      await addAuthorizedAdmin({ uid, email, name, role });
      setUid('');
      setEmail('');
      setName('');
      setSuccess('Admin account authorized successfully.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add admin.');
    } finally {
      setSaving(false);
    }
  };

  const handleSetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth.currentUser || !auth.currentUser.email) return;
    if (newPassword.length < 6) {
      setPwError('Password must be at least 6 characters.');
      return;
    }

    setPwError(null);
    setPwMsg(null);
    setPwSaving(true);
    try {
      if (hasPasswordProvider) {
        await updatePassword(auth.currentUser, newPassword);
        setPwMsg('Password updated for your admin account.');
      } else {
        const cred = EmailAuthProvider.credential(auth.currentUser.email, newPassword);
        await linkWithCredential(auth.currentUser, cred);
        setPwMsg(
          `Password linked to ${auth.currentUser.email}. You can now sign in with Email & Password as well as Google.`
        );
      }
      setNewPassword('');
      void logActivity('Updated Admin Password Credential', 'Auth', auth.currentUser.email);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/operation-not-allowed') {
        setPwError(
          'Enable Email/Password under Firebase Console → Authentication → Sign-in method first.'
        );
      } else if (code === 'auth/requires-recent-login') {
        setPwError('Please sign out and sign back in once, then try setting your password again.');
      } else {
        setPwError(err instanceof Error ? err.message : 'Could not update password.');
      }
    } finally {
      setPwSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold text-[#FF7138] mb-1">Role-Based Access Control</p>
        <h1 className="font-display text-3xl font-extrabold tracking-tight">
          Authorized Admin Access
        </h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Roster + Own Password Linker */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white border border-[#181818]/12 divide-y divide-[#181818]/10">
            <div className="px-6 py-4 bg-[#F5F0E8]/60 flex items-center justify-between">
              <h2 className="font-display text-base font-bold">Active Administrators</h2>
              <span className="font-mono-tabular text-xs text-[#181818]/60">
                {admins.length} authorized
              </span>
            </div>

            {admins.map((adm) => (
              <div key={adm.uid} className="px-6 py-4 flex items-center justify-between gap-4">
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[#FF7138] shrink-0" />
                    <span className="text-sm font-bold truncate">{adm.name}</span>
                    <span className="text-[11px] font-semibold text-[#181818]/55">
                      ({adm.role})
                    </span>
                  </div>
                  <div className="text-xs text-[#181818]/70 truncate">{adm.email}</div>
                  <div className="text-[11px] font-mono-tabular text-[#181818]/45 truncate">
                    UID: {adm.uid}
                  </div>
                </div>

                {isBootstrappedOwner && adm.uid !== user?.uid && (
                  <button
                    type="button"
                    onClick={() => void removeAuthorizedAdmin(adm)}
                    className="p-2 border border-[#181818]/15 text-red-700 hover:bg-red-50 cursor-pointer"
                    title="Revoke Admin Access"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>

          {/* Link / Update Password for Current Signed-In Admin */}
          <div className="bg-white border border-[#181818]/12 p-6 space-y-4">
            <div className="flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-[#FF7138]" />
              <h2 className="font-display text-base font-bold">
                {hasPasswordProvider
                  ? 'Change Your Admin Password'
                  : 'Enable Email & Password Login for Your Account'}
              </h2>
            </div>
            <p className="text-xs text-[#181818]/65 leading-relaxed">
              Signed in as <span className="font-semibold text-[#181818]">{user?.email}</span>.{' '}
              {hasPasswordProvider
                ? 'Update your Firebase Authentication password below.'
                : 'Link a password to your verified Google admin account so you can also sign in via Email & Password.'}
            </p>
            <form onSubmit={handleSetPassword} className="flex flex-col sm:flex-row gap-3">
              <input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Enter password (min 6 characters)"
                className="flex-1 px-3 py-2 bg-[#F5F0E8] border border-[#181818]/20 text-xs"
              />
              <button
                type="submit"
                disabled={pwSaving}
                className="px-5 py-2 bg-[#181818] text-[#F5F0E8] text-xs font-bold hover:bg-[#FF7138] hover:text-[#181818] transition-colors whitespace-nowrap cursor-pointer"
              >
                {pwSaving
                  ? 'Saving...'
                  : hasPasswordProvider
                  ? 'Update Password'
                  : 'Link Password'}
              </button>
            </form>
            {pwError && (
              <p className="text-xs font-semibold text-red-700 bg-red-50 p-2.5 border border-red-200">
                {pwError}
              </p>
            )}
            {pwMsg && (
              <p className="text-xs font-semibold text-emerald-700 bg-emerald-50 p-2.5 border border-emerald-200">
                {pwMsg}
              </p>
            )}
          </div>
        </div>

        {/* Authorize New Admin Form */}
        <div className="lg:col-span-5 bg-white border border-[#181818]/12 p-6 space-y-4">
          <div className="flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-[#FF7138]" />
            <h2 className="font-display text-base font-bold">Authorize Email/Password Admin</h2>
          </div>
          <p className="text-xs text-[#181818]/65 leading-relaxed">
            Create an Email/Password user in Firebase Console → Authentication → Users, then paste
            their Firebase User UID here to grant dashboard access.
          </p>

          <form onSubmit={handleAdd} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Firebase User UID *</label>
              <input
                type="text"
                required
                value={uid}
                onChange={(e) => setUid(e.target.value)}
                placeholder="Paste UID from Firebase Auth"
                className="w-full px-3 py-2 bg-[#F5F0E8] border border-[#181818]/20 text-xs font-mono-tabular"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Admin Email *</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="director@creativeboost.studio"
                className="w-full px-3 py-2 bg-[#F5F0E8] border border-[#181818]/20 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Full Name *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Studio Director"
                className="w-full px-3 py-2 bg-[#F5F0E8] border border-[#181818]/20 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Role</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as 'admin' | 'super_admin')}
                className="w-full px-3 py-2 bg-[#F5F0E8] border border-[#181818]/20 text-xs font-semibold"
              >
                <option value="admin">Admin</option>
                <option value="super_admin">Super Admin</option>
              </select>
            </div>

            {error && (
              <p className="text-xs font-semibold text-red-700 bg-red-50 p-2.5 border border-red-200">
                {error}
              </p>
            )}
            {success && (
              <p className="text-xs font-semibold text-emerald-700 bg-emerald-50 p-2.5 border border-emerald-200">
                {success}
              </p>
            )}

            <button
              type="submit"
              disabled={saving}
              className="w-full py-2.5 bg-[#181818] text-[#F5F0E8] text-xs font-bold hover:bg-[#FF7138] hover:text-[#181818] transition-colors cursor-pointer"
            >
              {saving ? 'Authorizing...' : 'Authorize Admin Account'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
