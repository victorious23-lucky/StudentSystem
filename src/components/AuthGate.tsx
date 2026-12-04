import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, GraduationCap, Lock, ShieldCheck } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import type { AuthStatusResponse, AuthUser } from '../types/student';

interface AuthGateProps {
  authStatus: AuthStatusResponse;
  onAuthenticated: (token: string, user: AuthUser) => void;
}

export function AuthGate({ authStatus, onAuthenticated }: AuthGateProps) {
  const isSetupMode = !authStatus.initialized;
  const [imageError, setImageError] = useState(false);

  const [username, setUsername] = useState(authStatus.adminUsername ?? '');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState(authStatus.adminEmail ?? '');
  const [identifier, setIdentifier] = useState(
    authStatus.adminUsername ?? authStatus.adminEmail ?? ''
  );
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (isSetupMode) {
      if (password.length < 8) {
        setError('Administrator password must be at least 8 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (isSetupMode) {
        const result = await api.bootstrapAdmin({
          username: username.trim(),
          fullName: fullName.trim(),
          email: email.trim(),
          password,
        });
        onAuthenticated(result.token, result.user);
      } else {
        const result = await api.login({
          identifier: identifier.trim(),
          password,
        });
        onAuthenticated(result.token, result.user);
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Unable to reach authentication service. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 flex items-stretch">
      <div className="w-full grid grid-cols-1 lg:grid-cols-12 min-h-screen">
        {/* Left Institutional Showcase Column */}
        <div className="relative hidden lg:flex lg:col-span-6 xl:col-span-7 bg-slate-900 overflow-hidden">
          {!imageError ? (
            <img
              src="/assets/aistudio/image_9ade3092.png"
              alt="Aerial view of University of Eastern Africa, Baraton (UEAB) main campus"
              referrerPolicy="no-referrer"
              onError={() => setImageError(true)}
              className="absolute inset-0 w-full h-full object-cover"
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-slate-800 to-blue-950" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/95 via-slate-950/55 to-slate-950/20" />

          <div className="relative z-10 flex flex-col justify-between p-12 xl:p-16 text-white w-full">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-white/15 backdrop-blur-sm border border-white/20 flex items-center justify-center">
                <GraduationCap className="w-5 h-5 text-white" />
              </div>
              <span className="font-display text-lg font-semibold tracking-tight whitespace-nowrap">
                ScholarBase
              </span>
            </div>

            <div className="max-w-xl">
              <p className="text-sm font-medium text-blue-200 mb-3">
                University of Eastern Africa, Baraton · Office of the Academic Registrar
              </p>
              <h1 className="font-display text-3xl xl:text-4xl font-semibold tracking-tight text-white leading-tight [text-wrap:balance] mb-4">
                Centralized student records, enrollment tracking, and cohort administration.
              </h1>
              <p className="text-slate-200 text-base leading-relaxed mb-8">
                Replace fragmented paper files and static spreadsheets with a single verified institutional ledger built for fast student registration, accurate record updates, and instant directory retrieval.
              </p>

              <div className="grid grid-cols-3 gap-6 pt-6 border-t border-white/20">
                <div>
                  <p className="text-xs text-slate-300 mb-1">Registration</p>
                  <p className="text-sm font-medium text-white">
                    Duplicate ID protection
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-300 mb-1">Directory Search</p>
                  <p className="text-sm font-medium text-white">
                    Name, course & gender filters
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-300 mb-1">Access Control</p>
                  <p className="text-sm font-medium text-white">
                    Signed session tokens
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Authentication Form Column */}
        <div className="lg:col-span-6 xl:col-span-5 flex flex-col justify-center px-6 py-12 sm:px-12 lg:px-16 bg-white border-l border-slate-200">
          <div className="w-full max-w-md mx-auto">
            <div className="flex items-center gap-3 mb-8 lg:hidden">
              <div className="w-9 h-9 rounded-lg bg-blue-700 flex items-center justify-center">
                <GraduationCap className="w-5 h-5 text-white" />
              </div>
              <span className="font-display text-lg font-semibold text-slate-900">
                ScholarBase
              </span>
            </div>

            <div className="mb-8">
              <div className="flex items-center gap-2 text-xs font-medium text-blue-700 mb-2">
                {isSetupMode ? (
                  <ShieldCheck className="w-4 h-4" />
                ) : (
                  <Lock className="w-4 h-4" />
                )}
                <span>
                  {isSetupMode
                    ? 'First-Run Administrator Setup'
                    : 'Administrator Authentication'}
                </span>
              </div>
              <h2 className="font-display text-2xl font-semibold text-slate-900 tracking-tight">
                {isSetupMode
                  ? 'Claim Administrator Account'
                  : 'Sign in to Student Records'}
              </h2>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                {isSetupMode
                  ? 'Create the primary registrar administrator username and password to secure access to student records.'
                  : authStatus.envPasscodeActive
                    ? 'Enter your administrator username or email and the configured passcode.'
                    : 'Sign in with your administrator username or email and password.'}
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="mb-6 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {isSetupMode ? (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="admin-username"
                        className="block text-sm font-medium text-slate-700 mb-1.5"
                      >
                        Username
                      </label>
                      <input
                        id="admin-username"
                        type="text"
                        required
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="e.g. registrar_admin"
                        className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="admin-fullname"
                        className="block text-sm font-medium text-slate-700 mb-1.5"
                      >
                        Full Name
                      </label>
                      <input
                        id="admin-fullname"
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Dr. Margaret Osei"
                        className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="admin-email"
                      className="block text-sm font-medium text-slate-700 mb-1.5"
                    >
                      Institutional Email
                    </label>
                    <input
                      id="admin-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="registrar@scholarbase.edu"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                    />
                  </div>
                </>
              ) : (
                <div>
                  <label
                    htmlFor="admin-identifier"
                    className="block text-sm font-medium text-slate-700 mb-1.5"
                  >
                    Username or Institutional Email
                  </label>
                  <input
                    id="admin-identifier"
                    type="text"
                    required={!authStatus.envPasscodeActive}
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="registrar_admin or registrar@scholarbase.edu"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="admin-password"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  {isSetupMode
                    ? 'Create Password (minimum 8 characters)'
                    : authStatus.envPasscodeActive
                      ? 'Administrator Passcode'
                      : 'Password'}
                </label>
                <div className="relative">
                  <input
                    id="admin-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={isSetupMode ? 8 : 1}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={isSetupMode ? 'Minimum 8 characters' : 'Enter password'}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 pr-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              {isSetupMode && (
                <div>
                  <label
                    htmlFor="admin-confirm-password"
                    className="block text-sm font-medium text-slate-700 mb-1.5"
                  >
                    Confirm Password
                  </label>
                  <input
                    id="admin-confirm-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full mt-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-800 active:bg-blue-900 disabled:opacity-60 disabled:cursor-not-allowed transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
              >
                {submitting
                  ? isSetupMode
                    ? 'Creating Administrator Account...'
                    : 'Signing In...'
                  : isSetupMode
                    ? 'Initialize Administrator Access'
                    : 'Sign In'}
              </button>
            </form>

            <p className="mt-6 text-xs text-slate-500 leading-relaxed">
              Access is restricted to authorized institutional administrators. Session credentials are held strictly in active memory and cleared on sign-out or reload.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
