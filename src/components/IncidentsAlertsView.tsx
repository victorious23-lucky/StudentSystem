import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Bell,
  Check,
  CheckCheck,
  Clock,
  Eye,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import { api, ApiError } from '../lib/api';
import type {
  AuditLogEntry,
  IncidentFormData,
  IncidentListResponse,
  IncidentSeverity,
  IncidentStatus,
  NotificationListResponse,
  NotificationType,
  SecurityIncident,
  SystemNotification,
} from '../types/student';

interface IncidentsAlertsViewProps {
  token: string;
  onAuthError: (err: unknown) => boolean;
  onNotify: (message: string) => void;
  onUnreadCountChange: (count: number) => void;
}

type ActiveSubTab = 'notifications' | 'incidents';

const INCIDENT_CATEGORIES = [
  'Authentication Security',
  'Data Exfiltration',
  'Phishing & Social Engineering',
  'Access Control & Privilege',
  'Malware & Endpoint',
  'Infrastructure & Availability',
];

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

function notificationTypeLabel(type: NotificationType): string {
  switch (type) {
    case 'assignment':
      return 'Assignment Notice';
    case 'high_priority':
      return 'High-Priority Alert';
    case 'overdue_reminder':
      return 'Overdue Investigation';
    case 'status_change':
      return 'Status Update';
  }
}

function notificationTypeTextClass(type: NotificationType): string {
  switch (type) {
    case 'high_priority':
      return 'text-rose-700';
    case 'overdue_reminder':
      return 'text-amber-700';
    case 'assignment':
      return 'text-blue-700';
    case 'status_change':
      return 'text-emerald-700';
  }
}

function formatUtcTimestamp(iso: string): string {
  if (!iso || iso.length < 16) return iso;
  return `${iso.slice(0, 10)} ${iso.slice(11, 16)} UTC`;
}

function isOverdue(incident: SecurityIncident): boolean {
  const today = new Date().toISOString().slice(0, 10);
  return (
    incident.status !== 'Resolved' &&
    incident.status !== 'Closed' &&
    incident.dueDate < today
  );
}

export function IncidentsAlertsView({
  token,
  onAuthError,
  onNotify,
  onUnreadCountChange,
}: IncidentsAlertsViewProps) {
  const [subTab, setSubTab] = useState<ActiveSubTab>('notifications');

  // Notifications state
  const [notifData, setNotifData] = useState<NotificationListResponse | null>(
    null
  );
  const [notifTypeFilter, setNotifTypeFilter] = useState<string>('all');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [notifLoading, setNotifLoading] = useState(false);
  const [checkingOverdue, setCheckingOverdue] = useState(false);

  // Incidents state
  const [incData, setIncData] = useState<IncidentListResponse | null>(null);
  const [incLoading, setIncLoading] = useState(false);
  const [incSearch, setIncSearch] = useState('');
  const [debouncedIncSearch, setDebouncedIncSearch] = useState('');
  const [incSeverity, setIncSeverity] = useState('All');
  const [incStatus, setIncStatus] = useState('All');
  const [overdueOnly, setOverdueOnly] = useState(false);

  // Incident Form Modal state
  const [formOpen, setFormOpen] = useState(false);
  const [editingIncident, setEditingIncident] =
    useState<SecurityIncident | null>(null);
  const [formValues, setFormValues] = useState<IncidentFormData>({
    title: '',
    description: '',
    category: INCIDENT_CATEGORIES[0],
    severity: 'High',
    status: 'Open',
    assignedAnalyst: '',
    assignedAnalystEmail: '',
    dueDate: new Date().toISOString().slice(0, 10),
  });
  const [formSubmitting, setFormSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Incident Activity Drawer state
  const [inspectingIncident, setInspectingIncident] =
    useState<SecurityIncident | null>(null);
  const [incidentLogs, setIncidentLogs] = useState<AuditLogEntry[]>([]);
  const [incidentLogsLoading, setIncidentLogsLoading] = useState(false);

  // Delete Incident Confirmation Modal state
  const [deletingIncident, setDeletingIncident] =
    useState<SecurityIncident | null>(null);
  const [deletingInProgress, setDeletingInProgress] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedIncSearch(incSearch);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [incSearch]);

  const fetchNotifications = useCallback(async () => {
    setNotifLoading(true);
    try {
      const res = await api.listNotifications(token, {
        type: notifTypeFilter,
        unreadOnly,
      });
      setNotifData(res);
      onUnreadCountChange(res.unreadCount);
    } catch (err) {
      onAuthError(err);
    } finally {
      setNotifLoading(false);
    }
  }, [token, notifTypeFilter, unreadOnly, onAuthError, onUnreadCountChange]);

  const fetchIncidents = useCallback(async () => {
    setIncLoading(true);
    try {
      const res = await api.listIncidents(token, {
        search: debouncedIncSearch,
        severity: incSeverity,
        status: incStatus,
        overdueOnly,
      });
      setIncData(res);
    } catch (err) {
      onAuthError(err);
    } finally {
      setIncLoading(false);
    }
  }, [
    token,
    debouncedIncSearch,
    incSeverity,
    incStatus,
    overdueOnly,
    onAuthError,
  ]);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  useEffect(() => {
    fetchIncidents();
  }, [fetchIncidents]);

  const fetchIncidentHistory = useCallback(
    async (incidentCode: string) => {
      setIncidentLogsLoading(true);
      try {
        const res = await api.listAuditLogs(token, {
          target: incidentCode,
          pageSize: 50,
        });
        setIncidentLogs(res.items);
      } catch (err) {
        onAuthError(err);
      } finally {
        setIncidentLogsLoading(false);
      }
    },
    [token, onAuthError]
  );

  function openCreateModal() {
    setEditingIncident(null);
    setFormError(null);
    const defaultDue = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);
    setFormValues({
      title: '',
      description: '',
      category: INCIDENT_CATEGORIES[0],
      severity: 'High',
      status: 'Open',
      assignedAnalyst: '',
      assignedAnalystEmail: '',
      dueDate: defaultDue,
    });
    setFormOpen(true);
  }

  function openEditModal(incident: SecurityIncident) {
    setEditingIncident(incident);
    setFormError(null);
    setFormValues({
      title: incident.title,
      description: incident.description,
      category: incident.category,
      severity: incident.severity,
      status: incident.status,
      assignedAnalyst: incident.assignedAnalyst,
      assignedAnalystEmail: incident.assignedAnalystEmail,
      dueDate: incident.dueDate,
    });
    setFormOpen(true);
  }

  async function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    setFormSubmitting(true);
    setFormError(null);
    try {
      if (editingIncident) {
        const updated = await api.updateIncident(
          token,
          editingIncident.id,
          formValues
        );
        if (inspectingIncident?.id === updated.id) {
          setInspectingIncident(updated);
          fetchIncidentHistory(updated.incidentCode);
        }
        onNotify(
          `Updated ${updated.incidentCode} (${updated.status} · ${updated.severity}).`
        );
      } else {
        const created = await api.createIncident(token, formValues);
        onNotify(
          `Logged incident ${created.incidentCode} (${created.severity}).`
        );
      }
      setFormOpen(false);
      await Promise.all([fetchIncidents(), fetchNotifications()]);
    } catch (err) {
      if (!onAuthError(err)) {
        setFormError(
          err instanceof ApiError
            ? err.message
            : 'Unable to save security incident.'
        );
      }
    } finally {
      setFormSubmitting(false);
    }
  }

  async function handleDeleteIncident() {
    if (!deletingIncident) return;
    setDeletingInProgress(true);
    try {
      const target = deletingIncident;
      await api.deleteIncident(token, target.id);
      setDeletingIncident(null);
      if (inspectingIncident?.id === target.id) {
        setInspectingIncident(null);
      }
      onNotify(`Removed incident record ${target.incidentCode}.`);
      await Promise.all([fetchIncidents(), fetchNotifications()]);
    } catch (err) {
      if (!onAuthError(err)) {
        onNotify('Failed to delete security incident.');
      }
    } finally {
      setDeletingInProgress(false);
    }
  }

  async function handleMarkRead(notification: SystemNotification) {
    if (notification.read) return;
    try {
      await api.markNotificationRead(token, notification.id);
      await fetchNotifications();
    } catch (err) {
      onAuthError(err);
    }
  }

  async function handleMarkAllRead() {
    try {
      const res = await api.markAllNotificationsRead(token);
      if (res.updatedCount > 0) {
        onNotify(`Marked ${res.updatedCount} notifications as read.`);
      }
      await fetchNotifications();
    } catch (err) {
      onAuthError(err);
    }
  }

  async function handleCheckOverdue() {
    setCheckingOverdue(true);
    try {
      const res = await api.checkOverdueInvestigations(token);
      setNotifData(res.notifications);
      onUnreadCountChange(res.notifications.unreadCount);
      if (res.addedCount > 0) {
        onNotify(
          `Generated ${res.addedCount} overdue investigation ${
            res.addedCount === 1 ? 'reminder' : 'reminders'
          }.`
        );
      } else {
        onNotify('All overdue investigations already have active reminders.');
      }
      fetchIncidents();
    } catch (err) {
      onAuthError(err);
    } finally {
      setCheckingOverdue(false);
    }
  }

  async function handleInspectFromNotification(notification: SystemNotification) {
    if (!notification.read) {
      await handleMarkRead(notification);
    }
    if (!notification.incidentId) return;
    let found = incData?.items.find((i) => i.id === notification.incidentId);
    if (!found) {
      try {
        const all = await api.listIncidents(token, {});
        setIncData(all);
        found = all.items.find((i) => i.id === notification.incidentId);
      } catch (err) {
        onAuthError(err);
      }
    }
    if (found) {
      setSubTab('incidents');
      setInspectingIncident(found);
      fetchIncidentHistory(found.incidentCode);
    }
  }

  function handleInspectIncident(incident: SecurityIncident) {
    setInspectingIncident(incident);
    fetchIncidentHistory(incident.incidentCode);
  }

  return (
    <div className="space-y-6">
      {/* Top Overview & Segmented Navigation */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Cybersecurity Incidents &amp; Alerts Center
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Monitor assignment notices, high-priority severity alerts, status changes, and overdue investigation reminders alongside full incident activity history.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div
              role="tablist"
              aria-label="Monitoring views"
              className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={subTab === 'notifications'}
                onClick={() => setSubTab('notifications')}
                className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  subTab === 'notifications'
                    ? 'bg-white text-slate-900 shadow-xs border border-slate-200'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Bell className="w-3.5 h-3.5" />
                <span>Notifications &amp; Alerts</span>
                {notifData && notifData.unreadCount > 0 && (
                  <span className="font-mono tabular-nums text-rose-700 font-semibold">
                    {notifData.unreadCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={subTab === 'incidents'}
                onClick={() => setSubTab('incidents')}
                className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  subTab === 'incidents'
                    ? 'bg-white text-slate-900 shadow-xs border border-slate-200'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <ShieldAlert className="w-3.5 h-3.5" />
                <span>Security Incidents</span>
                {incData && (
                  <span className="font-mono tabular-nums text-slate-500">
                    {incData.items.length}
                  </span>
                )}
              </button>
            </div>

            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-700 text-xs font-medium text-white hover:bg-blue-800 transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Log Incident</span>
            </button>
          </div>
        </div>

        {/* KPI Row */}
        {incData && (
          <div className="mt-5 pt-5 border-t border-slate-200 grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <p className="text-xs text-slate-500">Open &amp; Investigating</p>
              <p className="mt-1 font-display text-xl font-semibold text-slate-900 tabular-nums">
                {incData.counts.open + incData.counts.investigating}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">High &amp; Critical Severity</p>
              <p className="mt-1 font-display text-xl font-semibold text-rose-700 tabular-nums">
                {incData.counts.criticalOrHigh}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Overdue Investigations</p>
              <p className="mt-1 font-display text-xl font-semibold text-amber-700 tabular-nums">
                {incData.counts.overdue}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Unread Notifications</p>
              <p className="mt-1 font-display text-xl font-semibold text-blue-700 tabular-nums">
                {notifData?.unreadCount ?? 0}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Tab 1: Notifications & Alerts */}
      {subTab === 'notifications' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={notifTypeFilter}
                onChange={(e) => setNotifTypeFilter(e.target.value)}
                aria-label="Filter notification type"
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              >
                <option value="all">
                  All Alert Types ({notifData?.countsByType.all ?? 0})
                </option>
                <option value="assignment">
                  Analyst Assignments ({notifData?.countsByType.assignment ?? 0})
                </option>
                <option value="high_priority">
                  High-Priority Alerts ({notifData?.countsByType.high_priority ?? 0})
                </option>
                <option value="overdue_reminder">
                  Investigation Reminders (
                  {notifData?.countsByType.overdue_reminder ?? 0})
                </option>
                <option value="status_change">
                  Status Changes ({notifData?.countsByType.status_change ?? 0})
                </option>
              </select>

              <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={unreadOnly}
                  onChange={(e) => setUnreadOnly(e.target.checked)}
                  className="rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                />
                <span>Unread only</span>
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCheckOverdue}
                disabled={checkingOverdue}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${checkingOverdue ? 'animate-spin' : ''}`}
                />
                <span>Check Overdue Investigations</span>
              </button>

              <button
                type="button"
                onClick={handleMarkAllRead}
                disabled={!notifData || notifData.unreadCount === 0}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>Mark All Read</span>
              </button>
            </div>
          </div>

          {notifLoading && !notifData && (
            <div className="p-8 text-center text-sm text-slate-500">
              Loading notifications...
            </div>
          )}

          {notifData && notifData.items.length === 0 && (
            <div className="px-6 py-14 text-center max-w-md mx-auto">
              <p className="font-display text-base font-semibold text-slate-900">
                No matching alerts or notifications
              </p>
              <p className="mt-1.5 text-sm text-slate-500">
                {unreadOnly
                  ? 'All notifications in this category have been reviewed.'
                  : 'Notifications will appear automatically when incidents are assigned, escalated, updated, or overdue.'}
              </p>
            </div>
          )}

          {notifData && notifData.items.length > 0 && (
            <ul className="divide-y divide-slate-100">
              {notifData.items.map((item) => (
                <li
                  key={item.id}
                  className={`p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors ${
                    item.read ? 'bg-white' : 'bg-blue-50/35'
                  }`}
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span
                        className={`font-semibold ${notificationTypeTextClass(
                          item.type
                        )}`}
                      >
                        {notificationTypeLabel(item.type)}
                      </span>
                      <span className="text-slate-300" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-slate-600">
                        Recipient: <strong className="font-medium text-slate-900">{item.recipient}</strong>
                      </span>
                      {item.incidentCode && (
                        <>
                          <span className="text-slate-300" aria-hidden="true">
                            ·
                          </span>
                          <span className="font-mono text-slate-700">
                            {item.incidentCode}
                          </span>
                        </>
                      )}
                      <span className="text-slate-300" aria-hidden="true">
                        ·
                      </span>
                      <span className="font-mono text-slate-500 tabular-nums">
                        {formatUtcTimestamp(item.createdAt)}
                      </span>
                      {!item.read && (
                        <>
                          <span className="text-slate-300" aria-hidden="true">
                            ·
                          </span>
                          <span className="font-medium text-blue-700">Unread</span>
                        </>
                      )}
                    </div>

                    <p className="text-sm font-semibold text-slate-900">
                      {item.title}
                    </p>
                    <p className="text-sm text-slate-600">{item.message}</p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {item.incidentId && (
                      <button
                        type="button"
                        onClick={() => handleInspectFromNotification(item)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Inspect Incident</span>
                      </button>
                    )}
                    {!item.read && (
                      <button
                        type="button"
                        onClick={() => handleMarkRead(item)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Mark Read</span>
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Tab 2: Security Incidents & Investigations */}
      {subTab === 'incidents' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={incSearch}
                onChange={(e) => setIncSearch(e.target.value)}
                placeholder="Search incidents by code, title, category, or analyst..."
                aria-label="Search security incidents"
                className="w-full rounded-lg border border-slate-300 bg-white pl-10 pr-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={incSeverity}
                onChange={(e) => setIncSeverity(e.target.value)}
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
                value={incStatus}
                onChange={(e) => setIncStatus(e.target.value)}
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

              <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={overdueOnly}
                  onChange={(e) => setOverdueOnly(e.target.checked)}
                  className="rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                />
                <span>Overdue only</span>
              </label>
            </div>
          </div>

          {incLoading && !incData && (
            <div className="p-8 text-center text-sm text-slate-500">
              Loading security incidents...
            </div>
          )}

          {incData && incData.items.length === 0 && (
            <div className="px-6 py-14 text-center max-w-md mx-auto">
              <p className="font-display text-base font-semibold text-slate-900">
                No matching security incidents
              </p>
              <p className="mt-1.5 text-sm text-slate-500">
                Clear active filters or log a new cybersecurity incident for investigation tracking.
              </p>
            </div>
          )}

          {incData && incData.items.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-600">
                    <th className="py-2.5 px-5 whitespace-nowrap">Code</th>
                    <th className="py-2.5 px-4 whitespace-nowrap">
                      Incident &amp; Category
                    </th>
                    <th className="py-2.5 px-4 whitespace-nowrap">Severity</th>
                    <th className="py-2.5 px-4 whitespace-nowrap">Status</th>
                    <th className="py-2.5 px-4 whitespace-nowrap">
                      Assigned Analyst
                    </th>
                    <th className="py-2.5 px-4 whitespace-nowrap">Due Date</th>
                    <th className="py-2.5 px-5 whitespace-nowrap text-right">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {incData.items.map((inc) => {
                    const overdue = isOverdue(inc);
                    return (
                      <tr
                        key={inc.id}
                        className="hover:bg-slate-50/90 transition-colors"
                      >
                        <td className="py-3 px-5 font-mono text-xs font-medium text-slate-800 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => handleInspectIncident(inc)}
                            className="hover:text-blue-700 hover:underline"
                          >
                            {inc.incidentCode}
                          </button>
                        </td>
                        <td className="py-3 px-4 max-w-sm">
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
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="text-xs font-medium text-slate-900">
                            {inc.assignedAnalyst || 'Unassigned'}
                          </div>
                          {inc.assignedAnalystEmail && (
                            <div className="text-xs text-slate-500">
                              {inc.assignedAnalystEmail}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 font-mono text-xs tabular-nums whitespace-nowrap">
                          <span
                            className={
                              overdue
                                ? 'text-rose-700 font-semibold'
                                : 'text-slate-700'
                            }
                          >
                            {inc.dueDate}
                          </span>
                          {overdue && (
                            <span className="ml-2 inline-flex items-center gap-1 font-sans text-rose-700 font-medium">
                              <Clock className="w-3 h-3" />
                              Overdue
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-5 whitespace-nowrap text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleInspectIncident(inc)}
                              title="View incident activity trail"
                              aria-label={`Inspect ${inc.incidentCode}`}
                              className="p-1.5 rounded-md text-slate-500 hover:text-blue-700 hover:bg-blue-50 transition-colors"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditModal(inc)}
                              title="Update incident, analyst, or status"
                              aria-label={`Edit ${inc.incidentCode}`}
                              className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingIncident(inc)}
                              title="Delete incident record"
                              aria-label={`Delete ${inc.incidentCode}`}
                              className="p-1.5 rounded-md text-slate-500 hover:text-rose-700 hover:bg-rose-50 transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Incident Activity History Drawer */}
      {inspectingIncident && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/40"
          role="dialog"
          aria-modal="true"
          aria-labelledby="incident-drawer-title"
        >
          <div className="w-full max-w-xl bg-white h-full border-l border-slate-200 shadow-2xl flex flex-col">
            <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4 shrink-0">
              <div>
                <p className="font-mono text-xs text-slate-500">
                  {inspectingIncident.incidentCode} · {inspectingIncident.category}
                </p>
                <h3
                  id="incident-drawer-title"
                  className="mt-1 font-display text-base font-semibold text-slate-900"
                >
                  {inspectingIncident.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setInspectingIncident(null)}
                aria-label="Close incident details"
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              <div className="grid grid-cols-2 gap-4 text-sm pb-5 border-b border-slate-200">
                <div>
                  <p className="text-xs text-slate-500">Severity</p>
                  <p
                    className={`mt-0.5 text-sm ${severityTextClass(
                      inspectingIncident.severity
                    )}`}
                  >
                    {inspectingIncident.severity}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Current Status</p>
                  <p
                    className={`mt-0.5 text-sm font-medium ${statusTextClass(
                      inspectingIncident.status
                    )}`}
                  >
                    {inspectingIncident.status}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Assigned Analyst</p>
                  <p className="mt-0.5 font-medium text-slate-900">
                    {inspectingIncident.assignedAnalyst || 'Unassigned'}
                  </p>
                  {inspectingIncident.assignedAnalystEmail && (
                    <p className="text-xs text-slate-500">
                      {inspectingIncident.assignedAnalystEmail}
                    </p>
                  )}
                </div>
                <div>
                  <p className="text-xs text-slate-500">Investigation Due Date</p>
                  <p
                    className={`mt-0.5 font-mono text-xs tabular-nums ${
                      isOverdue(inspectingIncident)
                        ? 'text-rose-700 font-semibold'
                        : 'text-slate-900'
                    }`}
                  >
                    {inspectingIncident.dueDate}
                    {isOverdue(inspectingIncident) ? ' (Overdue)' : ''}
                  </p>
                </div>
              </div>

              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Incident Summary
                </h4>
                <p className="mt-2 text-sm text-slate-700 leading-relaxed">
                  {inspectingIncident.description}
                </p>
              </div>

              <div>
                <div className="flex items-center justify-between mb-3">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Incident Activity Tracking ({incidentLogs.length})
                  </h4>
                </div>

                {incidentLogsLoading && (
                  <p className="text-xs text-slate-500">
                    Loading activity history...
                  </p>
                )}

                {!incidentLogsLoading && incidentLogs.length === 0 && (
                  <p className="text-xs text-slate-500">
                    No audit activity recorded for this incident yet.
                  </p>
                )}

                {!incidentLogsLoading && incidentLogs.length > 0 && (
                  <ol className="space-y-3 border-t border-slate-200 pt-3">
                    {incidentLogs.map((log) => (
                      <li
                        key={log.id}
                        className="pb-3 border-b border-slate-100 last:border-b-0"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-mono font-medium text-slate-800">
                            {log.action}
                          </span>
                          <span className="font-mono text-slate-500 tabular-nums">
                            {formatUtcTimestamp(log.timestamp)}
                          </span>
                        </div>
                        <p className="mt-1 text-sm font-medium text-slate-900">
                          {log.summary}
                        </p>
                        {log.details && (
                          <p className="mt-0.5 text-xs text-slate-600">
                            {log.details}
                          </p>
                        )}
                        <p className="mt-1 text-xs text-slate-500">
                          Actor: {log.actor} · IP {log.ipAddress}
                        </p>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            </div>

            <div className="px-6 py-4 border-t border-slate-200 flex items-center justify-between gap-3 shrink-0 bg-slate-50/60">
              <button
                type="button"
                onClick={() => openEditModal(inspectingIncident)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-700 text-xs font-medium text-white hover:bg-blue-800"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Update Status / Assign Analyst</span>
              </button>
              <button
                type="button"
                onClick={() => setInspectingIncident(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit Incident Modal */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="incident-form-title"
        >
          <div className="w-full max-w-2xl bg-white border border-slate-200 rounded-xl shadow-xl my-8">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div>
                <h3
                  id="incident-form-title"
                  className="font-display text-lg font-semibold text-slate-900"
                >
                  {editingIncident
                    ? `Update Incident ${editingIncident.incidentCode}`
                    : 'Log New Security Incident'}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Assignments, High/Critical severity selections, status changes, and overdue due dates automatically trigger notifications and audit records.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                disabled={formSubmitting}
                aria-label="Close incident modal"
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="p-6 space-y-4">
              {formError && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
                  {formError}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Incident Title *
                </label>
                <input
                  type="text"
                  required
                  value={formValues.title}
                  onChange={(e) =>
                    setFormValues((prev) => ({ ...prev, title: e.target.value }))
                  }
                  placeholder="e.g., Suspicious API access from unverified subnet"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Category *
                  </label>
                  <select
                    value={formValues.category}
                    onChange={(e) =>
                      setFormValues((prev) => ({
                        ...prev,
                        category: e.target.value,
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  >
                    {INCIDENT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Severity *
                  </label>
                  <select
                    value={formValues.severity}
                    onChange={(e) =>
                      setFormValues((prev) => ({
                        ...prev,
                        severity: e.target.value as IncidentSeverity,
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  >
                    <option value="Critical">Critical (Triggers Alert)</option>
                    <option value="High">High (Triggers Alert)</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Status *
                  </label>
                  <select
                    value={formValues.status}
                    onChange={(e) =>
                      setFormValues((prev) => ({
                        ...prev,
                        status: e.target.value as IncidentStatus,
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  >
                    <option value="Open">Open</option>
                    <option value="Investigating">Investigating</option>
                    <option value="Contained">Contained</option>
                    <option value="Resolved">Resolved</option>
                    <option value="Closed">Closed</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Assigned Analyst
                  </label>
                  <input
                    type="text"
                    value={formValues.assignedAnalyst}
                    onChange={(e) =>
                      setFormValues((prev) => ({
                        ...prev,
                        assignedAnalyst: e.target.value,
                      }))
                    }
                    placeholder="e.g., Faith Kamau"
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Analyst Email
                  </label>
                  <input
                    type="email"
                    value={formValues.assignedAnalystEmail}
                    onChange={(e) =>
                      setFormValues((prev) => ({
                        ...prev,
                        assignedAnalystEmail: e.target.value,
                      }))
                    }
                    placeholder="analyst@ueab.ac.ke"
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Investigation Due Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={formValues.dueDate}
                    onChange={(e) =>
                      setFormValues((prev) => ({
                        ...prev,
                        dueDate: e.target.value,
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 font-mono focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Description &amp; Investigation Notes *
                </label>
                <textarea
                  rows={3}
                  required
                  value={formValues.description}
                  onChange={(e) =>
                    setFormValues((prev) => ({
                      ...prev,
                      description: e.target.value,
                    }))
                  }
                  placeholder="Describe indicators, affected systems, and containment steps..."
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  disabled={formSubmitting}
                  className="px-4 py-2 rounded-lg border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={formSubmitting}
                  className="px-4 py-2 rounded-lg bg-blue-700 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-60"
                >
                  {formSubmitting
                    ? 'Saving...'
                    : editingIncident
                      ? 'Save Incident Update'
                      : 'Create Security Incident'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Incident Confirmation Modal */}
      {deletingIncident && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-incident-title"
        >
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-6 shadow-lg">
            <div className="flex items-start justify-between gap-4 mb-4">
              <div className="w-10 h-10 rounded-lg bg-rose-50 border border-rose-200 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5 text-rose-700" />
              </div>
              <button
                type="button"
                onClick={() => setDeletingIncident(null)}
                disabled={deletingInProgress}
                aria-label="Close confirmation dialog"
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <h3
              id="delete-incident-title"
              className="font-display text-lg font-semibold text-slate-900"
            >
              Delete Incident Record
            </h3>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Are you sure you want to remove{' '}
              <span className="font-mono text-xs font-medium text-slate-900">
                {deletingIncident.incidentCode}
              </span>{' '}
              ({deletingIncident.title})? This deletion will be recorded in the audit trail.
            </p>
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeletingIncident(null)}
                disabled={deletingInProgress}
                className="px-4 py-2 rounded-lg border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteIncident}
                disabled={deletingInProgress}
                className="px-4 py-2 rounded-lg bg-rose-700 text-sm font-medium text-white hover:bg-rose-800 disabled:opacity-60"
              >
                {deletingInProgress ? 'Deleting...' : 'Delete Incident'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
