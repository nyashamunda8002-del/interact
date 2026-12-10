import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { AlertCircle, ArrowLeft, KeyRound, Loader2, RefreshCw } from 'lucide-react';
import { auth, googleProvider } from '../firebase';

interface AdminLoginProps {
  onPasscodeAuthenticated: (token: string) => void;
  onBackToStore: () => void;
}

interface AdminAuthStatus {
  configured: boolean;
  envConfigured: boolean;
  claimed: boolean;
}

async function parseJsonSafely<T>(res: Response): Promise<T | null> {
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

function extractErrorMessage(errVal: unknown, fallback: string): string {
  if (typeof errVal === 'string' && errVal.trim()) return errVal;
  if (errVal && typeof errVal === 'object' && 'message' in errVal) {
    const msg = (errVal as { message?: unknown }).message;
    if (typeof msg === 'string' && msg.trim()) return msg;
  }
  return fallback;
}

export function AdminLogin({
  onPasscodeAuthenticated,
  onBackToStore,
}: AdminLoginProps) {
  const [status, setStatus] = useState<AdminAuthStatus | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [serverUnavailable, setServerUnavailable] = useState(false);

  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [passcodeError, setPasscodeError] = useState<string | null>(null);
  const [submittingPasscode, setSubmittingPasscode] = useState(false);
  const [signingInGoogle, setSigningInGoogle] = useState(false);

  const loadStatus = useCallback(async () => {
    setLoadingStatus(true);
    try {
      const res = await fetch('/api/admin/status', {
        method: 'GET',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { Accept: 'application/json' },
      });
      const data = await parseJsonSafely<AdminAuthStatus>(res);
      if (!res.ok || !data || typeof data.configured !== 'boolean') {
        setServerUnavailable(true);
        setStatus({ configured: true, envConfigured: false, claimed: false });
        return;
      }
      setServerUnavailable(false);
      setStatus(data);
    } catch {
      setServerUnavailable(true);
      setStatus({ configured: true, envConfigured: false, claimed: false });
    } finally {
      setLoadingStatus(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const handlePasscodeSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setPasscodeError(null);
    const trimmed = passcode.trim();

    if (!trimmed) {
      setPasscodeError('Please enter the executive password.');
      return;
    }

    const isSetupMode = status !== null && !status.configured;
    if (isSetupMode) {
      if (trimmed.length < 4) {
        setPasscodeError('Password must be at least 4 characters.');
        return;
      }
      if (trimmed !== confirmPasscode.trim()) {
        setPasscodeError('Passwords do not match.');
        return;
      }
    }

    setSubmittingPasscode(true);
    try {
      const endpoint = isSetupMode ? '/api/admin/claim' : '/api/admin/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({ passcode: trimmed }),
      });

      const data = await parseJsonSafely<{ token?: unknown; error?: unknown }>(res);

      if (!data) {
        setServerUnavailable(true);
        setPasscodeError(
          `Verification server returned HTTP ${res.status}. Refresh this tab or use Executive Google Sign-In below.`
        );
        return;
      }

      if (!res.ok || typeof data.token !== 'string' || !data.token) {
        if (typeof data.error !== 'string') {
          setServerUnavailable(true);
        }
        setPasscodeError(extractErrorMessage(data.error, 'Incorrect password.'));
        if (res.status === 409) {
          setStatus({ configured: true, envConfigured: false, claimed: true });
        }
        return;
      }

      setServerUnavailable(false);
      setPasscode('');
      setConfirmPasscode('');
      onPasscodeAuthenticated(data.token);
    } catch {
      setServerUnavailable(true);
      setPasscodeError(
        'Cannot reach the verification server from this window. Please refresh the preview or use Executive Google Sign-In below.'
      );
    } finally {
      setSubmittingPasscode(false);
    }
  };

  const handleGoogleFallback = async () => {
    setPasscodeError(null);
    setSigningInGoogle(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setPasscodeError(extractErrorMessage(err, 'Unable to complete Google Sign-In.'));
    } finally {
      setSigningInGoogle(false);
    }
  };

  const isSetupMode = status !== null && !status.configured;

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F5F7FA] flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-8">
        <div className="flex items-center gap-3 mb-5">
          <img
            src="/assets/aistudio/Screenshot_2026-09-23_120603_c59253de.png"
            alt="Interact Club Logo"
            referrerPolicy="no-referrer"
            className="w-12 h-12 rounded-full bg-white border border-slate-200 p-0.5 object-contain shrink-0"
          />
          <div>
            <p className="text-xs font-semibold text-[#1D63DC] tracking-wide">INTERACT CLUB</p>
            <p className="text-xs text-slate-500">Executive Portal</p>
          </div>
        </div>

        <h1 className="text-2xl font-bold text-[#0F172A]">Executive Admin Login</h1>
        <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
          {isSetupMode
            ? 'Set the executive password to protect and open the Admin Dashboard.'
            : 'Enter the executive password to open the Admin Dashboard.'}
        </p>

        {loadingStatus ? (
          <div className="mt-6 py-8 flex items-center justify-center gap-2 text-sm text-slate-600">
            <Loader2 className="w-4 h-4 animate-spin text-[#0B2545]" />
            <span>Loading login...</span>
          </div>
        ) : (
          <form onSubmit={handlePasscodeSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="admin-passcode" className="block text-xs font-semibold text-slate-700 mb-1">
                {isSetupMode ? 'Set Executive Password' : 'Password'}
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="admin-passcode"
                  type="password"
                  required
                  autoFocus
                  autoComplete={isSetupMode ? 'new-password' : 'current-password'}
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder={isSetupMode ? 'Enter new password' : 'Enter password'}
                  className="w-full h-11 pl-9 pr-3 text-sm bg-white border border-slate-300 rounded-lg text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:border-[#0B2545] focus:ring-1 focus:ring-[#0B2545]"
                />
              </div>
            </div>

            {isSetupMode && (
              <div>
                <label
                  htmlFor="admin-passcode-confirm"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Confirm Password
                </label>
                <input
                  id="admin-passcode-confirm"
                  type="password"
                  required
                  autoComplete="new-password"
                  value={confirmPasscode}
                  onChange={(e) => setConfirmPasscode(e.target.value)}
                  placeholder="Re-enter password"
                  className="w-full h-11 px-3 text-sm bg-white border border-slate-300 rounded-lg text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:border-[#0B2545] focus:ring-1 focus:ring-[#0B2545]"
                />
              </div>
            )}

            {passcodeError && (
              <div
                role="alert"
                className="flex items-start gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{passcodeError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submittingPasscode}
              className="w-full min-h-[44px] px-5 py-2.5 bg-[#0B2545] hover:bg-[#163A6C] disabled:opacity-60 text-white text-sm font-semibold rounded-lg inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              {submittingPasscode ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{isSetupMode ? 'Saving...' : 'Opening Dashboard...'}</span>
                </>
              ) : (
                <span>{isSetupMode ? 'Save Password & Open Admin' : 'Open Admin Dashboard'}</span>
              )}
            </button>

            {serverUnavailable && (
              <div className="pt-3 border-t border-slate-200 space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                  <span>Passcode server unavailable in this preview?</span>
                  <button
                    type="button"
                    onClick={() => void loadStatus()}
                    className="inline-flex items-center gap-1 font-semibold text-[#1D63DC] hover:underline cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Retry</span>
                  </button>
                </div>
                <button
                  type="button"
                  disabled={signingInGoogle}
                  onClick={() => void handleGoogleFallback()}
                  className="w-full min-h-[40px] px-4 py-2 bg-slate-100 hover:bg-slate-200 disabled:opacity-60 text-[#0B2545] text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                >
                  {signingInGoogle ? 'Signing in...' : 'Sign in with Executive Google Account'}
                </button>
              </div>
            )}
          </form>
        )}

        <div className="mt-6 pt-5 border-t border-slate-200 flex items-center justify-between text-xs">
          <button
            type="button"
            onClick={onBackToStore}
            className="inline-flex items-center gap-1.5 font-medium text-slate-600 hover:text-[#0B2545] cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Return to Member Portal</span>
          </button>
          <span className="text-slate-400">Executive Access</span>
        </div>
      </div>
    </div>
  );
}
