export type StudentStatus = 'Active' | 'On Leave' | 'Graduated' | 'Withdrawn';

export type GenderOption = 'Female' | 'Male' | 'Non-Binary' | 'Prefer not to say';

export interface Student {
  id: string;
  studentNumber: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  dateOfBirth: string;
  gender: GenderOption;
  school?: string;
  department: string;
  program: string;
  minor?: string;
  yearOfStudy: number;
  gpa: number;
  status: StudentStatus;
  enrollmentDate: string;
  guardianName: string;
  guardianPhone: string;
  address: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface StudentFormData {
  studentNumber: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  dateOfBirth: string;
  gender: GenderOption;
  school?: string;
  department: string;
  program: string;
  minor?: string;
  yearOfStudy: number;
  gpa: number;
  status: StudentStatus;
  enrollmentDate: string;
  guardianName: string;
  guardianPhone: string;
  address: string;
  notes: string;
}

export interface AuthUser {
  id: string;
  username: string;
  email: string;
  fullName: string;
  role: 'admin';
}

export interface AuthStatusResponse {
  initialized: boolean;
  envPasscodeActive: boolean;
  adminEmail?: string;
  adminUsername?: string;
}

export interface DepartmentBreakdown {
  department: string;
  count: number;
  activeCount: number;
  averageGpa: number;
}

export interface CourseBreakdown {
  course: string;
  department: string;
  count: number;
  activeCount: number;
  averageGpa: number;
}

export interface GenderBreakdown {
  gender: GenderOption;
  count: number;
}

export interface YearBreakdown {
  year: number;
  count: number;
}

export interface DashboardStats {
  totalStudents: number;
  activeStudents: number;
  onLeaveStudents: number;
  graduatedStudents: number;
  withdrawnStudents: number;
  averageGpa: number;
  departmentsCount: number;
  coursesCount: number;
  departmentBreakdown: DepartmentBreakdown[];
  courseBreakdown: CourseBreakdown[];
  genderBreakdown: GenderBreakdown[];
  yearBreakdown: YearBreakdown[];
  recentRegistrations: Student[];
}

export interface StudentListResponse {
  items: Student[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  departments: string[];
  courses: string[];
}

export type AuditCategory = 'auth' | 'incident' | 'student' | 'account';

export type AuditOutcome = 'success' | 'failure' | 'warning';

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  category: AuditCategory;
  action: string;
  actor: string;
  target: string;
  summary: string;
  details: string;
  ipAddress: string;
  outcome: AuditOutcome;
}

export interface AuditLogListResponse {
  items: AuditLogEntry[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  categoryCounts: {
    all: number;
    auth: number;
    incident: number;
    student: number;
    account: number;
  };
}

export type IncidentSeverity = 'Critical' | 'High' | 'Medium' | 'Low';

export type IncidentStatus =
  | 'Open'
  | 'Investigating'
  | 'Contained'
  | 'Resolved'
  | 'Closed';

export interface SecurityIncident {
  id: string;
  incidentCode: string;
  title: string;
  description: string;
  category: string;
  severity: IncidentSeverity;
  status: IncidentStatus;
  assignedAnalyst: string;
  assignedAnalystEmail: string;
  dueDate: string;
  reportedBy: string;
  createdAt: string;
  updatedAt: string;
  acknowledgedAt?: string;
  resolvedAt?: string;
}

export interface IncidentFormData {
  title: string;
  description: string;
  category: string;
  severity: IncidentSeverity;
  status: IncidentStatus;
  assignedAnalyst: string;
  assignedAnalystEmail: string;
  dueDate: string;
}

export interface IncidentListResponse {
  items: SecurityIncident[];
  total: number;
  counts: {
    open: number;
    investigating: number;
    contained: number;
    resolved: number;
    closed: number;
    criticalOrHigh: number;
    overdue: number;
  };
}

export interface IncidentSeverityMetric {
  severity: IncidentSeverity;
  count: number;
}

export interface IncidentCategoryMetric {
  category: string;
  count: number;
  criticalOrHighCount: number;
  openCount: number;
}

export interface IncidentStatusMetric {
  status: IncidentStatus;
  count: number;
}

export interface AnalystPerformanceMetric {
  analyst: string;
  analystEmail: string;
  totalAssigned: number;
  openCount: number;
  investigatingCount: number;
  resolvedOrClosedCount: number;
  resolutionRate: number;
  avgAckHours: number | null;
  avgResolutionHours: number | null;
}

export interface IncidentResponseMetrics {
  incidentId: string;
  incidentCode: string;
  title: string;
  category: string;
  severity: IncidentSeverity;
  status: IncidentStatus;
  assignedAnalyst: string;
  createdAt: string;
  acknowledgedAt?: string;
  resolvedAt?: string;
  dueDate: string;
  ackHours: number | null;
  resolutionHours: number | null;
  isOverdue: boolean;
}

export interface SuspiciousActivityAlert {
  id: string;
  source: 'notification' | 'audit';
  title: string;
  summary: string;
  severityLabel: string;
  actorOrRecipient: string;
  incidentCode?: string;
  timestamp: string;
  read?: boolean;
}

export interface SecurityDashboardResponse {
  summary: {
    totalIncidents: number;
    suspiciousActivitiesCount: number;
    criticalAndHighCount: number;
    openCount: number;
    investigatingCount: number;
    containedCount: number;
    resolvedCount: number;
    closedCount: number;
    overdueCount: number;
    avgAckHours: number | null;
    avgResolutionHours: number | null;
  };
  severityBreakdown: IncidentSeverityMetric[];
  categoryBreakdown: IncidentCategoryMetric[];
  statusBreakdown: IncidentStatusMetric[];
  analystPerformance: AnalystPerformanceMetric[];
  recentAlerts: SuspiciousActivityAlert[];
  incidents: IncidentResponseMetrics[];
  categories: string[];
  generatedAt: string;
}

export type NotificationType =
  | 'assignment'
  | 'high_priority'
  | 'overdue_reminder'
  | 'status_change';

export interface SystemNotification {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  recipient: string;
  incidentId?: string;
  incidentCode?: string;
  priority: 'critical' | 'high' | 'normal';
  read: boolean;
  createdAt: string;
}

export interface NotificationListResponse {
  items: SystemNotification[];
  unreadCount: number;
  countsByType: {
    all: number;
    assignment: number;
    high_priority: number;
    overdue_reminder: number;
    status_change: number;
  };
}

// Module 4: AI-Assisted Threat Analysis
export type AiConfidenceLevel = 'High' | 'Medium' | 'Low';

export type AiReviewStatus =
  | 'pending_review'
  | 'accepted'
  | 'corrected'
  | 'dismissed'
  | 'escalated';

export type AiReviewDecision = 'accepted' | 'corrected' | 'dismissed' | 'escalated';

export interface ThreatAnalysisRequest {
  eventTitle: string;
  eventSource: string;
  rawEvidence: string;
  sourceIncidentId?: string;
  sourceIncidentCode?: string;
}

export interface ThreatAnalysisRecord {
  id: string;
  analysisCode: string;
  eventTitle: string;
  eventSource: string;
  rawEvidence: string;
  sourceIncidentId?: string;
  sourceIncidentCode?: string;
  suggestedCategory: string;
  recommendedSeverity: IncidentSeverity;
  threatExplanation: string;
  evidenceSummary: string;
  keyIndicators: string[];
  investigationSteps: string[];
  confidenceScore: number;
  confidenceLevel: AiConfidenceLevel;
  uncertaintyNotes: string;
  modelUsed: string;
  analyzedBy: string;
  createdAt: string;
  reviewStatus: AiReviewStatus;
  reviewedBy?: string;
  reviewedAt?: string;
  reviewerNotes?: string;
  finalCategory?: string;
  finalSeverity?: IncidentSeverity;
  linkedIncidentId?: string;
  linkedIncidentCode?: string;
}

export interface ThreatReviewPayload {
  decision: AiReviewDecision;
  finalCategory?: string;
  finalSeverity?: IncidentSeverity;
  reviewerNotes: string;
  createIncident?: boolean;
  assignedAnalyst?: string;
  assignedAnalystEmail?: string;
  dueDate?: string;
}

export interface SuspiciousEventPreset {
  id: string;
  label: string;
  source: string;
  title: string;
  evidence: string;
  incidentId?: string;
  incidentCode?: string;
  timestamp: string;
}

export interface ThreatAnalysisListResponse {
  items: ThreatAnalysisRecord[];
  total: number;
  counts: {
    all: number;
    pending_review: number;
    accepted: number;
    corrected: number;
    dismissed: number;
    escalated: number;
  };
  recentSuspiciousEvents: SuspiciousEventPreset[];
}

