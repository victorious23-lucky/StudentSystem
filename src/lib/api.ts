import type {
  AuditLogListResponse,
  AuthStatusResponse,
  AuthUser,
  DashboardStats,
  IncidentFormData,
  IncidentListResponse,
  NotificationListResponse,
  SecurityDashboardResponse,
  SecurityIncident,
  Student,
  StudentFormData,
  StudentListResponse,
  SystemNotification,
  ThreatAnalysisListResponse,
  ThreatAnalysisRecord,
  ThreatAnalysisRequest,
  ThreatReviewPayload,
} from '../types/student';

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function requestJson<T>(
  url: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(url, {
    ...options,
    headers,
  });

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const payload = (await response.json()) as { error?: string };
      if (payload?.error) {
        message = payload.error;
      }
    } catch {
      // ignore non-JSON error body
    }
    throw new ApiError(response.status, message);
  }

  return (await response.json()) as T;
}

export const api = {
  getAuthStatus(): Promise<AuthStatusResponse> {
    return requestJson<AuthStatusResponse>('/api/auth/status');
  },

  bootstrapAdmin(payload: {
    username: string;
    fullName: string;
    email: string;
    password: string;
  }): Promise<{ token: string; user: AuthUser }> {
    return requestJson<{ token: string; user: AuthUser }>(
      '/api/auth/bootstrap',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
  },

  login(payload: {
    identifier: string;
    password: string;
  }): Promise<{ token: string; user: AuthUser }> {
    return requestJson<{ token: string; user: AuthUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  logout(token: string): Promise<{ ok: boolean }> {
    return requestJson<{ ok: boolean }>(
      '/api/auth/logout',
      { method: 'POST' },
      token
    );
  },

  getMe(token: string): Promise<{ user: AuthUser }> {
    return requestJson<{ user: AuthUser }>('/api/auth/me', {}, token);
  },

  updateAdminProfile(
    token: string,
    payload: {
      currentPassword: string;
      newPassword?: string;
      username?: string;
      fullName?: string;
      email?: string;
    }
  ): Promise<{ token: string; user: AuthUser }> {
    return requestJson<{ token: string; user: AuthUser }>(
      '/api/auth/profile',
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      },
      token
    );
  },

  getStats(token: string): Promise<DashboardStats> {
    return requestJson<DashboardStats>('/api/students/stats', {}, token);
  },

  getNextStudentNumber(token: string): Promise<{ studentNumber: string }> {
    return requestJson<{ studentNumber: string }>(
      '/api/students/next-number',
      {},
      token
    );
  },

  listStudents(
    token: string,
    params: {
      search?: string;
      department?: string;
      course?: string;
      gender?: string;
      status?: string;
      year?: string;
      sortBy?: string;
      sortDir?: string;
      page?: number;
      pageSize?: number;
    }
  ): Promise<StudentListResponse> {
    const qs = new URLSearchParams();
    if (params.search) qs.set('search', params.search);
    if (params.department && params.department !== 'All') {
      qs.set('department', params.department);
    }
    if (params.course && params.course !== 'All') {
      qs.set('course', params.course);
    }
    if (params.gender && params.gender !== 'All') {
      qs.set('gender', params.gender);
    }
    if (params.status && params.status !== 'All') {
      qs.set('status', params.status);
    }
    if (params.year && params.year !== 'All') {
      qs.set('year', params.year);
    }
    if (params.sortBy) qs.set('sortBy', params.sortBy);
    if (params.sortDir) qs.set('sortDir', params.sortDir);
    if (params.page) qs.set('page', String(params.page));
    if (params.pageSize) qs.set('pageSize', String(params.pageSize));
    return requestJson<StudentListResponse>(
      `/api/students?${qs.toString()}`,
      {},
      token
    );
  },

  getStudent(token: string, id: string): Promise<Student> {
    return requestJson<Student>(`/api/students/${encodeURIComponent(id)}`, {}, token);
  },

  createStudent(token: string, data: StudentFormData): Promise<Student> {
    return requestJson<Student>(
      '/api/students',
      {
        method: 'POST',
        body: JSON.stringify(data),
      },
      token
    );
  },

  updateStudent(
    token: string,
    id: string,
    data: StudentFormData
  ): Promise<Student> {
    return requestJson<Student>(
      `/api/students/${encodeURIComponent(id)}`,
      {
        method: 'PUT',
        body: JSON.stringify(data),
      },
      token
    );
  },

  deleteStudent(token: string, id: string): Promise<{ deletedId: string }> {
    return requestJson<{ deletedId: string }>(
      `/api/students/${encodeURIComponent(id)}`,
      {
        method: 'DELETE',
      },
      token
    );
  },

  async downloadCsv(
    token: string,
    params: {
      search?: string;
      department?: string;
      course?: string;
      gender?: string;
      status?: string;
      year?: string;
    }
  ): Promise<void> {
    const qs = new URLSearchParams();
    if (params.search) qs.set('search', params.search);
    if (params.department && params.department !== 'All') {
      qs.set('department', params.department);
    }
    if (params.course && params.course !== 'All') {
      qs.set('course', params.course);
    }
    if (params.gender && params.gender !== 'All') {
      qs.set('gender', params.gender);
    }
    if (params.status && params.status !== 'All') {
      qs.set('status', params.status);
    }
    if (params.year && params.year !== 'All') {
      qs.set('year', params.year);
    }

    const response = await fetch(`/api/students/export?${qs.toString()}`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    if (!response.ok) {
      throw new ApiError(response.status, 'Failed to export student records.');
    }
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `student-records-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  },

  // Module 7: Audit Trail, Security Incidents & Notifications
  listAuditLogs(
    token: string,
    params: {
      search?: string;
      category?: string;
      outcome?: string;
      target?: string;
      page?: number;
      pageSize?: number;
    }
  ): Promise<AuditLogListResponse> {
    const qs = new URLSearchParams();
    if (params.search) qs.set('search', params.search);
    if (params.category && params.category !== 'all') {
      qs.set('category', params.category);
    }
    if (params.outcome && params.outcome !== 'all') {
      qs.set('outcome', params.outcome);
    }
    if (params.target) qs.set('target', params.target);
    if (params.page) qs.set('page', String(params.page));
    if (params.pageSize) qs.set('pageSize', String(params.pageSize));
    return requestJson<AuditLogListResponse>(
      `/api/audit?${qs.toString()}`,
      {},
      token
    );
  },

  async downloadAuditCsv(
    token: string,
    params: {
      search?: string;
      category?: string;
      outcome?: string;
    }
  ): Promise<void> {
    const qs = new URLSearchParams();
    if (params.search) qs.set('search', params.search);
    if (params.category && params.category !== 'all') {
      qs.set('category', params.category);
    }
    if (params.outcome && params.outcome !== 'all') {
      qs.set('outcome', params.outcome);
    }

    const response = await fetch(`/api/audit/export?${qs.toString()}`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    if (!response.ok) {
      throw new ApiError(response.status, 'Failed to export audit trail.');
    }
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `audit-trail-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  },

  listIncidents(
    token: string,
    params: {
      search?: string;
      severity?: string;
      status?: string;
      overdueOnly?: boolean;
    } = {}
  ): Promise<IncidentListResponse> {
    const qs = new URLSearchParams();
    if (params.search) qs.set('search', params.search);
    if (params.severity && params.severity !== 'All') {
      qs.set('severity', params.severity);
    }
    if (params.status && params.status !== 'All') {
      qs.set('status', params.status);
    }
    if (params.overdueOnly) qs.set('overdueOnly', 'true');
    return requestJson<IncidentListResponse>(
      `/api/incidents?${qs.toString()}`,
      {},
      token
    );
  },

  createIncident(
    token: string,
    data: IncidentFormData
  ): Promise<SecurityIncident> {
    return requestJson<SecurityIncident>(
      '/api/incidents',
      {
        method: 'POST',
        body: JSON.stringify(data),
      },
      token
    );
  },

  updateIncident(
    token: string,
    id: string,
    data: IncidentFormData
  ): Promise<SecurityIncident> {
    return requestJson<SecurityIncident>(
      `/api/incidents/${encodeURIComponent(id)}`,
      {
        method: 'PUT',
        body: JSON.stringify(data),
      },
      token
    );
  },

  deleteIncident(token: string, id: string): Promise<{ deletedId: string }> {
    return requestJson<{ deletedId: string }>(
      `/api/incidents/${encodeURIComponent(id)}`,
      {
        method: 'DELETE',
      },
      token
    );
  },

  listNotifications(
    token: string,
    params: {
      type?: string;
      unreadOnly?: boolean;
    } = {}
  ): Promise<NotificationListResponse> {
    const qs = new URLSearchParams();
    if (params.type && params.type !== 'all') {
      qs.set('type', params.type);
    }
    if (params.unreadOnly) qs.set('unreadOnly', 'true');
    return requestJson<NotificationListResponse>(
      `/api/notifications?${qs.toString()}`,
      {},
      token
    );
  },

  markNotificationRead(token: string, id: string): Promise<SystemNotification> {
    return requestJson<SystemNotification>(
      `/api/notifications/${encodeURIComponent(id)}/read`,
      { method: 'POST' },
      token
    );
  },

  markAllNotificationsRead(token: string): Promise<{ updatedCount: number }> {
    return requestJson<{ updatedCount: number }>(
      '/api/notifications/read-all',
      { method: 'POST' },
      token
    );
  },

  checkOverdueInvestigations(token: string): Promise<{
    addedCount: number;
    notifications: NotificationListResponse;
  }> {
    return requestJson<{
      addedCount: number;
      notifications: NotificationListResponse;
    }>('/api/notifications/check-overdue', { method: 'POST' }, token);
  },

  // Module 6: Cybersecurity Dashboard & Incident Reporting
  getSecurityDashboard(
    token: string,
    params: {
      search?: string;
      severity?: string;
      category?: string;
      status?: string;
      dateFrom?: string;
      dateTo?: string;
    } = {}
  ): Promise<SecurityDashboardResponse> {
    const qs = new URLSearchParams();
    if (params.search) qs.set('search', params.search);
    if (params.severity && params.severity !== 'All') {
      qs.set('severity', params.severity);
    }
    if (params.category && params.category !== 'All') {
      qs.set('category', params.category);
    }
    if (params.status && params.status !== 'All') {
      qs.set('status', params.status);
    }
    if (params.dateFrom) qs.set('dateFrom', params.dateFrom);
    if (params.dateTo) qs.set('dateTo', params.dateTo);
    return requestJson<SecurityDashboardResponse>(
      `/api/incidents/dashboard?${qs.toString()}`,
      {},
      token
    );
  },

  async downloadIncidentReportCsv(
    token: string,
    params: {
      search?: string;
      severity?: string;
      category?: string;
      status?: string;
      dateFrom?: string;
      dateTo?: string;
    } = {}
  ): Promise<void> {
    const qs = new URLSearchParams();
    if (params.search) qs.set('search', params.search);
    if (params.severity && params.severity !== 'All') {
      qs.set('severity', params.severity);
    }
    if (params.category && params.category !== 'All') {
      qs.set('category', params.category);
    }
    if (params.status && params.status !== 'All') {
      qs.set('status', params.status);
    }
    if (params.dateFrom) qs.set('dateFrom', params.dateFrom);
    if (params.dateTo) qs.set('dateTo', params.dateTo);

    const response = await fetch(
      `/api/incidents/report/export?${qs.toString()}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );
    if (!response.ok) {
      throw new ApiError(
        response.status,
        'Failed to export cybersecurity incident report.'
      );
    }
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `security-incident-report-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  },

  // Module 4: AI-Assisted Threat Analysis & Human Review
  listThreatAnalyses(
    token: string,
    params: {
      search?: string;
      reviewStatus?: string;
      severity?: string;
    } = {}
  ): Promise<ThreatAnalysisListResponse> {
    const qs = new URLSearchParams();
    if (params.search) qs.set('search', params.search);
    if (params.reviewStatus && params.reviewStatus !== 'all') {
      qs.set('reviewStatus', params.reviewStatus);
    }
    if (params.severity && params.severity !== 'All') {
      qs.set('severity', params.severity);
    }
    return requestJson<ThreatAnalysisListResponse>(
      `/api/ai-analyses?${qs.toString()}`,
      {},
      token
    );
  },

  analyzeThreatEvent(
    token: string,
    payload: ThreatAnalysisRequest
  ): Promise<ThreatAnalysisRecord> {
    return requestJson<ThreatAnalysisRecord>(
      '/api/ai-analyses/analyze',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      token
    );
  },

  reviewThreatAnalysis(
    token: string,
    id: string,
    payload: ThreatReviewPayload
  ): Promise<{
    analysis: ThreatAnalysisRecord;
    createdIncident?: SecurityIncident;
  }> {
    return requestJson<{
      analysis: ThreatAnalysisRecord;
      createdIncident?: SecurityIncident;
    }>(
      `/api/ai-analyses/${encodeURIComponent(id)}/review`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      token
    );
  },
};

