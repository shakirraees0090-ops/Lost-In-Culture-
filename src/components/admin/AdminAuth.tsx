import React, { useEffect, useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { ArrowLeft, KeyRound, Lock, ShieldCheck } from 'lucide-react';
import { auth, googleAuthProvider } from '../../lib/firebase';

export interface AdminUserSession {
  id: number;
  email: string;
  name: string;
  role: string;
}

interface AdminAuthProps {
  onAuthenticated: (token: string, admin: AdminUserSession) => void;
  onBackToStore: () => void;
}

export const AdminAuth: React.FC<AdminAuthProps> = ({
  onAuthenticated,
  onBackToStore,
}) => {
  const [needsClaim, setNeedsClaim] = useState(false);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetch('/api/admin/auth/status')
      .then((r) => r.json())
      .then((d) => setNeedsClaim(Boolean(d.needsClaim)))
      .catch(() => {})
      .finally(() => setLoadingStatus(false));
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (needsClaim && password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      const endpoint = needsClaim ? '/api/admin/auth/claim' : '/api/admin/auth/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, name, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Authentication failed.');
      } else {
        onAuthenticated(data.token, data.admin);
      }
    } catch {
      setError('Network error connecting to authentication service.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setSubmitting(true);
    try {
      const result = await signInWithPopup(auth, googleAuthProvider);
      const idToken = await result.user.getIdToken();
      const res = await fetch('/api/admin/auth/google', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Google account is not authorized.');
      } else {
        onAuthenticated(data.token, data.admin);
      }
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Google Sign-In cancelled or failed.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#050505] p-4">
      <div className="w-full max-w-md border border-white/15 bg-[#08111C]/75 p-7 sm:p-8 space-y-6">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onBackToStore}
            className="flex items-center gap-1.5 text-xs text-[#C6C6C6] hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Storefront</span>
          </button>
          <ShieldCheck className="h-5 w-5 text-[#B51220]" />
        </div>

        <div className="space-y-1.5">
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#C6C6C6]/75">
            LOST IN CULTURE · ADMIN CONSOLE
          </p>
          <h1 className="font-display text-2xl font-bold tracking-wider text-white">
            {needsClaim ? 'CLAIM SUPER ADMIN' : 'ADMIN SIGN IN'}
          </h1>
          <p className="text-xs leading-relaxed text-[#C6C6C6]">
            {needsClaim
              ? 'First-time setup: create your Super Admin email and password, or sign in with your Google account.'
              : 'Sign in to manage products, inventory, orders, UPI verification, and WhatsApp inquiries.'}
          </p>
        </div>

        {loadingStatus ? (
          <div className="py-8 text-center font-mono text-xs text-[#C6C6C6]">
            Verifying security state...
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {needsClaim && (
              <div>
                <label className="block text-xs font-medium text-[#C6C6C6]">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="Founder / Admin Name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1.5 w-full border border-white/15 bg-[#050505] px-3.5 py-2.5 text-sm text-white placeholder-[#C6C6C6]/40 focus:border-white focus:outline-none"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[#C6C6C6]">
                Admin Email
              </label>
              <input
                type="email"
                required
                placeholder="admin@lostinculture.in"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1.5 w-full border border-white/15 bg-[#050505] px-3.5 py-2.5 text-sm text-white placeholder-[#C6C6C6]/40 focus:border-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#C6C6C6]">
                Password
              </label>
              <input
                type="password"
                required
                minLength={8}
                placeholder="Minimum 8 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1.5 w-full border border-white/15 bg-[#050505] px-3.5 py-2.5 text-sm text-white placeholder-[#C6C6C6]/40 focus:border-white focus:outline-none"
              />
            </div>

            {needsClaim && (
              <div>
                <label className="block text-xs font-medium text-[#C6C6C6]">
                  Confirm Password
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  placeholder="Re-enter password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="mt-1.5 w-full border border-white/15 bg-[#050505] px-3.5 py-2.5 text-sm text-white placeholder-[#C6C6C6]/40 focus:border-white focus:outline-none"
                />
              </div>
            )}

            {error && (
              <div className="border border-[#B51220] bg-[#B51220]/15 p-3 text-xs text-white">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="flex h-11 w-full items-center justify-center gap-2 bg-[#B51220] text-xs font-bold uppercase tracking-[0.18em] text-white transition-colors hover:bg-[#990e1a] disabled:opacity-50"
            >
              {needsClaim ? <KeyRound className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
              <span>
                {submitting
                  ? 'Please wait...'
                  : needsClaim
                  ? 'Activate Super Admin'
                  : 'Sign In to Dashboard'}
              </span>
            </button>

            <div className="relative flex items-center py-1">
              <div className="flex-grow border-t border-white/10" />
              <span className="mx-3 text-[11px] uppercase tracking-widest text-[#C6C6C6]/60">
                Or
              </span>
              <div className="flex-grow border-t border-white/10" />
            </div>

            <button
              type="button"
              disabled={submitting}
              onClick={handleGoogleSignIn}
              className="flex h-11 w-full items-center justify-center gap-2 border border-white/20 bg-[#050505] text-xs font-semibold uppercase tracking-widest text-white transition-colors hover:border-white"
            >
              <span>Sign In with Google</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
