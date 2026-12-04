import { useState, type FormEvent } from 'react';
import { api, ApiError } from '../lib/api';
import type { AuthStatusResponse, AuthUser } from '../types/student';

interface AdminAccountViewProps {
  user: AuthUser;
  authStatus: AuthStatusResponse;
  token: string;
  onSessionUpdated: (token: string, user: AuthUser) => void;
  onSignOut: () => void;
}

export function AdminAccountView({
  user,
  authStatus,
  token,
  onSessionUpdated,
  onSignOut,
}: AdminAccountViewProps) {
  const [username, setUsername] = useState(user.username);
  const [fullName, setFullName] = useState(user.fullName);
  const [email, setEmail] = useState(user.email);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (newPassword.length > 0) {
      if (newPassword.length < 8) {
        setError('New password must be at least 8 characters.');
        return;
      }
      if (newPassword !== confirmPassword) {
        setError('New passwords do not match.');
        return;
      }
    }

    setSaving(true);
    try {
      const res = await api.updateAdminProfile(token, {
        currentPassword,
        newPassword: newPassword.length > 0 ? newPassword : undefined,
        username: username.trim(),
        fullName: fullName.trim(),
        email: email.trim(),
      });
      onSessionUpdated(res.token, res.user);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setSuccess('Administrator account information updated successfully.');
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Unable to update administrator account.');
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <h2 className="font-display text-base font-semibold text-slate-900">
          Active Administrator Session
        </h2>
        <p className="text-xs text-slate-500 mt-1">
          Current registrar credentials authorized for student record operations
        </p>

        <dl className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-100 text-sm">
          <div>
            <dt className="text-xs text-slate-500">Username</dt>
            <dd className="mt-1 font-mono text-xs text-slate-900">
              {user.username}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Administrator Name</dt>
            <dd className="mt-1 font-medium text-slate-900">{user.fullName}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Institutional Email</dt>
            <dd className="mt-1 text-slate-900">{user.email}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Authentication Mode</dt>
            <dd className="mt-1 text-slate-900">
              {authStatus.envPasscodeActive
                ? 'Environment Secret Passcode'
                : 'Hashed Administrator Account'}
            </dd>
          </div>
        </dl>

        <div className="mt-6 pt-4 border-t border-slate-100 flex justify-end">
          <button
            type="button"
            onClick={onSignOut}
            className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
          >
            Sign Out of Session
          </button>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <h2 className="font-display text-base font-semibold text-slate-900">
          Manage Administrator Account
        </h2>
        <p className="text-xs text-slate-500 mt-1">
          {authStatus.envPasscodeActive
            ? 'Account credential changes are managed in the server environment secret configuration while ADMIN_PASSCODE is active.'
            : 'Update administrator username, display name, email, or rotate your password.'}
        </p>

        {!authStatus.envPasscodeActive && (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {error && (
              <div
                role="alert"
                className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
              >
                {error}
              </div>
            )}
            {success && (
              <div
                role="status"
                className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
              >
                {success}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="acct-username"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Username
                </label>
                <input
                  id="acct-username"
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>
              <div>
                <label
                  htmlFor="acct-fullname"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Full Name
                </label>
                <input
                  id="acct-fullname"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="acct-email"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Institutional Email
              </label>
              <input
                id="acct-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>

            <div>
              <label
                htmlFor="acct-current-pw"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Current Password (required to confirm changes)
              </label>
              <input
                id="acct-current-pw"
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="acct-new-pw"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  New Password (optional)
                </label>
                <input
                  id="acct-new-pw"
                  type="password"
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Leave blank to keep current"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>
              <div>
                <label
                  htmlFor="acct-confirm-pw"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Confirm New Password
                </label>
                <input
                  id="acct-confirm-pw"
                  type="password"
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-lg bg-blue-700 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-60 transition-colors"
              >
                {saving ? 'Saving...' : 'Save Account Changes'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
