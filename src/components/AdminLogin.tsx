import React, { useEffect, useState } from 'react';
import { AlertCircle, ArrowLeft, KeyRound, Lock, ShieldCheck } from 'lucide-react';
import {
  ADMIN_UID,
  isFirebaseClientConfigured,
  resetAdminPassword,
  signInAdminWithFirebase,
} from '../lib/firebase';
import { safeReadJson } from '../lib/formatters';

export interface AdminSession {
  token: string;
  twoFaToken?: string;
  email: string;
  mode: 'firebase' | 'server';
}

interface AuthStatusResponse {
  firebaseClientConfigured: boolean;
  adminUid: string;
  envPassConfigured: boolean;
  localAdminClaimed: boolean;
  twoFactorEnabled: boolean;
}

interface AdminLoginProps {
  onAuthenticated: (session: AdminSession) => void;
  onExit: () => void;
}

export function AdminLogin({ onAuthenticated, onExit }: AdminLoginProps) {
  const [status, setStatus] = useState<AuthStatusResponse | null>(null);
  const [apiReachable, setApiReachable] = useState<'checking' | 'reachable' | 'unreachable'>('checking');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [pendingSession, setPendingSession] = useState<AdminSession | null>(null);
  const [resetMode, setResetMode] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let cancelled = false;
    fetch('/api/auth/admin/status')
      .then((r) => safeReadJson<AuthStatusResponse>(r))
      .then((parsed) => {
        if (cancelled) return;
        if (parsed.ok && parsed.data && typeof parsed.data.adminUid === 'string') {
          setStatus(parsed.data);
          setApiReachable('reachable');
        } else {
          setApiReachable('unreachable');
        }
      })
      .catch(() => {
        if (!cancelled) setApiReachable('unreachable');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const isFirstRunClaim =
    status &&
    !isFirebaseClientConfigured &&
    !status.envPassConfigured &&
    !status.localAdminClaimed;

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setLoading(true);

    try {
      if (isFirebaseClientConfigured) {
        const { user, idToken } = await signInAdminWithFirebase(email, password);
        const sess: AdminSession = {
          token: idToken,
          email: user.email || email,
          mode: 'firebase',
        };
        if (status?.twoFactorEnabled) {
          setPendingSession(sess);
        } else {
          onAuthenticated(sess);
        }
        return;
      }

      if (apiReachable === 'unreachable') {
        throw new Error(
          'Deployed static host detected (/api/auth/admin/login returned no JSON backend). Deploy with the Node server (npm start) or configure VITE_FIREBASE_API_KEY in environment secrets before building so Firebase Auth works directly.'
        );
      }

      const endpoint = isFirstRunClaim ? '/api/auth/admin/claim' : '/api/auth/admin/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const parsed = await safeReadJson<{
        token?: string;
        email?: string;
        requiresTwoFactor?: boolean;
        error?: string;
      }>(res);

      if (!parsed.data) {
        throw new Error(
          `Server returned an empty or non-JSON response (HTTP ${res.status}). Make sure the backend server (npm start) or Firebase Auth (VITE_FIREBASE_API_KEY) is enabled on your deployed site.`
        );
      }
      if (!res.ok || !parsed.data.token) {
        throw new Error(parsed.data.error || 'Authentication failed.');
      }

      const sess: AdminSession = {
        token: parsed.data.token,
        email: parsed.data.email || email.trim(),
        mode: 'server',
      };
      if (parsed.data.requiresTwoFactor) {
        setPendingSession(sess);
      } else {
        onAuthenticated(sess);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerify2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingSession) return;
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/admin/verify-2fa', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${pendingSession.token}`,
        },
        body: JSON.stringify({ code: totpCode }),
      });
      const parsed = await safeReadJson<{
        token?: string;
        twoFaToken?: string;
        error?: string;
      }>(res);
      if (!res.ok || !parsed.data) {
        throw new Error(parsed.data?.error || '2FA verification failed.');
      }

      onAuthenticated({
        ...pendingSession,
        token: parsed.data.token || pendingSession.token,
        twoFaToken: parsed.data.twoFaToken,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid 2FA code.');
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setLoading(true);
    try {
      await resetAdminPassword(email);
      setNotice('Password reset email dispatched via Firebase Authentication.');
      setResetMode(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send reset email.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[78vh] flex items-center justify-center px-4 py-12 bg-slate-50">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-6 sm:p-8 shadow-sm space-y-6">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onExit}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-[#0B1E3D] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Storefront</span>
          </button>
          <span className="text-xs font-mono text-slate-400">
            {isFirebaseClientConfigured ? 'Firebase Auth' : 'Server Session'}
          </span>
        </div>

        <div className="space-y-1.5">
          <div className="w-10 h-10 rounded-lg bg-[#0B1E3D] text-yellow-300 flex items-center justify-center">
            <Lock className="w-5 h-5" />
          </div>
          <h1 className="text-xl font-display font-bold text-[#0B1E3D] pt-1">
            {pendingSession
              ? 'Two-Factor Verification'
              : resetMode
              ? 'Reset Admin Password'
              : isFirstRunClaim
              ? 'Initialize Store Admin Access'
              : 'Administrator Sign In'}
          </h1>
          <p className="text-xs text-slate-600">
            {pendingSession
              ? 'Enter the 6-digit code from your authenticator app.'
              : isFirstRunClaim
              ? 'First-run setup: set your administrator email and password to claim access for this deployment instance.'
              : `Restricted to authorized administrator UID (${ADMIN_UID.slice(0, 8)}...).`}
          </p>
        </div>

        {apiReachable === 'unreachable' && !isFirebaseClientConfigured && (
          <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs space-y-1">
            <p className="font-bold">Backend API / Firebase Key Required on Deployed Site</p>
            <p>
              এই ডিপ্লয়েড সাইটে সার্ভার API (<code>/api/auth/admin/login</code>) বা <code>VITE_FIREBASE_API_KEY</code> পাওয়া যায়নি। ডিপ্লয় করার সময় ফুল-স্ট্যাক সার্ভার (<code>npm start</code>) চালু রাখুন অথবা <code>VITE_FIREBASE_API_KEY</code> এনভায়রনমেন্ট সিক্রেটে সেট করে পুনরায় বিল্ড/ডিপ্লয় করুন।
            </p>
          </div>
        )}

        {error && (
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {notice && (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{notice}</span>
          </div>
        )}

        {pendingSession ? (
          <form onSubmit={handleVerify2FA} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                6-Digit Authenticator Code
              </label>
              <input
                type="text"
                inputMode="numeric"
                required
                maxLength={6}
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value)}
                placeholder="000000"
                className="w-full px-3.5 py-2.5 text-center text-lg font-mono tracking-widest border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-semibold text-sm cursor-pointer disabled:opacity-50"
            >
              {loading ? 'Verifying...' : 'Verify & Open Dashboard'}
            </button>
          </form>
        ) : resetMode ? (
          <form onSubmit={handlePasswordReset} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Admin Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@example.com"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setResetMode(false)}
                className="flex-1 py-2.5 px-4 rounded-lg border border-slate-300 text-slate-700 text-sm font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                className="flex-1 py-2.5 px-4 rounded-lg bg-[#0B1E3D] text-white text-sm font-semibold cursor-pointer"
              >
                {loading ? 'Sending...' : 'Send Reset Link'}
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Admin Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter admin email"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter admin password"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-lg bg-[#0B1E3D] hover:bg-[#1D4ED8] text-white font-display font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
            >
              <KeyRound className="w-4 h-4" />
              <span>
                {loading
                  ? 'Signing In...'
                  : isFirstRunClaim
                  ? 'Claim Admin Access'
                  : 'Sign In to Dashboard'}
              </span>
            </button>

            {isFirebaseClientConfigured && (
              <button
                type="button"
                onClick={() => setResetMode(true)}
                className="w-full text-center text-xs text-blue-700 hover:underline cursor-pointer"
              >
                Forgot password? Send Firebase reset email
              </button>
            )}
          </form>
        )}
      </div>
    </div>
  );
}
