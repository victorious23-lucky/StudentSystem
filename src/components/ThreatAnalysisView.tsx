import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Brain,
  CheckCircle2,
  Clock,
  Edit3,
  FileSearch,
  Info,
  ListChecks,
  Search,
  Send,
  ShieldAlert,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { api, ApiError } from '../lib/api';
import type {
  AiConfidenceLevel,
  AiReviewDecision,
  AiReviewStatus,
  IncidentSeverity,
  SuspiciousEventPreset,
  ThreatAnalysisListResponse,
  ThreatAnalysisRecord,
} from '../types/student';

interface ThreatAnalysisViewProps {
  token: string;
  onAuthError: (err: unknown) => boolean;
  onNotify: (message: string) => void;
  onOpenIncidents: () => void;
  onUnreadCountRefresh: () => void;
}

const THREAT_CATEGORIES = [
  'Brute-Force / Credential Attack',
  'Authentication Security',
  'Data Exfiltration',
  'Phishing & Social Engineering',
  'Access Control & Privilege',
  'Malware & Endpoint',
  'Infrastructure & Availability',
  'Insider Threat & Policy Violation',
];

const SEVERITIES: IncidentSeverity[] = ['Critical', 'High', 'Medium', 'Low'];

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

function confidenceTextClass(level: AiConfidenceLevel): string {
  switch (level) {
    case 'High':
      return 'text-emerald-700 font-semibold';
    case 'Medium':
      return 'text-amber-700 font-semibold';
    case 'Low':
      return 'text-rose-700 font-semibold';
  }
}

function confidenceBarClass(level: AiConfidenceLevel): string {
  switch (level) {
    case 'High':
      return 'bg-emerald-600';
    case 'Medium':
      return 'bg-amber-500';
    case 'Low':
      return 'bg-rose-600';
  }
}

function reviewStatusLabel(status: AiReviewStatus): string {
  switch (status) {
    case 'pending_review':
      return 'Pending Human Review';
    case 'accepted':
      return 'Accepted by Analyst';
    case 'corrected':
      return 'Corrected by Analyst';
    case 'dismissed':
      return 'Dismissed';
    case 'escalated':
      return 'Escalated to Incident';
  }
}

function reviewStatusClass(status: AiReviewStatus): string {
  switch (status) {
    case 'pending_review':
      return 'text-amber-700 font-semibold';
    case 'accepted':
      return 'text-emerald-700 font-semibold';
    case 'corrected':
      return 'text-blue-700 font-semibold';
    case 'dismissed':
      return 'text-slate-500 font-medium';
    case 'escalated':
      return 'text-rose-700 font-semibold';
  }
}

function formatUtcTimestamp(iso: string): string {
  if (!iso || iso.length < 16) return iso;
  return `${iso.slice(0, 10)} ${iso.slice(11, 16)} UTC`;
}

function defaultDueDateIso(daysAhead = 3): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + daysAhead);
  return d.toISOString().slice(0, 10);
}

export function ThreatAnalysisView({
  token,
  onAuthError,
  onNotify,
  onOpenIncidents,
  onUnreadCountRefresh,
}: ThreatAnalysisViewProps) {
  const [data, setData] = useState<ThreatAnalysisListResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Filters for analysis history
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [reviewFilter, setReviewFilter] = useState('all');
  const [severityFilter, setSeverityFilter] = useState('All');

  // Selected analysis record
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Submission form state
  const [eventTitle, setEventTitle] = useState('');
  const [eventSource, setEventSource] = useState('Authentication Gateway Telemetry');
  const [rawEvidence, setRawEvidence] = useState('');
  const [sourceIncidentId, setSourceIncidentId] = useState<string | undefined>(
    undefined
  );
  const [sourceIncidentCode, setSourceIncidentCode] = useState<string | undefined>(
    undefined
  );
  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);

  // Human review form state
  const [decision, setDecision] = useState<AiReviewDecision>('accepted');
  const [finalCategory, setFinalCategory] = useState(THREAT_CATEGORIES[0]);
  const [finalSeverity, setFinalSeverity] = useState<IncidentSeverity>('High');
  const [reviewerNotes, setReviewerNotes] = useState('');
  const [createIncident, setCreateIncident] = useState(false);
  const [assignedAnalyst, setAssignedAnalyst] = useState('Faith Kamau');
  const [assignedAnalystEmail, setAssignedAnalystEmail] = useState(
    'faith.kamau@ueab.ac.ke'
  );
  const [dueDate, setDueDate] = useState(() => defaultDueDateIso(3));
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [search]);

  const fetchAnalyses = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await api.listThreatAnalyses(token, {
        search: debouncedSearch,
        reviewStatus: reviewFilter,
        severity: severityFilter,
      });
      setData(res);
      setSelectedId((prev) => {
        if (prev && res.items.some((item) => item.id === prev)) {
          return prev;
        }
        return res.items[0]?.id ?? null;
      });
    } catch (err) {
      if (!onAuthError(err)) {
        setLoadError(
          err instanceof ApiError
            ? err.message
            : 'Unable to load AI threat analysis history.'
        );
      }
    } finally {
      setLoading(false);
    }
  }, [token, debouncedSearch, reviewFilter, severityFilter, onAuthError]);

  useEffect(() => {
    fetchAnalyses();
  }, [fetchAnalyses]);

  const selectedAnalysis: ThreatAnalysisRecord | null =
    data?.items.find((item) => item.id === selectedId) ?? data?.items[0] ?? null;

  // Sync review editor defaults whenever selected analysis changes
  useEffect(() => {
    if (!selectedAnalysis) return;
    setDecision(
      selectedAnalysis.reviewStatus === 'pending_review'
        ? 'accepted'
        : selectedAnalysis.reviewStatus
    );
    setFinalCategory(
      selectedAnalysis.finalCategory ?? selectedAnalysis.suggestedCategory
    );
    setFinalSeverity(
      selectedAnalysis.finalSeverity ?? selectedAnalysis.recommendedSeverity
    );
    setReviewerNotes(selectedAnalysis.reviewerNotes ?? '');
    setCreateIncident(false);
    setReviewError(null);
  }, [selectedAnalysis?.id, selectedAnalysis?.reviewedAt]);

  function handleLoadPreset(preset: SuspiciousEventPreset) {
    setEventTitle(preset.title);
    setEventSource(preset.source);
    setRawEvidence(preset.evidence);
    setSourceIncidentId(preset.incidentId);
    setSourceIncidentCode(preset.incidentCode);
    setAnalyzeError(null);
  }

  async function handleAnalyzeSubmit(e: React.FormEvent) {
    e.preventDefault();
    setAnalyzing(true);
    setAnalyzeError(null);
    try {
      const created = await api.analyzeThreatEvent(token, {
        eventTitle,
        eventSource,
        rawEvidence,
        sourceIncidentId,
        sourceIncidentCode,
      });
      setEventTitle('');
      setRawEvidence('');
      setSourceIncidentId(undefined);
      setSourceIncidentCode(undefined);
      await fetchAnalyses();
      setSelectedId(created.id);
      onNotify(
        `AI advisory assessment ${created.analysisCode} generated and queued for human review.`
      );
    } catch (err) {
      if (!onAuthError(err)) {
        setAnalyzeError(
          err instanceof ApiError
            ? err.message
            : 'Unable to complete AI threat analysis.'
        );
      }
    } finally {
      setAnalyzing(false);
    }
  }

  async function handleReviewSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedAnalysis) return;
    setReviewSubmitting(true);
    setReviewError(null);
    try {
      const result = await api.reviewThreatAnalysis(token, selectedAnalysis.id, {
        decision,
        finalCategory,
        finalSeverity,
        reviewerNotes,
        createIncident: decision === 'escalated' ? true : createIncident,
        assignedAnalyst,
        assignedAnalystEmail,
        dueDate,
      });
      await fetchAnalyses();
      setSelectedId(result.analysis.id);
      onUnreadCountRefresh();
      if (result.createdIncident) {
        onNotify(
          `Human decision recorded (${decision}) and incident ${result.createdIncident.incidentCode} updated.`
        );
      } else {
        onNotify(
          `Human review decision (${decision}) saved for ${result.analysis.analysisCode}.`
        );
      }
    } catch (err) {
      if (!onAuthError(err)) {
        setReviewError(
          err instanceof ApiError
            ? err.message
            : 'Unable to record analyst review decision.'
        );
      }
    } finally {
      setReviewSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Human-in-the-Loop Governance Notice */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-blue-50 border border-blue-100 flex items-center justify-center shrink-0 mt-0.5">
            <Brain className="w-4 h-4 text-blue-700" />
          </div>
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              AI-Assisted Threat Analysis &amp; Human Review
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              AI analyzes suspicious telemetry to recommend threat classifications, severity, evidence summaries, and investigation steps.{' '}
              <span className="font-medium text-slate-900">
                All AI outputs are advisory only and never execute automated security actions without explicit analyst review.
              </span>
            </p>
          </div>
        </div>

        {data && (
          <div className="flex items-center gap-5 text-xs shrink-0 border-t md:border-t-0 pt-3 md:pt-0 border-slate-100">
            <div>
              <span className="text-slate-500 block">Pending Review</span>
              <span className="font-mono text-base font-semibold text-amber-700 tabular-nums">
                {data.counts.pending_review}
              </span>
            </div>
            <div>
              <span className="text-slate-500 block">Reviewed</span>
              <span className="font-mono text-base font-semibold text-slate-900 tabular-nums">
                {data.counts.accepted +
                  data.counts.corrected +
                  data.counts.dismissed +
                  data.counts.escalated}
              </span>
            </div>
            <div>
              <span className="text-slate-500 block">Escalated</span>
              <span className="font-mono text-base font-semibold text-rose-700 tabular-nums">
                {data.counts.escalated}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Event Submission & Quick-Load Detected Telemetry */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="pb-4 border-b border-slate-100">
            <h3 className="font-display text-base font-semibold text-slate-900">
              Analyze Suspicious Activity
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Submit raw logs or load a detected security event for Gemini threat classification.
            </p>
          </div>

          {/* Quick-Load Suspicious Event Presets */}
          {data && data.recentSuspiciousEvents.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-medium text-slate-600">
                Load Detected Event or Sample Telemetry
              </p>
              <div className="max-h-40 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-lg">
                {data.recentSuspiciousEvents.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleLoadPreset(preset)}
                    className="w-full px-3 py-2 text-left hover:bg-slate-50 transition-colors flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-slate-800 truncate">
                        {preset.label}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {preset.source}
                      </p>
                    </div>
                    <span className="text-[11px] font-medium text-blue-700 shrink-0">
                      Load
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <form onSubmit={handleAnalyzeSubmit} className="space-y-4">
            {analyzeError && (
              <div
                role="alert"
                className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800"
              >
                {analyzeError}
              </div>
            )}

            <div>
              <label
                htmlFor="ai-event-title"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Suspicious Activity Title
              </label>
              <input
                id="ai-event-title"
                type="text"
                required
                minLength={3}
                maxLength={140}
                value={eventTitle}
                onChange={(e) => setEventTitle(e.target.value)}
                placeholder="e.g., Repeated Failed Logins Against Registrar Account"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="ai-event-source"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Detection Source
                </label>
                <input
                  id="ai-event-source"
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  value={eventSource}
                  onChange={(e) => setEventSource(e.target.value)}
                  placeholder="e.g., IDS / Audit Trail"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>

              <div>
                <label
                  htmlFor="ai-linked-code"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Linked Incident (Optional)
                </label>
                <input
                  id="ai-linked-code"
                  type="text"
                  value={sourceIncidentCode ?? ''}
                  onChange={(e) =>
                    setSourceIncidentCode(e.target.value || undefined)
                  }
                  placeholder="e.g., INC-2026-001"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="ai-raw-evidence"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Security Event Logs &amp; Evidence
              </label>
              <textarea
                id="ai-raw-evidence"
                required
                minLength={10}
                maxLength={4000}
                rows={5}
                value={rawEvidence}
                onChange={(e) => setRawEvidence(e.target.value)}
                placeholder="Paste authentication logs, failed login counts, IP addresses, export actions, or anomaly telemetry..."
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>

            <button
              type="submit"
              disabled={analyzing}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-blue-700 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-60 transition-colors"
            >
              <Send className="w-3.5 h-3.5" />
              <span>
                {analyzing
                  ? 'Analyzing Telemetry with AI...'
                  : 'Run AI Threat Assessment'}
              </span>
            </button>
          </form>
        </div>

        {/* AI Analysis History List */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
          <div className="p-5 border-b border-slate-200 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900">
                  AI Analysis History
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Select any recorded assessment to inspect reasoning, confidence, and perform human review.
                </p>
              </div>
              {data && (
                <span className="text-xs font-mono text-slate-500 tabular-nums">
                  {data.total} {data.total === 1 ? 'record' : 'records'}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search code, category, event..."
                  aria-label="Search AI analysis history"
                  className="w-full rounded-lg border border-slate-300 bg-white pl-8 pr-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>

              <select
                value={reviewFilter}
                onChange={(e) => setReviewFilter(e.target.value)}
                aria-label="Filter by review status"
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              >
                <option value="all">All Review States</option>
                <option value="pending_review">Pending Human Review</option>
                <option value="accepted">Accepted</option>
                <option value="corrected">Corrected</option>
                <option value="dismissed">Dismissed</option>
                <option value="escalated">Escalated</option>
              </select>

              <select
                value={severityFilter}
                onChange={(e) => setSeverityFilter(e.target.value)}
                aria-label="Filter by severity"
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              >
                <option value="All">All Severities</option>
                <option value="Critical">Critical</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>
          </div>

          {loadError ? (
            <div className="p-6 text-sm text-rose-700">{loadError}</div>
          ) : loading && !data ? (
            <div className="p-6 text-sm text-slate-500">
              Loading AI analysis records...
            </div>
          ) : !data || data.items.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No AI threat analyses match your current filters.
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 max-h-[460px] overflow-y-auto">
              {data.items.map((item) => {
                const isSelected = selectedAnalysis?.id === item.id;
                const displaySeverity =
                  item.finalSeverity ?? item.recommendedSeverity;
                const displayCategory =
                  item.finalCategory ?? item.suggestedCategory;

                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(item.id)}
                      className={`w-full px-5 py-3.5 text-left transition-colors ${
                        isSelected
                          ? 'bg-blue-50/70'
                          : 'hover:bg-slate-50/80'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-mono font-medium text-slate-800">
                          {item.analysisCode}
                          {item.linkedIncidentCode
                            ? ` · ${item.linkedIncidentCode}`
                            : ''}
                        </span>
                        <span className={reviewStatusClass(item.reviewStatus)}>
                          {reviewStatusLabel(item.reviewStatus)}
                        </span>
                      </div>

                      <p className="mt-1 text-sm font-medium text-slate-900">
                        {item.eventTitle}
                      </p>

                      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                        <span className={severityTextClass(displaySeverity)}>
                          {displaySeverity}
                        </span>
                        <span>· {displayCategory}</span>
                        <span className="font-mono tabular-nums text-slate-500">
                          · Confidence {item.confidenceScore}% (
                          {item.confidenceLevel})
                        </span>
                        <span className="font-mono tabular-nums text-slate-400">
                          · {formatUtcTimestamp(item.createdAt)}
                        </span>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      {/* Selected Analysis Detailed Report & Human Review Controls */}
      {selectedAnalysis && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <span className="font-mono font-semibold text-slate-800">
                  {selectedAnalysis.analysisCode}
                </span>
                <span className="text-slate-400">·</span>
                <span className={reviewStatusClass(selectedAnalysis.reviewStatus)}>
                  {reviewStatusLabel(selectedAnalysis.reviewStatus)}
                </span>
                <span className="text-slate-400">·</span>
                <span className="font-mono text-slate-500">
                  Model: {selectedAnalysis.modelUsed}
                </span>
              </div>
              <h3 className="mt-1 font-display text-lg font-semibold text-slate-900">
                {selectedAnalysis.eventTitle}
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Source: {selectedAnalysis.eventSource} · Analyzed by @
                {selectedAnalysis.analyzedBy} on{' '}
                {formatUtcTimestamp(selectedAnalysis.createdAt)}
              </p>
            </div>

            {selectedAnalysis.linkedIncidentCode && (
              <button
                type="button"
                onClick={onOpenIncidents}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 text-xs font-medium text-blue-700 hover:bg-blue-50/60 whitespace-nowrap shrink-0"
              >
                <span>Open Incident {selectedAnalysis.linkedIncidentCode}</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left 7 cols: AI Assessment Breakdown */}
            <div className="lg:col-span-7 space-y-6">
              {/* Classification, Severity, Confidence Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="rounded-lg border border-slate-200 bg-slate-50/50 p-4">
                  <p className="text-xs text-slate-500">AI Threat Category</p>
                  <p className="mt-1 text-sm font-semibold text-slate-900">
                    {selectedAnalysis.suggestedCategory}
                  </p>
                  {selectedAnalysis.finalCategory &&
                    selectedAnalysis.finalCategory !==
                      selectedAnalysis.suggestedCategory && (
                      <p className="mt-1 text-xs text-blue-700 font-medium">
                        Analyst Final: {selectedAnalysis.finalCategory}
                      </p>
                    )}
                </div>

                <div className="rounded-lg border border-slate-200 bg-slate-50/50 p-4">
                  <p className="text-xs text-slate-500">
                    Recommended Severity
                  </p>
                  <p
                    className={`mt-1 text-lg ${severityTextClass(
                      selectedAnalysis.recommendedSeverity
                    )}`}
                  >
                    {selectedAnalysis.recommendedSeverity}
                  </p>
                  {selectedAnalysis.finalSeverity &&
                    selectedAnalysis.finalSeverity !==
                      selectedAnalysis.recommendedSeverity && (
                      <p className="mt-1 text-xs text-blue-700 font-medium">
                        Analyst Final: {selectedAnalysis.finalSeverity}
                      </p>
                    )}
                </div>

                <div className="rounded-lg border border-slate-200 bg-slate-50/50 p-4">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500">AI Confidence</span>
                    <span
                      className={confidenceTextClass(
                        selectedAnalysis.confidenceLevel
                      )}
                    >
                      {selectedAnalysis.confidenceLevel}
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums">
                    {selectedAnalysis.confidenceScore}%
                  </p>
                  <div className="mt-2 h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${confidenceBarClass(
                        selectedAnalysis.confidenceLevel
                      )}`}
                      style={{ width: `${selectedAnalysis.confidenceScore}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Confidence & Uncertainty Caveats */}
              <div className="rounded-lg border border-slate-200 p-4 space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <Info className="w-3.5 h-3.5 text-slate-500" />
                  <span>Confidence &amp; Uncertainty Assessment</span>
                </div>
                <p className="text-sm text-slate-700 leading-relaxed">
                  {selectedAnalysis.uncertaintyNotes}
                </p>
              </div>

              {/* Threat Explanation */}
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <ShieldAlert className="w-3.5 h-3.5 text-rose-600" />
                  <span>Why This Activity May Be Suspicious</span>
                </div>
                <p className="text-sm text-slate-800 leading-relaxed">
                  {selectedAnalysis.threatExplanation}
                </p>
              </div>

              {/* Evidence Summarization & Extracted Indicators */}
              <div className="space-y-3 pt-4 border-t border-slate-100">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <FileSearch className="w-3.5 h-3.5 text-blue-700" />
                  <span>Evidence Summary &amp; Key Indicators</span>
                </div>
                <p className="text-sm text-slate-700 leading-relaxed">
                  {selectedAnalysis.evidenceSummary}
                </p>
                <ul className="space-y-1.5 text-xs text-slate-700">
                  {selectedAnalysis.keyIndicators.map((indicator, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="font-mono text-slate-400">•</span>
                      <span>{indicator}</span>
                    </li>
                  ))}
                </ul>

                <details className="pt-1">
                  <summary className="text-xs font-medium text-blue-700 cursor-pointer hover:text-blue-800">
                    View submitted raw event evidence
                  </summary>
                  <pre className="mt-2 p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs font-mono text-slate-700 whitespace-pre-wrap break-words">
                    {selectedAnalysis.rawEvidence}
                  </pre>
                </details>
              </div>

              {/* Investigation Recommendations */}
              <div className="space-y-2.5 pt-4 border-t border-slate-100">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <ListChecks className="w-3.5 h-3.5 text-emerald-700" />
                  <span>Recommended Analyst Investigation Steps (Advisory)</span>
                </div>
                <ol className="space-y-2 text-sm text-slate-800">
                  {selectedAnalysis.investigationSteps.map((step, idx) => (
                    <li key={idx} className="flex items-start gap-2.5">
                      <span className="font-mono text-xs font-semibold text-blue-700 mt-0.5 shrink-0">
                        {idx + 1}.
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>
            </div>

            {/* Right 5 cols: Human Analyst Review Workbench */}
            <div className="lg:col-span-5 border-t lg:border-t-0 lg:border-l border-slate-200 pt-6 lg:pt-0 lg:pl-6 space-y-5">
              <div>
                <div className="flex items-center gap-2">
                  <UserCheck className="w-4 h-4 text-blue-700" />
                  <h4 className="font-display text-base font-semibold text-slate-900">
                    Human Analyst Review
                  </h4>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Confirm, correct, dismiss, or escalate this recommendation. Only human review updates incident records.
                </p>
              </div>

              {selectedAnalysis.reviewedAt && (
                <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 space-y-1 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-800">
                      Last Decision:{' '}
                      {reviewStatusLabel(selectedAnalysis.reviewStatus)}
                    </span>
                    <span className="font-mono text-slate-500">
                      {formatUtcTimestamp(selectedAnalysis.reviewedAt)}
                    </span>
                  </div>
                  <p className="text-slate-600">
                    Reviewed by @{selectedAnalysis.reviewedBy}
                  </p>
                  {selectedAnalysis.reviewerNotes && (
                    <p className="text-slate-700 pt-1">
                      “{selectedAnalysis.reviewerNotes}”
                    </p>
                  )}
                </div>
              )}

              <form onSubmit={handleReviewSubmit} className="space-y-4">
                {reviewError && (
                  <div
                    role="alert"
                    className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800"
                  >
                    {reviewError}
                  </div>
                )}

                <div>
                  <span className="block text-xs font-medium text-slate-700 mb-2">
                    Analyst Decision
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setDecision('accepted')}
                      className={`flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-medium transition-colors ${
                        decision === 'accepted'
                          ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                          : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Accept</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setDecision('corrected')}
                      className={`flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-medium transition-colors ${
                        decision === 'corrected'
                          ? 'border-blue-600 bg-blue-50 text-blue-800'
                          : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Correct</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setDecision('dismissed')}
                      className={`flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-medium transition-colors ${
                        decision === 'dismissed'
                          ? 'border-slate-700 bg-slate-100 text-slate-900'
                          : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Dismiss</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setDecision('escalated')}
                      className={`flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-medium transition-colors ${
                        decision === 'escalated'
                          ? 'border-rose-600 bg-rose-50 text-rose-800'
                          : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>Escalate</span>
                    </button>
                  </div>
                </div>

                {(decision === 'corrected' || decision === 'escalated') && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="review-category"
                        className="block text-xs font-medium text-slate-700 mb-1"
                      >
                        Confirmed Threat Category
                      </label>
                      <select
                        id="review-category"
                        value={
                          THREAT_CATEGORIES.includes(finalCategory)
                            ? finalCategory
                            : '__custom__'
                        }
                        onChange={(e) => {
                          if (e.target.value !== '__custom__') {
                            setFinalCategory(e.target.value);
                          }
                        }}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-800 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                      >
                        {!THREAT_CATEGORIES.includes(finalCategory) && (
                          <option value="__custom__">{finalCategory}</option>
                        )}
                        {THREAT_CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="review-severity"
                        className="block text-xs font-medium text-slate-700 mb-1"
                      >
                        Confirmed Severity
                      </label>
                      <select
                        id="review-severity"
                        value={finalSeverity}
                        onChange={(e) =>
                          setFinalSeverity(e.target.value as IncidentSeverity)
                        }
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-800 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                      >
                        {SEVERITIES.map((sev) => (
                          <option key={sev} value={sev}>
                            {sev}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}

                {(decision === 'accepted' || decision === 'corrected') &&
                  !selectedAnalysis.linkedIncidentId && (
                    <label className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={createIncident}
                        onChange={(e) => setCreateIncident(e.target.checked)}
                        className="mt-0.5 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                      />
                      <span>
                        Also log as a tracked Security Incident in Module 6/7 upon saving review
                      </span>
                    </label>
                  )}

                {(decision === 'escalated' ||
                  ((decision === 'accepted' || decision === 'corrected') &&
                    createIncident)) && (
                  <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3.5 space-y-3">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-slate-700">
                      <Clock className="w-3.5 h-3.5 text-slate-500" />
                      <span>Incident Assignment Details</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label
                          htmlFor="review-analyst"
                          className="block text-[11px] font-medium text-slate-600 mb-1"
                        >
                          Assigned Analyst
                        </label>
                        <input
                          id="review-analyst"
                          type="text"
                          value={assignedAnalyst}
                          onChange={(e) => setAssignedAnalyst(e.target.value)}
                          placeholder="Analyst full name"
                          className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="review-analyst-email"
                          className="block text-[11px] font-medium text-slate-600 mb-1"
                        >
                          Analyst Email
                        </label>
                        <input
                          id="review-analyst-email"
                          type="email"
                          value={assignedAnalystEmail}
                          onChange={(e) =>
                            setAssignedAnalystEmail(e.target.value)
                          }
                          placeholder="analyst@ueab.ac.ke"
                          className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                        />
                      </div>
                    </div>
                    <div>
                      <label
                        htmlFor="review-due-date"
                        className="block text-[11px] font-medium text-slate-600 mb-1"
                      >
                        Investigation Due Date
                      </label>
                      <input
                        id="review-due-date"
                        type="date"
                        value={dueDate}
                        onChange={(e) => setDueDate(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono text-slate-900"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="review-notes"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Analyst Review Notes{' '}
                    {decision === 'corrected' || decision === 'dismissed'
                      ? '(Required)'
                      : '(Optional)'}
                  </label>
                  <textarea
                    id="review-notes"
                    rows={3}
                    maxLength={1000}
                    required={
                      decision === 'corrected' || decision === 'dismissed'
                    }
                    value={reviewerNotes}
                    onChange={(e) => setReviewerNotes(e.target.value)}
                    placeholder="Document verification findings, rationale for overriding severity, or next investigation actions..."
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  />
                </div>

                <button
                  type="submit"
                  disabled={reviewSubmitting}
                  className="w-full px-4 py-2.5 rounded-lg bg-slate-900 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60 transition-colors"
                >
                  {reviewSubmitting
                    ? 'Recording Decision...'
                    : 'Save Human Review Decision'}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
