import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertOctagon,
  ArrowRight,
  BarChart3,
  Clock,
  Download,
  FileText,
  Printer,
  RotateCcw,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { api, ApiError } from '../lib/api';
import type {
  AuthUser,
  IncidentSeverity,
  IncidentStatus,
  SecurityDashboardResponse,
} from '../types/student';

interface SecurityDashboardViewProps {
  token: string;
  user: AuthUser;
  onAuthError: (err: unknown) => boolean;
  onNotify: (message: string) => void;
  onOpenIncidents: () => void;
  onOpenAudit: () => void;
}

type DashboardTab = 'overview' | 'report';

function formatDurationHours(hours: number | null): string {
  if (hours === null) return 'Pending';
  if (hours < 1) {
    const mins = Math.max(1, Math.round(hours * 60));
    return `${mins} min`;
  }
  if (hours >= 24) {
    const days = Math.floor(hours / 24);
    const rem = Math.round((hours % 24) * 10) / 10;
    return rem > 0 ? `${days}d ${rem}h` : `${days}d`;
  }
  return `${hours.toFixed(1)} hrs`;
}

function severityTextClass(severity: IncidentSeverity): string {
  switch (severity) {
    case 'Critical':
      return 'text-rose-700 font-semibold';
    case 'High':
      return 'text-amber-700 font-semibold';
    case 'Medium':
      return 'text-blue-700 font-medium';
    case 'Low':
      return 'text-slate-600 font-medium';
  }
}

function severityBarClass(severity: IncidentSeverity): string {
  switch (severity) {
    case 'Critical':
      return 'bg-rose-600';
    case 'High':
      return 'bg-amber-600';
    case 'Medium':
      return 'bg-blue-600';
    case 'Low':
      return 'bg-slate-500';
  }
}

function statusTextClass(status: IncidentStatus): string {
  switch (status) {
    case 'Open':
      return 'text-rose-700';
    case 'Investigating':
      return 'text-amber-700';
    case 'Contained':
      return 'text-blue-700';
    case 'Resolved':
      return 'text-emerald-700';
    case 'Closed':
      return 'text-slate-600';
  }
}

function statusBarClass(status: IncidentStatus): string {
  switch (status) {
    case 'Open':
      return 'bg-rose-600';
    case 'Investigating':
      return 'bg-amber-500';
    case 'Contained':
      return 'bg-blue-600';
    case 'Resolved':
      return 'bg-emerald-600';
    case 'Closed':
      return 'bg-slate-500';
  }
}

function alertLabelClass(label: string): string {
  if (label.includes('Critical') || label.includes('Suspicious')) {
    return 'text-rose-700';
  }
  if (label.includes('High') || label.includes('Security')) {
    return 'text-amber-700';
  }
  return 'text-blue-700';
}

function formatUtcTimestamp(iso: string): string {
  if (!iso || iso.length < 16) return iso;
  return `${iso.slice(0, 10)} ${iso.slice(11, 16)} UTC`;
}

export function SecurityDashboardView({
  token,
  user,
  onAuthError,
  onNotify,
  onOpenIncidents,
  onOpenAudit,
}: SecurityDashboardViewProps) {
  const [activeTab, setActiveTab] = useState<DashboardTab>('overview');
  const [data, setData] = useState<SecurityDashboardResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  // Filters: severity, category, status, date range, search
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [severity, setSeverity] = useState('All');
  const [category, setCategory] = useState('All');
  const [status, setStatus] = useState('All');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [search]);

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await api.getSecurityDashboard(token, {
        search: debouncedSearch,
        severity,
        category,
        status,
        dateFrom,
        dateTo,
      });
      setData(result);
    } catch (err) {
      if (!onAuthError(err)) {
        setError(
          err instanceof ApiError
            ? err.message
            : 'Unable to load cybersecurity monitoring dashboard.'
        );
      }
    } finally {
      setLoading(false);
    }
  }, [
    token,
    debouncedSearch,
    severity,
    category,
    status,
    dateFrom,
    dateTo,
    onAuthError,
  ]);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  const hasActiveFilters =
    search.trim() !== '' ||
    severity !== 'All' ||
    category !== 'All' ||
    status !== 'All' ||
    dateFrom !== '' ||
    dateTo !== '';

  function handleResetFilters() {
    setSearch('');
    setDebouncedSearch('');
    setSeverity('All');
    setCategory('All');
    setStatus('All');
    setDateFrom('');
    setDateTo('');
  }

  async function handleExportCsv() {
    setExporting(true);
    try {
      await api.downloadIncidentReportCsv(token, {
        search: debouncedSearch,
        severity,
        category,
        status,
        dateFrom,
        dateTo,
      });
      onNotify('Cybersecurity incident report exported to CSV.');
    } catch (err) {
      if (!onAuthError(err)) {
        onNotify('Failed to export cybersecurity incident report.');
      }
    } finally {
      setExporting(false);
    }
  }

  function handlePrintReport() {
    window.print();
  }

  if (error) {
    return (
      <div className="bg-white border border-rose-200 rounded-xl p-6">
        <p className="text-sm font-medium text-rose-800">{error}</p>
        <button
          type="button"
          onClick={fetchDashboard}
          className="mt-3 px-4 py-2 rounded-lg bg-slate-900 text-xs font-medium text-white hover:bg-slate-800"
        >
          Retry Loading Dashboard
        </button>
      </div>
    );
  }

  const maxCategoryCount = Math.max(
    1,
    ...(data?.categoryBreakdown.map((c) => c.count) ?? [1])
  );
  const totalForBars = Math.max(1, data?.summary.totalIncidents ?? 1);

  return (
    <div className="space-y-6">
      {/* Header, View Switch & Report Export Controls */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Security Monitoring Dashboard &amp; Reporting
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Visual threat summaries, incident lifecycle tracking, analyst response performance, and exportable incident reports.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <div
              role="tablist"
              aria-label="Security monitoring views"
              className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'overview'}
                onClick={() => setActiveTab('overview')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  activeTab === 'overview'
                    ? 'bg-white text-slate-900 shadow-xs border border-slate-200'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>Security Dashboard</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'report'}
                onClick={() => setActiveTab('report')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  activeTab === 'report'
                    ? 'bg-white text-slate-900 shadow-xs border border-slate-200'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Generated Report</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handlePrintReport}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print Report</span>
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              disabled={exporting || !data || data.summary.totalIncidents === 0}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-700 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{exporting ? 'Exporting...' : 'Export Report (CSV)'}</span>
            </button>
          </div>
        </div>

        {/* Multi-Criteria Incident Filter Bar */}
        <div className="pt-4 border-t border-slate-200 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-6 gap-3">
          <div className="relative xl:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search code, incident title, or analyst..."
              aria-label="Search incident dashboard"
              className="w-full rounded-lg border border-slate-300 bg-white pl-10 pr-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          <select
            value={severity}
            onChange={(e) => setSeverity(e.target.value)}
            aria-label="Filter by severity"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          >
            <option value="All">All Severities</option>
            <option value="Critical">Critical</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>

          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label="Filter by category"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          >
            <option value="All">All Categories</option>
            {(data?.categories ?? []).map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            aria-label="Filter by status"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          >
            <option value="All">All Statuses</option>
            <option value="Open">Open</option>
            <option value="Investigating">Investigating</option>
            <option value="Contained">Contained</option>
            <option value="Resolved">Resolved</option>
            <option value="Closed">Closed</option>
          </select>

          <div className="flex items-center gap-2">
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              aria-label="Start date"
              title="From reported date"
              className="w-full min-w-0 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-mono text-slate-700 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              aria-label="End date"
              title="To reported date"
              className="w-full min-w-0 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-mono text-slate-700 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                title="Reset filters"
                aria-label="Reset filters"
                className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 shrink-0"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      {loading && !data ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
          {[1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className="bg-white border border-slate-200 rounded-xl p-5 h-28 animate-pulse"
            >
              <div className="h-3 w-24 bg-slate-200 rounded mb-4" />
              <div className="h-7 w-16 bg-slate-200 rounded" />
            </div>
          ))}
        </div>
      ) : data ? (
        <>
          {/* Core Incident Statistics (5 KPI Cards matching module specification) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">
                Total Incidents Reported
              </p>
              <p className="mt-2 font-display text-3xl font-semibold text-slate-900 tabular-nums">
                {data.summary.totalIncidents}
              </p>
              <p className="mt-2 text-xs text-slate-500 tabular-nums">
                {data.summary.openCount} open · {data.summary.overdueCount} overdue
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">
                Suspicious Activities Detected
              </p>
              <p className="mt-2 font-display text-3xl font-semibold text-amber-700 tabular-nums">
                {data.summary.suspiciousActivitiesCount}
              </p>
              <p className="mt-2 text-xs text-slate-500">
                Auth anomalies &amp; security flags
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">
                Critical &amp; High Severity
              </p>
              <p className="mt-2 font-display text-3xl font-semibold text-rose-700 tabular-nums">
                {data.summary.criticalAndHighCount}
              </p>
              <p className="mt-2 text-xs text-slate-500 tabular-nums">
                {data.severityBreakdown.find((s) => s.severity === 'Critical')
                  ?.count ?? 0}{' '}
                critical ·{' '}
                {data.severityBreakdown.find((s) => s.severity === 'High')
                  ?.count ?? 0}{' '}
                high
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">
                Under Investigation
              </p>
              <p className="mt-2 font-display text-3xl font-semibold text-blue-700 tabular-nums">
                {data.summary.investigatingCount}
              </p>
              <p className="mt-2 text-xs text-slate-500 tabular-nums">
                {data.summary.investigatingCount - data.summary.containedCount}{' '}
                investigating · {data.summary.containedCount} contained
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">
                Resolved &amp; Closed
              </p>
              <p className="mt-2 font-display text-3xl font-semibold text-emerald-700 tabular-nums">
                {data.summary.resolvedCount + data.summary.closedCount}
              </p>
              <p className="mt-2 text-xs text-slate-500 tabular-nums">
                {data.summary.resolvedCount} resolved · {data.summary.closedCount}{' '}
                closed
              </p>
            </div>
          </div>

          {activeTab === 'overview' ? (
            <>
              {/* Threat Visualization & Incident Status Monitoring */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Threat Visualization: Severity + Categories */}
                <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-6">
                  <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100">
                    <div>
                      <h3 className="font-display text-base font-semibold text-slate-900">
                        Threat Visualization by Severity &amp; Category
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Click any severity level or threat category to filter the monitoring view
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={onOpenIncidents}
                      className="text-xs font-medium text-blue-700 hover:text-blue-800 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                    >
                      <span>Manage incidents</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Severity Bars */}
                  <div className="space-y-3">
                    <p className="text-xs font-medium text-slate-500">
                      Incidents by Severity Level
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {data.severityBreakdown.map((item) => {
                        const pct = Math.round(
                          (item.count / totalForBars) * 100
                        );
                        const isSelected = severity === item.severity;
                        return (
                          <button
                            key={item.severity}
                            type="button"
                            onClick={() =>
                              setSeverity((prev) =>
                                prev === item.severity ? 'All' : item.severity
                              )
                            }
                            className={`text-left p-3 rounded-lg border transition-colors ${
                              isSelected
                                ? 'border-blue-600 bg-blue-50/40'
                                : 'border-slate-200 hover:bg-slate-50/80'
                            }`}
                          >
                            <div className="flex items-center justify-between text-xs mb-1.5">
                              <span className={severityTextClass(item.severity)}>
                                {item.severity}
                              </span>
                              <span className="font-mono text-slate-700 tabular-nums">
                                {item.count} ({pct}%)
                              </span>
                            </div>
                            <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all duration-300 ${severityBarClass(
                                  item.severity
                                )}`}
                                style={{
                                  width: `${item.count > 0 ? Math.max(8, pct) : 0}%`,
                                }}
                              />
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Category Distribution */}
                  <div className="pt-4 border-t border-slate-100 space-y-2.5">
                    <p className="text-xs font-medium text-slate-500">
                      Incidents by Threat Category
                    </p>
                    {data.categoryBreakdown.length === 0 ? (
                      <p className="text-sm text-slate-500 py-4">
                        No incidents match the selected filters.
                      </p>
                    ) : (
                      <div className="divide-y divide-slate-100">
                        {data.categoryBreakdown.map((cat) => {
                          const widthPct = Math.max(
                            8,
                            Math.round((cat.count / maxCategoryCount) * 100)
                          );
                          const isSelected = category === cat.category;
                          return (
                            <button
                              key={cat.category}
                              type="button"
                              onClick={() =>
                                setCategory((prev) =>
                                  prev === cat.category ? 'All' : cat.category
                                )
                              }
                              className={`w-full py-2.5 px-2 -mx-2 rounded-lg text-left transition-colors ${
                                isSelected
                                  ? 'bg-blue-50/60'
                                  : 'hover:bg-slate-50/80'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-4 text-xs mb-1.5">
                                <span className="font-medium text-slate-800 truncate">
                                  {cat.category}
                                </span>
                                <span className="font-mono text-slate-600 tabular-nums whitespace-nowrap shrink-0">
                                  {cat.count}{' '}
                                  {cat.count === 1 ? 'incident' : 'incidents'} ·{' '}
                                  {cat.criticalOrHighCount} high/critical
                                </span>
                              </div>
                              <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-slate-800 rounded-full transition-all duration-300"
                                  style={{ width: `${widthPct}%` }}
                                />
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                {/* Right Column: Incident Status Monitoring + Response Time Summary */}
                <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between space-y-6">
                  <div className="space-y-4">
                    <div className="pb-4 border-b border-slate-100">
                      <h3 className="font-display text-base font-semibold text-slate-900">
                        Incident Status Monitoring
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Open, investigating, contained, resolved, and closed distribution
                      </p>
                    </div>

                    {/* Stacked Status Proportion Bar */}
                    <div className="h-3 w-full bg-slate-100 rounded-full overflow-hidden flex">
                      {data.statusBreakdown.map((item) => {
                        const pct = (item.count / totalForBars) * 100;
                        if (pct <= 0) return null;
                        return (
                          <div
                            key={item.status}
                            title={`${item.status}: ${item.count}`}
                            className={`h-full ${statusBarClass(item.status)}`}
                            style={{ width: `${pct}%` }}
                          />
                        );
                      })}
                    </div>

                    <div className="divide-y divide-slate-100">
                      {data.statusBreakdown.map((item) => {
                        const pct = Math.round(
                          (item.count / totalForBars) * 100
                        );
                        const isSelected = status === item.status;
                        return (
                          <button
                            key={item.status}
                            type="button"
                            onClick={() =>
                              setStatus((prev) =>
                                prev === item.status ? 'All' : item.status
                              )
                            }
                            className={`w-full py-2.5 px-2 -mx-2 rounded-lg flex items-center justify-between text-sm transition-colors ${
                              isSelected
                                ? 'bg-blue-50/60'
                                : 'hover:bg-slate-50/80'
                            }`}
                          >
                            <span
                              className={`text-xs font-medium ${statusTextClass(
                                item.status
                              )}`}
                            >
                              {item.status}
                            </span>
                            <span className="font-mono text-xs text-slate-700 tabular-nums">
                              {item.count} ({pct}%)
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Response Time Tracking Highlights */}
                  <div className="pt-4 border-t border-slate-200 space-y-3">
                    <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                      <Clock className="w-3.5 h-3.5" />
                      <span>Response Time Tracking</span>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3">
                        <p className="text-xs text-slate-500">
                          Mean Time to Acknowledge
                        </p>
                        <p className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums">
                          {formatDurationHours(data.summary.avgAckHours)}
                        </p>
                      </div>
                      <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3">
                        <p className="text-xs text-slate-500">
                          Mean Time to Resolve
                        </p>
                        <p className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums">
                          {formatDurationHours(data.summary.avgResolutionHours)}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Analyst Performance & Recent Alerts */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Analyst Performance Monitoring */}
                <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
                    <div>
                      <h3 className="font-display text-base font-semibold text-slate-900">
                        Analyst Performance Monitoring
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Assignment workload, resolution progress, and average response speeds
                      </p>
                    </div>
                    <ShieldCheck className="w-4 h-4 text-slate-400 shrink-0" />
                  </div>

                  {data.analystPerformance.length === 0 ? (
                    <div className="p-8 text-center text-sm text-slate-500">
                      No analyst assignments found for the selected filters.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-600">
                            <th className="py-2.5 px-6 whitespace-nowrap">
                              Analyst
                            </th>
                            <th className="py-2.5 px-4 whitespace-nowrap text-right">
                              Assigned
                            </th>
                            <th className="py-2.5 px-4 whitespace-nowrap text-right">
                              Active
                            </th>
                            <th className="py-2.5 px-4 whitespace-nowrap text-right">
                              Resolved
                            </th>
                            <th className="py-2.5 px-4 whitespace-nowrap text-right">
                              Rate
                            </th>
                            <th className="py-2.5 px-4 whitespace-nowrap text-right">
                              Avg Ack
                            </th>
                            <th className="py-2.5 px-6 whitespace-nowrap text-right">
                              Avg Resolve
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-sm">
                          {data.analystPerformance.map((row) => (
                            <tr
                              key={row.analyst}
                              className="hover:bg-slate-50/80 transition-colors"
                            >
                              <td className="py-3 px-6 whitespace-nowrap">
                                <div className="font-medium text-slate-900">
                                  {row.analyst}
                                </div>
                                {row.analystEmail && (
                                  <div className="text-xs text-slate-500">
                                    {row.analystEmail}
                                  </div>
                                )}
                              </td>
                              <td className="py-3 px-4 font-mono text-xs text-slate-900 tabular-nums text-right whitespace-nowrap">
                                {row.totalAssigned}
                              </td>
                              <td className="py-3 px-4 font-mono text-xs text-amber-700 tabular-nums text-right whitespace-nowrap">
                                {row.openCount + row.investigatingCount}
                              </td>
                              <td className="py-3 px-4 font-mono text-xs text-emerald-700 tabular-nums text-right whitespace-nowrap">
                                {row.resolvedOrClosedCount}
                              </td>
                              <td className="py-3 px-4 font-mono text-xs font-medium text-slate-900 tabular-nums text-right whitespace-nowrap">
                                {row.resolutionRate}%
                              </td>
                              <td className="py-3 px-4 font-mono text-xs text-slate-700 tabular-nums text-right whitespace-nowrap">
                                {formatDurationHours(row.avgAckHours)}
                              </td>
                              <td className="py-3 px-6 font-mono text-xs text-slate-700 tabular-nums text-right whitespace-nowrap">
                                {formatDurationHours(row.avgResolutionHours)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* Recent Alerts & Suspicious Activity Feed */}
                <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
                  <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
                    <div>
                      <h3 className="font-display text-base font-semibold text-slate-900">
                        Recent Suspicious Activity Alerts
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Latest authentication failures &amp; security alerts
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={onOpenAudit}
                      className="text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap"
                    >
                      Audit logs
                    </button>
                  </div>

                  {data.recentAlerts.length === 0 ? (
                    <div className="p-8 text-center text-sm text-slate-500">
                      No suspicious activities detected in this window.
                    </div>
                  ) : (
                    <ul className="divide-y divide-slate-100 max-h-[420px] overflow-y-auto">
                      {data.recentAlerts.map((alert) => (
                        <li
                          key={alert.id}
                          className="px-6 py-3.5 hover:bg-slate-50/70 transition-colors"
                        >
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span
                              className={`font-semibold ${alertLabelClass(
                                alert.severityLabel
                              )}`}
                            >
                              {alert.severityLabel}
                            </span>
                            <span className="font-mono text-slate-500 tabular-nums">
                              {formatUtcTimestamp(alert.timestamp)}
                            </span>
                          </div>
                          <p className="mt-1 text-sm font-medium text-slate-900">
                            {alert.title}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-600 line-clamp-2">
                            {alert.summary}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            {alert.actorOrRecipient}
                            {alert.incidentCode ? ` · ${alert.incidentCode}` : ''}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              {/* Response Time Tracking Detail Table */}
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
                  <div>
                    <h3 className="font-display text-base font-semibold text-slate-900">
                      Incident Response Time Breakdown
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Time elapsed to acknowledge and resolve each reported incident
                    </p>
                  </div>
                  <Activity className="w-4 h-4 text-slate-400 shrink-0" />
                </div>

                {data.incidents.length === 0 ? (
                  <div className="p-10 text-center text-sm text-slate-500">
                    No incidents match the active filter criteria.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-600">
                          <th className="py-2.5 px-6 whitespace-nowrap">Code</th>
                          <th className="py-2.5 px-4 whitespace-nowrap">
                            Incident &amp; Category
                          </th>
                          <th className="py-2.5 px-4 whitespace-nowrap">
                            Severity
                          </th>
                          <th className="py-2.5 px-4 whitespace-nowrap">
                            Status
                          </th>
                          <th className="py-2.5 px-4 whitespace-nowrap">
                            Analyst
                          </th>
                          <th className="py-2.5 px-4 whitespace-nowrap text-right">
                            Ack Time
                          </th>
                          <th className="py-2.5 px-4 whitespace-nowrap text-right">
                            Resolution Time
                          </th>
                          <th className="py-2.5 px-6 whitespace-nowrap">
                            Due Date
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-sm">
                        {data.incidents.map((inc) => (
                          <tr
                            key={inc.incidentId}
                            className="hover:bg-slate-50/80 transition-colors"
                          >
                            <td className="py-3 px-6 font-mono text-xs font-medium text-slate-800 whitespace-nowrap">
                              {inc.incidentCode}
                            </td>
                            <td className="py-3 px-4 max-w-xs">
                              <div className="font-medium text-slate-900 truncate">
                                {inc.title}
                              </div>
                              <div className="text-xs text-slate-500 truncate">
                                {inc.category}
                              </div>
                            </td>
                            <td
                              className={`py-3 px-4 text-xs whitespace-nowrap ${severityTextClass(
                                inc.severity
                              )}`}
                            >
                              {inc.severity}
                            </td>
                            <td
                              className={`py-3 px-4 text-xs font-medium whitespace-nowrap ${statusTextClass(
                                inc.status
                              )}`}
                            >
                              {inc.status}
                            </td>
                            <td className="py-3 px-4 text-xs text-slate-700 whitespace-nowrap">
                              {inc.assignedAnalyst}
                            </td>
                            <td className="py-3 px-4 font-mono text-xs text-slate-800 tabular-nums text-right whitespace-nowrap">
                              {formatDurationHours(inc.ackHours)}
                            </td>
                            <td className="py-3 px-4 font-mono text-xs text-slate-800 tabular-nums text-right whitespace-nowrap">
                              {formatDurationHours(inc.resolutionHours)}
                            </td>
                            <td className="py-3 px-6 font-mono text-xs tabular-nums whitespace-nowrap">
                              <span
                                className={
                                  inc.isOverdue
                                    ? 'text-rose-700 font-semibold'
                                    : 'text-slate-700'
                                }
                              >
                                {inc.dueDate}
                                {inc.isOverdue ? ' (Overdue)' : ''}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          ) : (
            /* Tab 2: Formal Generated Cybersecurity Incident Report */
            <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-8">
              <div className="pb-6 border-b border-slate-200 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-blue-700">
                    University of Eastern Africa, Baraton · Security Operations Report
                  </p>
                  <h3 className="mt-1 font-display text-xl font-semibold text-slate-900">
                    Cybersecurity Incident &amp; Response Performance Report
                  </h3>
                  <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
                    Generated: {formatUtcTimestamp(data.generatedAt)} · Prepared by{' '}
                    {user.fullName} (@{user.username})
                  </p>
                </div>

                <div className="text-xs text-slate-600 space-y-1 sm:text-right">
                  <p>
                    Scope:{' '}
                    <span className="font-medium text-slate-900">
                      Severity={severity}, Category={category}, Status={status}
                    </span>
                  </p>
                  {(dateFrom || dateTo) && (
                    <p className="font-mono">
                      Period: {dateFrom || 'Start'} to {dateTo || 'Present'}
                    </p>
                  )}
                </div>
              </div>

              {/* Report Executive Summary */}
              <div>
                <h4 className="font-display text-sm font-semibold text-slate-900 mb-3">
                  1. Executive Summary
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 border border-slate-200 rounded-lg p-4 bg-slate-50/50">
                  <div>
                    <p className="text-xs text-slate-500">Total Incidents</p>
                    <p className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums">
                      {data.summary.totalIncidents}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">
                      Critical &amp; High Alerts
                    </p>
                    <p className="mt-1 font-mono text-lg font-semibold text-rose-700 tabular-nums">
                      {data.summary.criticalAndHighCount}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Mean Ack Time</p>
                    <p className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums">
                      {formatDurationHours(data.summary.avgAckHours)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Mean Resolve Time</p>
                    <p className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums">
                      {formatDurationHours(data.summary.avgResolutionHours)}
                    </p>
                  </div>
                </div>
              </div>

              {/* Report Threat & Status Matrices */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <h4 className="font-display text-sm font-semibold text-slate-900 mb-3">
                    2. Incident Breakdown by Severity &amp; Status
                  </h4>
                  <div className="border border-slate-200 rounded-lg divide-y divide-slate-100 text-sm">
                    {data.severityBreakdown.map((item) => (
                      <div
                        key={item.severity}
                        className="px-4 py-2.5 flex items-center justify-between"
                      >
                        <span className={severityTextClass(item.severity)}>
                          {item.severity} Severity
                        </span>
                        <span className="font-mono text-xs text-slate-800 tabular-nums">
                          {item.count}
                        </span>
                      </div>
                    ))}
                    {data.statusBreakdown.map((item) => (
                      <div
                        key={item.status}
                        className="px-4 py-2.5 flex items-center justify-between bg-slate-50/40"
                      >
                        <span className="text-xs text-slate-700">
                          Status: {item.status}
                        </span>
                        <span className="font-mono text-xs text-slate-800 tabular-nums">
                          {item.count}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <h4 className="font-display text-sm font-semibold text-slate-900 mb-3">
                    3. Analyst Response Summary
                  </h4>
                  <div className="border border-slate-200 rounded-lg divide-y divide-slate-100 text-sm">
                    {data.analystPerformance.length === 0 ? (
                      <p className="p-4 text-xs text-slate-500">
                        No analyst assignment data in scope.
                      </p>
                    ) : (
                      data.analystPerformance.map((a) => (
                        <div
                          key={a.analyst}
                          className="px-4 py-2.5 flex items-center justify-between gap-4"
                        >
                          <div>
                            <p className="font-medium text-slate-900 text-xs">
                              {a.analyst}
                            </p>
                            <p className="text-xs text-slate-500 tabular-nums">
                              {a.resolvedOrClosedCount} of {a.totalAssigned}{' '}
                              finalized ({a.resolutionRate}%)
                            </p>
                          </div>
                          <span className="font-mono text-xs text-slate-700 tabular-nums text-right">
                            Ack {formatDurationHours(a.avgAckHours)} · Res{' '}
                            {formatDurationHours(a.avgResolutionHours)}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>

              {/* Report Incident Register */}
              <div>
                <h4 className="font-display text-sm font-semibold text-slate-900 mb-3">
                  4. Documented Incident Records ({data.incidents.length})
                </h4>
                {data.incidents.length === 0 ? (
                  <div className="border border-slate-200 rounded-lg p-6 text-center text-sm text-slate-500">
                    <AlertOctagon className="w-5 h-5 text-slate-400 mx-auto mb-2" />
                    No incident records match the current report filters.
                  </div>
                ) : (
                  <div className="border border-slate-200 rounded-lg overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                          <th className="py-2.5 px-4 whitespace-nowrap">Code</th>
                          <th className="py-2.5 px-4 whitespace-nowrap">Title</th>
                          <th className="py-2.5 px-4 whitespace-nowrap">
                            Category
                          </th>
                          <th className="py-2.5 px-4 whitespace-nowrap">
                            Severity
                          </th>
                          <th className="py-2.5 px-4 whitespace-nowrap">
                            Status
                          </th>
                          <th className="py-2.5 px-4 whitespace-nowrap">
                            Analyst
                          </th>
                          <th className="py-2.5 px-4 whitespace-nowrap text-right">
                            Ack / Resolve
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-xs">
                        {data.incidents.map((inc) => (
                          <tr key={inc.incidentId}>
                            <td className="py-2.5 px-4 font-mono text-slate-800 whitespace-nowrap">
                              {inc.incidentCode}
                            </td>
                            <td className="py-2.5 px-4 font-medium text-slate-900">
                              {inc.title}
                            </td>
                            <td className="py-2.5 px-4 text-slate-600 whitespace-nowrap">
                              {inc.category}
                            </td>
                            <td
                              className={`py-2.5 px-4 whitespace-nowrap ${severityTextClass(
                                inc.severity
                              )}`}
                            >
                              {inc.severity}
                            </td>
                            <td
                              className={`py-2.5 px-4 font-medium whitespace-nowrap ${statusTextClass(
                                inc.status
                              )}`}
                            >
                              {inc.status}
                            </td>
                            <td className="py-2.5 px-4 text-slate-700 whitespace-nowrap">
                              {inc.assignedAnalyst}
                            </td>
                            <td className="py-2.5 px-4 font-mono text-slate-700 tabular-nums text-right whitespace-nowrap">
                              {formatDurationHours(inc.ackHours)} /{' '}
                              {formatDurationHours(inc.resolutionHours)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      ) : null}
    </div>
  );
}
