import { useCallback, useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  History,
  KeyRound,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { api, ApiError } from '../lib/api';
import type {
  AuditCategory,
  AuditLogEntry,
  AuditLogListResponse,
  AuditOutcome,
} from '../types/student';

interface AuditTrailViewProps {
  token: string;
  onAuthError: (err: unknown) => boolean;
  onNotify: (message: string) => void;
}

type AuditTab = 'all' | 'login_history';

function outcomeTextClass(outcome: AuditOutcome): string {
  switch (outcome) {
    case 'success':
      return 'text-emerald-700';
    case 'warning':
      return 'text-amber-700';
    case 'failure':
      return 'text-rose-700';
  }
}

function outcomeLabel(outcome: AuditOutcome): string {
  switch (outcome) {
    case 'success':
      return 'Success';
    case 'warning':
      return 'Alert';
    case 'failure':
      return 'Failed';
  }
}

function categoryLabel(category: AuditCategory): string {
  switch (category) {
    case 'auth':
      return 'Authentication';
    case 'incident':
      return 'Incident';
    case 'student':
      return 'Student Record';
    case 'account':
      return 'Admin Account';
  }
}

function formatUtcTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return `${iso.slice(0, 10)} ${iso.slice(11, 19)} UTC`;
}

export function AuditTrailView({
  token,
  onAuthError,
  onNotify,
}: AuditTrailViewProps) {
  const [activeTab, setActiveTab] = useState<AuditTab>('all');
  const [data, setData] = useState<AuditLogListResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [category, setCategory] = useState<string>('all');
  const [outcome, setOutcome] = useState<string>('all');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [exporting, setExporting] = useState(false);
  const [selectedEntry, setSelectedEntry] = useState<AuditLogEntry | null>(
    null
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [search]);

  const effectiveCategory = activeTab === 'login_history' ? 'auth' : category;

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await api.listAuditLogs(token, {
        search: debouncedSearch,
        category: effectiveCategory,
        outcome,
        page,
        pageSize,
      });
      setData(result);
    } catch (err) {
      if (!onAuthError(err)) {
        setError(
          err instanceof ApiError
            ? err.message
            : 'Unable to load audit trail records.'
        );
      }
    } finally {
      setLoading(false);
    }
  }, [token, debouncedSearch, effectiveCategory, outcome, page, pageSize, onAuthError]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  function handleTabChange(nextTab: AuditTab) {
    setActiveTab(nextTab);
    setPage(1);
    if (nextTab === 'login_history') {
      setCategory('auth');
    } else if (category === 'auth') {
      setCategory('all');
    }
  }

  function handleResetFilters() {
    setSearch('');
    setDebouncedSearch('');
    setOutcome('all');
    if (activeTab === 'all') {
      setCategory('all');
    }
    setPage(1);
  }

  async function handleExportCsv() {
    setExporting(true);
    try {
      await api.downloadAuditCsv(token, {
        search: debouncedSearch,
        category: effectiveCategory,
        outcome,
      });
      onNotify('Audit trail exported to CSV.');
      fetchLogs();
    } catch (err) {
      if (!onAuthError(err)) {
        onNotify('Failed to export audit trail.');
      }
    } finally {
      setExporting(false);
    }
  }

  const hasFilters =
    search.trim() !== '' ||
    outcome !== 'all' ||
    (activeTab === 'all' && category !== 'all');

  return (
    <div className="space-y-6">
      {/* Header & Summary Strip */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Audit Trail &amp; Login History
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Immutable accountability log covering administrator sign-ins, failed authentication attempts, security incident mutations, and student registry actions.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Audit views"
            className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1 shrink-0 self-start"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'all'}
              onClick={() => handleTabChange('all')}
              className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                activeTab === 'all'
                  ? 'bg-white text-slate-900 shadow-xs border border-slate-200'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              <span>All Activity Logs</span>
              {data && (
                <span className="font-mono tabular-nums text-slate-500">
                  {data.categoryCounts.all}
                </span>
              )}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'login_history'}
              onClick={() => handleTabChange('login_history')}
              className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                activeTab === 'login_history'
                  ? 'bg-white text-slate-900 shadow-xs border border-slate-200'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>Login History</span>
              {data && (
                <span className="font-mono tabular-nums text-slate-500">
                  {data.categoryCounts.auth}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Category Breakdown Metrics */}
        {data && (
          <div className="mt-5 pt-5 border-t border-slate-200 grid grid-cols-2 sm:grid-cols-5 gap-4">
            <div>
              <p className="text-xs text-slate-500">Total Logged Events</p>
              <p className="mt-1 font-display text-xl font-semibold text-slate-900 tabular-nums">
                {data.categoryCounts.all}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Auth &amp; Login Events</p>
              <p className="mt-1 font-display text-xl font-semibold text-slate-900 tabular-nums">
                {data.categoryCounts.auth}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Incident Tracking</p>
              <p className="mt-1 font-display text-xl font-semibold text-slate-900 tabular-nums">
                {data.categoryCounts.incident}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Student Registry</p>
              <p className="mt-1 font-display text-xl font-semibold text-slate-900 tabular-nums">
                {data.categoryCounts.student}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Admin Account</p>
              <p className="mt-1 font-display text-xl font-semibold text-slate-900 tabular-nums">
                {data.categoryCounts.account}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Audit Records Search & Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center gap-3">
            <div className="relative flex-1 min-w-[240px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={
                  activeTab === 'login_history'
                    ? 'Search login history by username, IP address, or status...'
                    : 'Search audit logs by actor, action, incident code, student ID, summary, or IP...'
                }
                aria-label="Search audit records"
                className="w-full rounded-lg border border-slate-300 bg-white pl-10 pr-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {activeTab === 'all' && (
                <select
                  value={category}
                  onChange={(e) => {
                    setCategory(e.target.value);
                    setPage(1);
                  }}
                  aria-label="Filter by activity category"
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                >
                  <option value="all">All Categories</option>
                  <option value="auth">Authentication &amp; Login</option>
                  <option value="incident">Security Incidents</option>
                  <option value="student">Student Records</option>
                  <option value="account">Admin Account</option>
                </select>
              )}

              <select
                value={outcome}
                onChange={(e) => {
                  setOutcome(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter by outcome"
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              >
                <option value="all">All Outcomes</option>
                <option value="success">Success</option>
                <option value="warning">Alert / Warning</option>
                <option value="failure">Failed</option>
              </select>

              {hasFilters && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleExportCsv}
                disabled={exporting || !data || data.total === 0}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{exporting ? 'Exporting...' : 'Download Audit CSV'}</span>
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="tabular-nums">
              {data
                ? `Showing ${data.items.length} of ${data.total} matching ${
                    data.total === 1 ? 'entry' : 'entries'
                  }`
                : 'Loading audit logs...'}
            </span>
            {activeTab === 'login_history' && (
              <span>Showing authentication &amp; session events only</span>
            )}
          </div>
        </div>

        {error && (
          <div className="p-8 text-center">
            <p className="text-sm font-medium text-rose-700">{error}</p>
            <button
              type="button"
              onClick={fetchLogs}
              className="mt-3 px-4 py-2 rounded-lg bg-slate-900 text-xs font-medium text-white hover:bg-slate-800"
            >
              Retry Query
            </button>
          </div>
        )}

        {!error && loading && !data && (
          <div className="p-8 text-center text-sm text-slate-500">
            Loading audit records...
          </div>
        )}

        {!error && data && data.items.length === 0 && (
          <div className="px-6 py-14 text-center max-w-md mx-auto">
            <p className="font-display text-base font-semibold text-slate-900">
              No matching audit records found
            </p>
            <p className="mt-1.5 text-sm text-slate-500">
              Adjust your search keywords or clear filters to inspect recorded system activity.
            </p>
            {hasFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="mt-4 px-4 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Clear Filters
              </button>
            )}
          </div>
        )}

        {!error && data && data.items.length > 0 && (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-600">
                    <th className="py-2.5 px-5 whitespace-nowrap">Timestamp</th>
                    <th className="py-2.5 px-4 whitespace-nowrap">Category</th>
                    <th className="py-2.5 px-4 whitespace-nowrap">Action</th>
                    <th className="py-2.5 px-4 whitespace-nowrap">Actor</th>
                    <th className="py-2.5 px-4 whitespace-nowrap">Target</th>
                    <th className="py-2.5 px-4 whitespace-nowrap">Summary</th>
                    <th className="py-2.5 px-4 whitespace-nowrap">IP Address</th>
                    <th className="py-2.5 px-5 whitespace-nowrap text-right">
                      Outcome
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {data.items.map((entry) => (
                    <tr
                      key={entry.id}
                      onClick={() => setSelectedEntry(entry)}
                      className="hover:bg-slate-50/90 transition-colors cursor-pointer"
                    >
                      <td className="py-2.5 px-5 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                        {formatUtcTimestamp(entry.timestamp)}
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-700 whitespace-nowrap">
                        {categoryLabel(entry.category)}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-xs font-medium text-slate-800 whitespace-nowrap">
                        {entry.action}
                      </td>
                      <td className="py-2.5 px-4 text-xs font-medium text-slate-900 whitespace-nowrap">
                        {entry.actor}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-xs text-slate-700 whitespace-nowrap">
                        {entry.target}
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-700 max-w-md truncate">
                        {entry.summary}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                        {entry.ipAddress}
                      </td>
                      <td
                        className={`py-2.5 px-5 text-xs font-medium text-right whitespace-nowrap ${outcomeTextClass(
                          entry.outcome
                        )}`}
                      >
                        {outcomeLabel(entry.outcome)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="px-5 py-3.5 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4 bg-slate-50/40">
              <div className="flex items-center gap-3">
                <span className="text-xs text-slate-600 tabular-nums">
                  Page {page} of {data.totalPages}
                </span>
                <select
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setPage(1);
                  }}
                  aria-label="Audit rows per page"
                  className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700 focus:border-blue-600 focus:outline-none"
                >
                  <option value={15}>15 per page</option>
                  <option value={30}>30 per page</option>
                  <option value={50}>50 per page</option>
                </select>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Previous</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.min(data.totalPages, p + 1))}
                  disabled={page >= data.totalPages}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
                >
                  <span>Next</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Audit Record Detail Modal */}
      {selectedEntry && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50"
          role="dialog"
          aria-modal="true"
          aria-labelledby="audit-detail-title"
        >
          <div className="w-full max-w-lg bg-white border border-slate-200 rounded-xl p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200">
              <div>
                <p className="font-mono text-xs text-slate-500">
                  {selectedEntry.action} · {formatUtcTimestamp(selectedEntry.timestamp)}
                </p>
                <h3
                  id="audit-detail-title"
                  className="mt-1 font-display text-base font-semibold text-slate-900"
                >
                  {selectedEntry.summary}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedEntry(null)}
                aria-label="Close audit detail"
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <dl className="mt-4 grid grid-cols-2 gap-4 text-sm">
              <div>
                <dt className="text-xs text-slate-500">Category</dt>
                <dd className="mt-0.5 font-medium text-slate-900">
                  {categoryLabel(selectedEntry.category)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Outcome</dt>
                <dd
                  className={`mt-0.5 font-medium ${outcomeTextClass(
                    selectedEntry.outcome
                  )}`}
                >
                  {outcomeLabel(selectedEntry.outcome)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Actor</dt>
                <dd className="mt-0.5 font-medium text-slate-900">
                  {selectedEntry.actor}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Target Reference</dt>
                <dd className="mt-0.5 font-mono text-xs text-slate-900">
                  {selectedEntry.target}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Source IP Address</dt>
                <dd className="mt-0.5 font-mono text-xs text-slate-900 tabular-nums">
                  {selectedEntry.ipAddress}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Audit Event ID</dt>
                <dd className="mt-0.5 font-mono text-xs text-slate-600">
                  {selectedEntry.id}
                </dd>
              </div>
            </dl>

            <div className="mt-4 pt-4 border-t border-slate-200">
              <p className="text-xs text-slate-500">Recorded Details</p>
              <p className="mt-1 text-sm text-slate-700 leading-relaxed">
                {selectedEntry.details || 'No additional contextual notes recorded.'}
              </p>
            </div>

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedEntry(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
