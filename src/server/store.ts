import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  ALL_UEAB_DEPARTMENTS,
  ALL_UEAB_MAJORS,
  findSchoolByDepartment,
} from '../data/ueabCourses.ts';
import type {
  AiReviewDecision,
  AiReviewStatus,
  AnalystPerformanceMetric,
  AuditCategory,
  AuditLogEntry,
  AuditLogListResponse,
  AuditOutcome,
  AuthUser,
  DashboardStats,
  GenderOption,
  IncidentCategoryMetric,
  IncidentFormData,
  IncidentResponseMetrics,
  IncidentSeverity,
  IncidentSeverityMetric,
  IncidentStatus,
  IncidentStatusMetric,
  NotificationListResponse,
  SecurityDashboardResponse,
  SecurityIncident,
  Student,
  StudentFormData,
  StudentListResponse,
  StudentStatus,
  SuspiciousActivityAlert,
  SuspiciousEventPreset,
  SystemNotification,
  ThreatAnalysisListResponse,
  ThreatAnalysisRecord,
  ThreatAnalysisRequest,
} from '../types/student.ts';
import type { GeneratedThreatAssessment } from './aiThreatAnalyzer.ts';

interface StoredAdmin {
  id: string;
  username?: string;
  email: string;
  fullName: string;
  passwordHash: string;
  createdAt: string;
  updatedAt: string;
}

interface StoreData {
  admin: StoredAdmin | null;
  students: Student[];
  auditLogs: AuditLogEntry[];
  incidents: SecurityIncident[];
  notifications: SystemNotification[];
  aiAnalyses: ThreatAnalysisRecord[];
}

interface TokenPayload {
  sub: string;
  username: string;
  email: string;
  fullName: string;
  role: 'admin';
  iat: number;
  exp: number;
}

export interface ActorContext {
  actor: string;
  ipAddress?: string;
}

const MAX_AUDIT_LOGS = 2000;
const MAX_NOTIFICATIONS = 500;
const MAX_AI_ANALYSES = 500;

function getStorePath(): string {
  if (
    process.env.SCHOLARBASE_STORE_PATH &&
    process.env.SCHOLARBASE_STORE_PATH.trim().length > 0
  ) {
    return path.resolve(process.env.SCHOLARBASE_STORE_PATH.trim());
  }
  return path.resolve(process.cwd(), 'data', 'store.json');
}

const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

const VALID_STATUSES: ReadonlyArray<StudentStatus> = [
  'Active',
  'On Leave',
  'Graduated',
  'Withdrawn',
];

const VALID_GENDERS: ReadonlyArray<GenderOption> = [
  'Female',
  'Male',
  'Non-Binary',
  'Prefer not to say',
];

function createSeedStudents(): Student[] {
  const now = '2026-09-01T08:30:00.000Z';
  return [
    {
      id: 'stu-0101',
      studentNumber: 'UEAB-2026-0101',
      firstName: 'Amara',
      lastName: 'Okafor',
      email: 'amara.okafor@ueab.ac.ke',
      phone: '+254 712 348 812',
      dateOfBirth: '2005-04-18',
      gender: 'Female',
      school: 'School of Business',
      department: 'Department of Information Systems and Computing',
      program: 'BSc Software Engineering',
      minor: 'Minor in Management',
      yearOfStudy: 3,
      gpa: 3.88,
      status: 'Active',
      enrollmentDate: '2024-09-02',
      guardianName: 'Chidi Okafor',
      guardianPhone: '+254 712 341 094',
      address: 'Baraton Hall, Room 214',
      notes: 'Dean’s Honor List for four consecutive semesters.',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'stu-0102',
      studentNumber: 'UEAB-2026-0102',
      firstName: 'Liam',
      lastName: 'Kibet',
      email: 'liam.kibet@ueab.ac.ke',
      phone: '+254 723 914 402',
      dateOfBirth: '2004-11-09',
      gender: 'Male',
      school: 'School of Business',
      department: 'Department of Information Systems and Computing',
      program: 'Bachelor of Business Information Technology (BBIT)',
      minor: 'Minor in Accounting',
      yearOfStudy: 4,
      gpa: 3.64,
      status: 'Active',
      enrollmentDate: '2023-09-04',
      guardianName: 'Hannah Kibet',
      guardianPhone: '+254 723 910 021',
      address: 'Nandi View Hostels, Block B',
      notes: 'Final year capstone on campus ERP integration.',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'stu-0103',
      studentNumber: 'UEAB-2026-0103',
      firstName: 'Faith',
      lastName: 'Chebet',
      email: 'faith.chebet@ueab.ac.ke',
      phone: '+254 716 127 743',
      dateOfBirth: '2006-02-27',
      gender: 'Female',
      school: 'School of Nursing',
      department: 'Department of Nursing',
      program: 'BSN Nursing',
      minor: 'Minor in Public Health',
      yearOfStudy: 2,
      gpa: 3.92,
      status: 'Active',
      enrollmentDate: '2025-09-01',
      guardianName: 'Samuel Chebet',
      guardianPhone: '+254 716 129 910',
      address: 'Kapsabet Road, Baraton Center',
      notes: 'Clinical rotation commendation at Jeremic Hospital.',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'stu-0104',
      studentNumber: 'UEAB-2026-0104',
      firstName: 'Daniel',
      lastName: 'Kiprotich',
      email: 'daniel.kiprotich@ueab.ac.ke',
      phone: '+254 748 302 911',
      dateOfBirth: '2005-08-14',
      gender: 'Male',
      school: 'School of Health Sciences',
      department: 'Department of Medical Laboratory Science',
      program: 'BSc Medical Laboratory Science',
      minor: 'Minor in Biology',
      yearOfStudy: 3,
      gpa: 3.71,
      status: 'Active',
      enrollmentDate: '2024-09-02',
      guardianName: 'Grace Kiprotich',
      guardianPhone: '+254 748 119 200',
      address: '215 Cedar Park Road, Eldoret',
      notes: 'Microbiology laboratory peer mentor.',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'stu-0105',
      studentNumber: 'UEAB-2026-0105',
      firstName: 'Nadia',
      lastName: 'Wanjiku',
      email: 'nadia.wanjiku@ueab.ac.ke',
      phone: '+254 748 055 914',
      dateOfBirth: '2003-06-30',
      gender: 'Female',
      school: 'School of Business',
      department: 'Department of Accounting',
      program: 'BBA Accounting',
      minor: 'Minor in Finance',
      yearOfStudy: 4,
      gpa: 3.81,
      status: 'Graduated',
      enrollmentDate: '2022-09-05',
      guardianName: 'Joseph Wanjiku',
      guardianPhone: '+254 748 022 041',
      address: '77 Meadowbrook Drive',
      notes: 'Completed degree requirements with Magna Cum Laude distinction.',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'stu-0106',
      studentNumber: 'UEAB-2026-0106',
      firstName: 'Ethan',
      lastName: 'Mwangi',
      email: 'ethan.mwangi@ueab.ac.ke',
      phone: '+254 789 312 840',
      dateOfBirth: '2007-01-11',
      gender: 'Male',
      school: 'School of Science and Technology',
      department: 'Department of Technology and Applied Sciences',
      program: 'BSc Electronics Technology (Communication Electronics)',
      minor: 'Minor in Mathematics',
      yearOfStudy: 1,
      gpa: 3.45,
      status: 'Active',
      enrollmentDate: '2026-09-01',
      guardianName: 'Claire Mwangi',
      guardianPhone: '+254 789 390 121',
      address: 'Men’s Residence Hall, Room 314',
      notes: 'First-year engineering merit scholarship recipient.',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'stu-0107',
      studentNumber: 'UEAB-2026-0107',
      firstName: 'Priya',
      lastName: 'Patel',
      email: 'priya.patel@ueab.ac.ke',
      phone: '+254 752 964 102',
      dateOfBirth: '2005-09-23',
      gender: 'Female',
      school: 'School of Science and Technology',
      department: 'Department of Foods, Nutrition and Dietetics',
      program: 'BSc Foods, Nutrition, and Dietetics',
      minor: 'Minor in Hotel and Hospitality Management',
      yearOfStudy: 2,
      gpa: 3.79,
      status: 'On Leave',
      enrollmentDate: '2025-09-01',
      guardianName: 'Ramesh Patel',
      guardianPhone: '+254 752 944 019',
      address: '603 Oakridge Court',
      notes: 'Approved hospital dietetics internship leave.',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'stu-0108',
      studentNumber: 'UEAB-2026-0108',
      firstName: 'Marcus',
      lastName: 'Otieno',
      email: 'marcus.otieno@ueab.ac.ke',
      phone: '+254 730 971 208',
      dateOfBirth: '2004-03-05',
      gender: 'Male',
      school: 'School of Education, Humanities and Social Sciences',
      department: 'Department of Education',
      program: 'BEd (Sciences) - Mathematics',
      minor: 'Minor in Physics',
      yearOfStudy: 4,
      gpa: 3.52,
      status: 'Active',
      enrollmentDate: '2023-09-04',
      guardianName: 'Evelyn Otieno',
      guardianPhone: '+254 730 988 331',
      address: '940 Riverstone Way',
      notes: 'Completed teaching practice at Kapsabet Boys High School.',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'stu-0109',
      studentNumber: 'UEAB-2026-0109',
      firstName: 'Chloe',
      lastName: 'Mutua',
      email: 'chloe.mutua@ueab.ac.ke',
      phone: '+254 764 720 932',
      dateOfBirth: '2006-12-02',
      gender: 'Female',
      school: 'School of Education, Humanities and Social Sciences',
      department: 'Department of Humanities and Social Sciences',
      program: 'BA Counseling Psychology',
      minor: 'Minor in Social Work',
      yearOfStudy: 2,
      gpa: 3.68,
      status: 'Active',
      enrollmentDate: '2025-09-01',
      guardianName: 'Peter Mutua',
      guardianPhone: '+254 764 755 081',
      address: 'Baraton Ladies Annex, Suite 2A',
      notes: 'Peer counseling association coordinator.',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'stu-0110',
      studentNumber: 'UEAB-2026-0110',
      firstName: 'Kelvin',
      lastName: 'Njoroge',
      email: 'kelvin.njoroge@ueab.ac.ke',
      phone: '+254 791 483 720',
      dateOfBirth: '2005-07-19',
      gender: 'Male',
      school: 'School of Science and Technology',
      department: 'Department of Biological Sciences and Agriculture',
      program: 'BSc Agriculture (Horticulture Option)',
      minor: 'Minor in Environmental Studies',
      yearOfStudy: 3,
      gpa: 3.84,
      status: 'Active',
      enrollmentDate: '2024-09-02',
      guardianName: 'Beatrice Njoroge',
      guardianPhone: '+254 791 412 034',
      address: 'UEAB University Farm Cottages',
      notes: 'Greenhouse irrigation research assistant.',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'stu-0111',
      studentNumber: 'UEAB-2026-0111',
      firstName: 'Hannah',
      lastName: 'Achieng',
      email: 'hannah.achieng@ueab.ac.ke',
      phone: '+254 747 299 180',
      dateOfBirth: '2003-10-08',
      gender: 'Non-Binary',
      school: 'School of Science and Technology',
      department: 'Department of Mathematics, Chemistry and Physics',
      program: 'BSc Chemistry (Biochemistry)',
      minor: 'Minor in Applied Statistics',
      yearOfStudy: 4,
      gpa: 3.95,
      status: 'Graduated',
      enrollmentDate: '2022-09-05',
      guardianName: 'Paul Achieng',
      guardianPhone: '+254 747 233 102',
      address: '152 Northgate Crescent',
      notes: 'Valedictorian nominee for School of Science and Technology.',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'stu-0112',
      studentNumber: 'UEAB-2026-0112',
      firstName: 'Victor',
      lastName: 'Langat',
      email: 'victor.langat@ueab.ac.ke',
      phone: '+254 726 540 198',
      dateOfBirth: '2006-05-14',
      gender: 'Male',
      school: 'School of Education, Humanities and Social Sciences',
      department: 'Department of Theology and Religious Studies',
      program: 'BA Theology',
      minor: 'Minor in History',
      yearOfStudy: 2,
      gpa: 3.41,
      status: 'Active',
      enrollmentDate: '2025-09-01',
      guardianName: 'Ruth Langat',
      guardianPhone: '+254 726 580 021',
      address: '822 Southpark Boulevard',
      notes: 'Chaplaincy student outreach leader.',
      createdAt: now,
      updatedAt: now,
    },
  ];
}

const VALID_INCIDENT_SEVERITIES: ReadonlyArray<IncidentSeverity> = [
  'Critical',
  'High',
  'Medium',
  'Low',
];

const VALID_INCIDENT_STATUSES: ReadonlyArray<IncidentStatus> = [
  'Open',
  'Investigating',
  'Contained',
  'Resolved',
  'Closed',
];

function isFinalIncidentStatus(status: IncidentStatus): boolean {
  return status === 'Resolved' || status === 'Closed';
}

function createSeedIncidents(): SecurityIncident[] {
  return [
    {
      id: 'inc-001',
      incidentCode: 'INC-2026-001',
      title: 'Repeated Failed Logins on Registrar Admin Portal',
      description:
        'Automated credential stuffing attempts detected against the primary registrar sign-in endpoint from external IP blocks.',
      category: 'Authentication Security',
      severity: 'Critical',
      status: 'Investigating',
      assignedAnalyst: 'Faith Kamau',
      assignedAnalystEmail: 'faith.kamau@ueab.ac.ke',
      dueDate: '2026-12-01',
      reportedBy: 'IDS Monitor',
      createdAt: '2026-11-29T09:15:00.000Z',
      acknowledgedAt: '2026-11-29T10:00:00.000Z',
      updatedAt: '2026-11-30T14:20:00.000Z',
    },
    {
      id: 'inc-002',
      incidentCode: 'INC-2026-002',
      title: 'Unscheduled Bulk Export of Student Transcript Records',
      description:
        'A large CSV export containing over 400 student academic records was initiated outside normal business hours.',
      category: 'Data Exfiltration',
      severity: 'High',
      status: 'Open',
      assignedAnalyst: 'Daniel Bett',
      assignedAnalystEmail: 'daniel.bett@ueab.ac.ke',
      dueDate: '2026-12-02',
      reportedBy: 'Audit Guard',
      createdAt: '2026-11-30T19:40:00.000Z',
      updatedAt: '2026-11-30T19:40:00.000Z',
    },
    {
      id: 'inc-003',
      incidentCode: 'INC-2026-003',
      title: 'Phishing Campaign Targeting UEAB Student Email Accounts',
      description:
        'Spoofed tuition-clearance notice emails containing deceptive portal links were reported by three students.',
      category: 'Phishing & Social Engineering',
      severity: 'Medium',
      status: 'Contained',
      assignedAnalyst: 'Faith Kamau',
      assignedAnalystEmail: 'faith.kamau@ueab.ac.ke',
      dueDate: '2026-12-09',
      reportedBy: 'Campus Helpdesk',
      createdAt: '2026-12-02T11:10:00.000Z',
      acknowledgedAt: '2026-12-02T12:25:00.000Z',
      updatedAt: '2026-12-03T08:45:00.000Z',
    },
    {
      id: 'inc-004',
      incidentCode: 'INC-2026-004',
      title: 'TLS Certificate Renewal Warning on Library Gateway',
      description:
        'Automated TLS monitoring flagged an upcoming certificate expiration window on the campus library proxy node.',
      category: 'Infrastructure & Availability',
      severity: 'Low',
      status: 'Resolved',
      assignedAnalyst: 'Kelvin Ochieng',
      assignedAnalystEmail: 'kelvin.ochieng@ueab.ac.ke',
      dueDate: '2026-11-28',
      reportedBy: 'Infra Monitor',
      createdAt: '2026-11-25T07:00:00.000Z',
      acknowledgedAt: '2026-11-25T09:30:00.000Z',
      resolvedAt: '2026-11-27T16:30:00.000Z',
      updatedAt: '2026-11-27T16:30:00.000Z',
    },
    {
      id: 'inc-005',
      incidentCode: 'INC-2026-005',
      title: 'Suspicious Port Scan Against Campus Gateway Firewall',
      description:
        'Sequential TCP port enumeration probed public-facing campus services; perimeter firewall blocked source ASN and closed investigation.',
      category: 'Access Control & Privilege',
      severity: 'Medium',
      status: 'Closed',
      assignedAnalyst: 'Daniel Bett',
      assignedAnalystEmail: 'daniel.bett@ueab.ac.ke',
      dueDate: '2026-11-24',
      reportedBy: 'Firewall Sensor',
      createdAt: '2026-11-22T10:00:00.000Z',
      acknowledgedAt: '2026-11-22T10:45:00.000Z',
      resolvedAt: '2026-11-22T15:30:00.000Z',
      updatedAt: '2026-11-22T15:30:00.000Z',
    },
  ];
}

function createSeedAuditLogs(incidents: SecurityIncident[]): AuditLogEntry[] {
  const first = incidents[0];
  const second = incidents[1];
  const third = incidents[2];
  return [
    {
      id: 'aud-seed-006',
      timestamp: '2026-12-03T08:45:00.000Z',
      category: 'incident',
      action: 'INCIDENT_STATUS_CHANGED',
      actor: 'Faith Kamau',
      target: third ? third.incidentCode : 'INC-2026-003',
      summary: 'Updated status from Investigating to Contained',
      details:
        'Blocked sender domain on institutional mail relay and purged malicious messages.',
      ipAddress: '10.20.4.18',
      outcome: 'success',
    },
    {
      id: 'aud-seed-005',
      timestamp: '2026-12-02T11:12:00.000Z',
      category: 'incident',
      action: 'INCIDENT_ASSIGNED',
      actor: 'registrar',
      target: third ? third.incidentCode : 'INC-2026-003',
      summary: 'Assigned incident to Faith Kamau',
      details: 'Phishing investigation assigned with due date 2026-12-09.',
      ipAddress: '10.20.1.10',
      outcome: 'success',
    },
    {
      id: 'aud-seed-004',
      timestamp: '2026-11-30T19:40:00.000Z',
      category: 'incident',
      action: 'INCIDENT_CREATED',
      actor: 'Audit Guard',
      target: second ? second.incidentCode : 'INC-2026-002',
      summary: 'Created High-severity incident: Unscheduled Bulk Export',
      details: 'Assigned to Daniel Bett · Due 2026-12-02.',
      ipAddress: '127.0.0.1',
      outcome: 'warning',
    },
    {
      id: 'aud-seed-003',
      timestamp: '2026-11-29T09:16:00.000Z',
      category: 'auth',
      action: 'LOGIN_FAILED',
      actor: 'unknown_client',
      target: 'Admin Portal',
      summary: 'Failed login attempt (invalid credentials)',
      details: 'Multiple failed authentication attempts triggered critical alert.',
      ipAddress: '196.201.214.44',
      outcome: 'failure',
    },
    {
      id: 'aud-seed-002',
      timestamp: '2026-11-29T09:15:00.000Z',
      category: 'incident',
      action: 'INCIDENT_CREATED',
      actor: 'IDS Monitor',
      target: first ? first.incidentCode : 'INC-2026-001',
      summary: 'Created Critical incident: Repeated Failed Logins',
      details: 'Assigned to Faith Kamau · Due 2026-12-01.',
      ipAddress: '127.0.0.1',
      outcome: 'warning',
    },
    {
      id: 'aud-seed-001',
      timestamp: '2026-11-28T08:05:00.000Z',
      category: 'student',
      action: 'STUDENT_REGISTERED',
      actor: 'registrar',
      target: 'UEAB-2026-0112',
      summary: 'Registered initial cohort records (UEAB-2026-0101 to 0112)',
      details: 'Baseline institutional student registry seeded.',
      ipAddress: '127.0.0.1',
      outcome: 'success',
    },
  ];
}

function createSeedNotifications(
  incidents: SecurityIncident[]
): SystemNotification[] {
  const inc1 = incidents[0];
  const inc2 = incidents[1];
  const inc3 = incidents[2];
  return [
    {
      id: 'ntf-seed-004',
      type: 'status_change',
      title: 'Incident Status Updated: Contained',
      message: `${inc3?.incidentCode ?? 'INC-2026-003'} (${inc3?.title ?? 'Phishing Campaign'}) moved to Contained.`,
      recipient: inc3?.assignedAnalyst || 'Faith Kamau',
      incidentId: inc3?.id,
      incidentCode: inc3?.incidentCode,
      priority: 'normal',
      read: true,
      createdAt: '2026-12-03T08:45:00.000Z',
    },
    {
      id: 'ntf-seed-003',
      type: 'assignment',
      title: 'Incident Assigned to Daniel Bett',
      message: `You have been assigned ${inc2?.incidentCode ?? 'INC-2026-002'}: ${inc2?.title ?? 'Unscheduled Bulk Export'} (Due ${inc2?.dueDate ?? '2026-12-02'}).`,
      recipient: inc2?.assignedAnalyst || 'Daniel Bett',
      incidentId: inc2?.id,
      incidentCode: inc2?.incidentCode,
      priority: 'high',
      read: false,
      createdAt: '2026-11-30T19:40:00.000Z',
    },
    {
      id: 'ntf-seed-002',
      type: 'high_priority',
      title: 'High-Priority Alert: High Severity Incident',
      message: `${inc2?.incidentCode ?? 'INC-2026-002'} flagged with High severity in ${inc2?.category ?? 'Data Exfiltration'}.`,
      recipient: 'Security Operations & Registrar',
      incidentId: inc2?.id,
      incidentCode: inc2?.incidentCode,
      priority: 'high',
      read: false,
      createdAt: '2026-11-30T19:40:00.000Z',
    },
    {
      id: 'ntf-seed-001',
      type: 'high_priority',
      title: 'Critical Security Alert Detected',
      message: `${inc1?.incidentCode ?? 'INC-2026-001'}: ${inc1?.title ?? 'Repeated Failed Logins'} requires immediate investigation.`,
      recipient: 'Security Operations & Registrar',
      incidentId: inc1?.id,
      incidentCode: inc1?.incidentCode,
      priority: 'critical',
      read: false,
      createdAt: '2026-11-29T09:15:00.000Z',
    },
  ];
}

function createSeedAiAnalyses(
  incidents: SecurityIncident[]
): ThreatAnalysisRecord[] {
  const inc1 = incidents[0];
  const inc2 = incidents[1];
  return [
    {
      id: 'aia-seed-001',
      analysisCode: 'AIA-2026-001',
      eventTitle: 'Repeated Failed Logins on Registrar Admin Portal',
      eventSource: 'IDS Authentication Telemetry',
      rawEvidence:
        '18 failed login attempts within 4 minutes against Admin Portal from external IP 196.201.214.44 targeting registrar account, followed by rapid username enumeration probes.',
      sourceIncidentId: inc1?.id,
      sourceIncidentCode: inc1?.incidentCode ?? 'INC-2026-001',
      suggestedCategory: 'Brute-Force / Credential Attack',
      recommendedSeverity: 'Critical',
      threatExplanation:
        'A high burst of failed authentication attempts originating from a single external IP block indicates automated credential-stuffing or brute-force password guessing aimed at gaining privileged registrar access.',
      evidenceSummary:
        'Telemetry logged 18 consecutive failed logins in under 4 minutes from 196.201.214.44 targeting institutional administrator credentials.',
      keyIndicators: [
        '18 failed authentication events in 4 minutes',
        'Single external source IP 196.201.214.44',
        'Targeted privileged Admin Portal login endpoint',
      ],
      investigationSteps: [
        'Review subsequent successful or failed authentication logs for the targeted registrar account.',
        'Check whether source IP 196.201.214.44 appears across campus VPN or student portal access logs.',
        'Verify with the registrar account owner that no unrecognized sign-in sessions exist and rotate credentials if exposure is suspected.',
        'Recommend network team evaluate rate-limit thresholds and temporary IP block policies.',
      ],
      confidenceScore: 92,
      confidenceLevel: 'High',
      uncertaintyNotes:
        'Telemetry confirms burst failure pattern, though user-agent strings and GeoIP ASN details were not included to distinguish distributed botnets from a single misconfigured script.',
      modelUsed: 'gemini-4-hydrogen',
      analyzedBy: 'Faith Kamau',
      createdAt: '2026-11-29T09:20:00.000Z',
      reviewStatus: 'accepted',
      reviewedBy: 'Faith Kamau',
      reviewedAt: '2026-11-29T09:42:00.000Z',
      reviewerNotes:
        'Confirmed brute-force pattern; reviewed subsequent session audit logs and linked to INC-2026-001.',
      finalCategory: 'Brute-Force / Credential Attack',
      finalSeverity: 'Critical',
      linkedIncidentId: inc1?.id,
      linkedIncidentCode: inc1?.incidentCode ?? 'INC-2026-001',
    },
    {
      id: 'aia-seed-002',
      analysisCode: 'AIA-2026-002',
      eventTitle: 'Unscheduled Bulk Export of Student Transcript Records',
      eventSource: 'Audit Guard Data Monitor',
      rawEvidence:
        'Bulk CSV export of 412 student transcript and guardian records initiated at 19:40 UTC from internal subnet 10.20.3.19 outside registrar office operating hours.',
      sourceIncidentId: inc2?.id,
      sourceIncidentCode: inc2?.incidentCode ?? 'INC-2026-002',
      suggestedCategory: 'Data Exfiltration',
      recommendedSeverity: 'Critical',
      threatExplanation:
        'Large-volume extraction of sensitive student academic and contact data outside standard working hours may indicate unauthorized data staging, compromised staff credentials, or policy bypass.',
      evidenceSummary:
        'Audit Guard recorded a 412-record student CSV export at 19:40 UTC from workstation 10.20.3.19.',
      keyIndicators: [
        '412 student records exported in single batch',
        'Off-hours activity at 19:40 UTC',
        'Internal workstation IP 10.20.3.19',
      ],
      investigationSteps: [
        'Confirm with the initiating staff member whether an authorized evening accreditation audit was scheduled.',
        'Inspect preceding login history for the session to verify workstation and MFA integrity.',
        'Review outbound proxy/email logs from 10.20.3.19 for external file transfers.',
      ],
      confidenceScore: 76,
      confidenceLevel: 'Medium',
      uncertaintyNotes:
        'Activity originated from an internal campus subnet rather than an external IP; it could reflect legitimate late-hour registrar reporting pending user confirmation.',
      modelUsed: 'gemini-4-hydrogen',
      analyzedBy: 'Daniel Bett',
      createdAt: '2026-11-30T19:48:00.000Z',
      reviewStatus: 'corrected',
      reviewedBy: 'Daniel Bett',
      reviewedAt: '2026-11-30T20:05:00.000Z',
      reviewerNotes:
        'Adjusted severity from Critical to High pending scheduled verification with the Exams Office.',
      finalCategory: 'Data Exfiltration',
      finalSeverity: 'High',
      linkedIncidentId: inc2?.id,
      linkedIncidentCode: inc2?.incidentCode ?? 'INC-2026-002',
    },
  ];
}

function getTodayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function pushAuditLog(
  store: StoreData,
  entry: Omit<AuditLogEntry, 'id' | 'timestamp'> & { timestamp?: string }
): AuditLogEntry {
  const fullEntry: AuditLogEntry = {
    id: `aud-${crypto.randomUUID().slice(0, 8)}`,
    timestamp: entry.timestamp ?? new Date().toISOString(),
    category: entry.category,
    action: entry.action,
    actor: entry.actor || 'system',
    target: entry.target || '-',
    summary: entry.summary,
    details: entry.details || '',
    ipAddress: entry.ipAddress || '127.0.0.1',
    outcome: entry.outcome,
  };
  store.auditLogs.unshift(fullEntry);
  if (store.auditLogs.length > MAX_AUDIT_LOGS) {
    store.auditLogs.length = MAX_AUDIT_LOGS;
  }
  return fullEntry;
}

function pushNotification(
  store: StoreData,
  input: Omit<SystemNotification, 'id' | 'read' | 'createdAt'> & {
    read?: boolean;
    createdAt?: string;
  }
): SystemNotification {
  const notification: SystemNotification = {
    id: `ntf-${crypto.randomUUID().slice(0, 8)}`,
    type: input.type,
    title: input.title,
    message: input.message,
    recipient: input.recipient || 'All Administrators',
    incidentId: input.incidentId,
    incidentCode: input.incidentCode,
    priority: input.priority,
    read: input.read ?? false,
    createdAt: input.createdAt ?? new Date().toISOString(),
  };
  store.notifications.unshift(notification);
  if (store.notifications.length > MAX_NOTIFICATIONS) {
    store.notifications.length = MAX_NOTIFICATIONS;
  }
  return notification;
}

function syncOverdueRemindersOnStore(
  store: StoreData,
  actor = 'Overdue Monitor',
  ipAddress = '127.0.0.1'
): number {
  const today = getTodayIsoDate();
  let added = 0;

  for (const incident of store.incidents) {
    if (isFinalIncidentStatus(incident.status)) continue;
    if (!incident.dueDate || incident.dueDate >= today) continue;

    const alreadyRemindedToday = store.notifications.some(
      (n) =>
        n.type === 'overdue_reminder' &&
        n.incidentId === incident.id &&
        n.createdAt.slice(0, 10) === today
    );
    if (alreadyRemindedToday) continue;

    const assignee = incident.assignedAnalyst || 'Unassigned Security Analyst';
    pushNotification(store, {
      type: 'overdue_reminder',
      title: `Overdue Investigation Reminder: ${incident.incidentCode}`,
      message: `Investigation "${incident.title}" assigned to ${assignee} passed its due date (${incident.dueDate}) and remains ${incident.status}.`,
      recipient: assignee,
      incidentId: incident.id,
      incidentCode: incident.incidentCode,
      priority:
        incident.severity === 'Critical' || incident.severity === 'High'
          ? 'critical'
          : 'high',
    });

    pushAuditLog(store, {
      category: 'incident',
      action: 'OVERDUE_REMINDER_TRIGGERED',
      actor,
      target: incident.incidentCode,
      summary: `Triggered overdue investigation reminder for ${assignee}`,
      details: `Due date ${incident.dueDate} passed; current status is ${incident.status} (${incident.severity}).`,
      ipAddress,
      outcome: 'warning',
    });

    added += 1;
  }

  return added;
}

function ensureStoreFile(): StoreData {
  const storePath = getStorePath();
  const storeDir = path.dirname(storePath);
  if (!fs.existsSync(storeDir)) {
    fs.mkdirSync(storeDir, { recursive: true });
  }
  if (!fs.existsSync(storePath)) {
    const seedIncidents = createSeedIncidents();
    const initial: StoreData = {
      admin: null,
      students: createSeedStudents(),
      auditLogs: createSeedAuditLogs(seedIncidents),
      incidents: seedIncidents,
      notifications: createSeedNotifications(seedIncidents),
      aiAnalyses: createSeedAiAnalyses(seedIncidents),
    };
    syncOverdueRemindersOnStore(initial);
    writeStore(initial);
    return initial;
  }
  const raw = fs.readFileSync(storePath, 'utf8');
  const parsed = JSON.parse(raw) as Partial<StoreData>;

  let needsSave = false;
  let incidents = Array.isArray(parsed.incidents) ? parsed.incidents : null;
  if (!incidents) {
    incidents = createSeedIncidents();
    needsSave = true;
  }

  for (const inc of incidents) {
    if (inc.status !== 'Open' && !inc.acknowledgedAt) {
      inc.acknowledgedAt = inc.updatedAt || inc.createdAt;
      needsSave = true;
    }
    if (isFinalIncidentStatus(inc.status) && !inc.resolvedAt) {
      inc.resolvedAt = inc.updatedAt || inc.createdAt;
      needsSave = true;
    }
  }

  let auditLogs = Array.isArray(parsed.auditLogs) ? parsed.auditLogs : null;
  if (!auditLogs) {
    auditLogs = createSeedAuditLogs(incidents);
    needsSave = true;
  }

  let notifications = Array.isArray(parsed.notifications)
    ? parsed.notifications
    : null;
  if (!notifications) {
    notifications = createSeedNotifications(incidents);
    needsSave = true;
  }

  let aiAnalyses = Array.isArray(parsed.aiAnalyses) ? parsed.aiAnalyses : null;
  if (!aiAnalyses) {
    aiAnalyses = createSeedAiAnalyses(incidents);
    needsSave = true;
  }

  const store: StoreData = {
    admin: parsed.admin ?? null,
    students: Array.isArray(parsed.students) ? parsed.students : [],
    auditLogs,
    incidents,
    notifications,
    aiAnalyses,
  };

  const addedOverdue = syncOverdueRemindersOnStore(store);
  if (addedOverdue > 0) {
    needsSave = true;
  }

  if (needsSave) {
    writeStore(store);
  }
  return store;
}

function writeStore(data: StoreData): void {
  const storePath = getStorePath();
  const storeDir = path.dirname(storePath);
  if (!fs.existsSync(storeDir)) {
    fs.mkdirSync(storeDir, { recursive: true });
  }
  const tmpPath = `${storePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, storePath);
}

function resolveUsername(admin: StoredAdmin): string {
  if (admin.username && admin.username.trim().length > 0) {
    return admin.username.trim();
  }
  return admin.email.split('@')[0] || 'registrar';
}

export function isEnvPasscodeActive(): boolean {
  const val = process.env.ADMIN_PASSCODE;
  return typeof val === 'string' && val.trim().length > 0;
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyScryptHash(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

function verifyConstantTimeString(input: string, target: string): boolean {
  const a = crypto.createHash('sha256').update(input).digest();
  const b = crypto.createHash('sha256').update(target).digest();
  return crypto.timingSafeEqual(a, b);
}

export function getAuthStatus(): {
  initialized: boolean;
  envPasscodeActive: boolean;
  adminEmail?: string;
  adminUsername?: string;
} {
  const store = ensureStoreFile();
  const envActive = isEnvPasscodeActive();
  return {
    initialized: envActive || Boolean(store.admin),
    envPasscodeActive: envActive,
    adminEmail: store.admin?.email,
    adminUsername: store.admin ? resolveUsername(store.admin) : undefined,
  };
}

export function bootstrapAdmin(params: {
  username: string;
  fullName: string;
  email: string;
  password: string;
}): AuthUser {
  if (isEnvPasscodeActive()) {
    throw new StoreError(
      409,
      'Administrator passcode is managed via server environment configuration.'
    );
  }
  const store = ensureStoreFile();
  if (store.admin) {
    throw new StoreError(
      409,
      'Administrator account has already been claimed. Please sign in.'
    );
  }

  const username = params.username.trim().toLowerCase();
  const fullName = params.fullName.trim();
  const email = params.email.trim().toLowerCase();
  const password = params.password;

  if (!/^[a-z0-9._-]{3,40}$/.test(username)) {
    throw new StoreError(
      400,
      'Username must be 3 to 40 characters using letters, numbers, dots, underscores, or hyphens.'
    );
  }
  if (fullName.length < 2 || fullName.length > 80) {
    throw new StoreError(400, 'Full name must be between 2 and 80 characters.');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new StoreError(400, 'Please enter a valid institutional email address.');
  }
  if (password.length < 8 || password.length > 128) {
    throw new StoreError(400, 'Password must be between 8 and 128 characters.');
  }

  const now = new Date().toISOString();
  const admin: StoredAdmin = {
    id: 'admin-primary',
    username,
    email,
    fullName,
    passwordHash: hashPassword(password),
    createdAt: now,
    updatedAt: now,
  };
  store.admin = admin;
  writeStore(store);

  return {
    id: admin.id,
    username,
    email: admin.email,
    fullName: admin.fullName,
    role: 'admin',
  };
}

export function authenticateAdmin(params: {
  identifier: string;
  password: string;
}): AuthUser {
  const store = ensureStoreFile();
  const submitted = params.identifier.trim().toLowerCase();
  const submittedPassword = params.password;

  if (!submittedPassword) {
    throw new StoreError(400, 'Password is required.');
  }

  if (isEnvPasscodeActive()) {
    const expectedPasscode = (process.env.ADMIN_PASSCODE ?? '').trim();
    if (!verifyConstantTimeString(submittedPassword, expectedPasscode)) {
      throw new StoreError(401, 'Invalid administrator credentials.');
    }
    const fallbackEmail =
      submitted && submitted.includes('@')
        ? submitted
        : store.admin?.email || 'registrar@ueab.ac.ke';
    const fallbackUsername =
      submitted && !submitted.includes('@')
        ? submitted
        : store.admin
          ? resolveUsername(store.admin)
          : 'registrar';
    return {
      id: 'admin-env',
      username: fallbackUsername,
      email: fallbackEmail,
      fullName: store.admin?.fullName || 'System Administrator',
      role: 'admin',
    };
  }

  if (!store.admin) {
    throw new StoreError(
      403,
      'Administrator account has not been initialized yet.'
    );
  }

  const storedUsername = resolveUsername(store.admin).toLowerCase();
  const storedEmail = store.admin.email.toLowerCase();

  if (!submitted || (submitted !== storedEmail && submitted !== storedUsername)) {
    throw new StoreError(401, 'Invalid administrator username/email or password.');
  }

  if (!verifyScryptHash(submittedPassword, store.admin.passwordHash)) {
    throw new StoreError(401, 'Invalid administrator username/email or password.');
  }

  return {
    id: store.admin.id,
    username: storedUsername,
    email: store.admin.email,
    fullName: store.admin.fullName,
    role: 'admin',
  };
}

export function logAuthEvent(params: {
  action: 'USER_LOGIN' | 'LOGIN_FAILED' | 'ADMIN_CLAIMED' | 'USER_LOGOUT';
  actor: string;
  summary: string;
  details?: string;
  ipAddress?: string;
  outcome: AuditOutcome;
}): void {
  const store = ensureStoreFile();
  pushAuditLog(store, {
    category: 'auth',
    action: params.action,
    actor: params.actor || 'unknown',
    target: 'Admin Portal',
    summary: params.summary,
    details: params.details || '',
    ipAddress: params.ipAddress || '127.0.0.1',
    outcome: params.outcome,
  });
  writeStore(store);
}

export function updateAdminAccount(
  params: {
    currentPassword: string;
    newPassword?: string;
    username?: string;
    fullName?: string;
    email?: string;
  },
  ctx?: ActorContext
): AuthUser {
  if (isEnvPasscodeActive()) {
    throw new StoreError(
      400,
      'Account credential changes are disabled while ADMIN_PASSCODE environment secret is active.'
    );
  }
  const store = ensureStoreFile();
  if (!store.admin) {
    throw new StoreError(404, 'Administrator account not found.');
  }
  if (!verifyScryptHash(params.currentPassword, store.admin.passwordHash)) {
    throw new StoreError(401, 'Current password is incorrect.');
  }

  const prevUsername = resolveUsername(store.admin);
  const nextUsername =
    params.username !== undefined
      ? params.username.trim().toLowerCase()
      : prevUsername;
  if (!/^[a-z0-9._-]{3,40}$/.test(nextUsername)) {
    throw new StoreError(
      400,
      'Username must be 3 to 40 characters using letters, numbers, dots, underscores, or hyphens.'
    );
  }

  const nextFullName =
    params.fullName !== undefined ? params.fullName.trim() : store.admin.fullName;
  if (nextFullName.length < 2 || nextFullName.length > 80) {
    throw new StoreError(400, 'Full name must be between 2 and 80 characters.');
  }

  const nextEmail =
    params.email !== undefined
      ? params.email.trim().toLowerCase()
      : store.admin.email;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextEmail)) {
    throw new StoreError(400, 'Please enter a valid institutional email address.');
  }

  const changedParts: string[] = [];
  if (nextUsername !== prevUsername) {
    changedParts.push(`username (${prevUsername} -> ${nextUsername})`);
  }
  if (nextFullName !== store.admin.fullName) {
    changedParts.push(`full name updated`);
  }
  if (nextEmail !== store.admin.email) {
    changedParts.push(`email updated to ${nextEmail}`);
  }

  let nextHash = store.admin.passwordHash;
  if (params.newPassword && params.newPassword.length > 0) {
    if (params.newPassword.length < 8 || params.newPassword.length > 128) {
      throw new StoreError(
        400,
        'New password must be between 8 and 128 characters.'
      );
    }
    nextHash = hashPassword(params.newPassword);
    changedParts.push('password rotated');
  }

  store.admin = {
    ...store.admin,
    username: nextUsername,
    fullName: nextFullName,
    email: nextEmail,
    passwordHash: nextHash,
    updatedAt: new Date().toISOString(),
  };

  pushAuditLog(store, {
    category: 'account',
    action: 'ADMIN_ACCOUNT_UPDATED',
    actor: ctx?.actor || nextUsername,
    target: `@${nextUsername}`,
    summary: 'Updated administrator account settings',
    details:
      changedParts.length > 0
        ? `Changes: ${changedParts.join(', ')}.`
        : 'Profile settings saved.',
    ipAddress: ctx?.ipAddress || '127.0.0.1',
    outcome: 'success',
  });

  writeStore(store);

  return {
    id: store.admin.id,
    username: nextUsername,
    email: store.admin.email,
    fullName: store.admin.fullName,
    role: 'admin',
  };
}

export function issueAuthToken(user: AuthUser): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString(
    'base64url'
  );
  const nowSec = Math.floor(Date.now() / 1000);
  const payload: TokenPayload = {
    sub: user.id,
    username: user.username,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    iat: nowSec,
    exp: nowSec + 60 * 60 * 8,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const data = `${header}.${payloadB64}`;
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(data)
    .digest('base64url');
  return `${data}.${sig}`;
}

export function verifyAuthToken(token: string): AuthUser | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, payloadB64, sig] = parts;
  if (!header || !payloadB64 || !sig) return null;

  const data = `${header}.${payloadB64}`;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(data)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(payloadB64, 'base64url').toString('utf8')
    ) as TokenPayload;
    const nowSec = Math.floor(Date.now() / 1000);
    if (!parsed.exp || parsed.exp < nowSec) {
      return null;
    }
    return {
      id: parsed.sub,
      username: parsed.username || parsed.email.split('@')[0],
      email: parsed.email,
      fullName: parsed.fullName,
      role: parsed.role,
    };
  } catch {
    return null;
  }
}

export class StoreError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function validateAndNormalizeStudent(raw: unknown): StudentFormData {
  if (!raw || typeof raw !== 'object') {
    throw new StoreError(400, 'Invalid student payload.');
  }
  const input = raw as Record<string, unknown>;

  const str = (key: string, label: string, min = 1, max = 140): string => {
    const v = typeof input[key] === 'string' ? input[key].trim() : '';
    if (v.length < min || v.length > max) {
      throw new StoreError(
        400,
        `${label} must be between ${min} and ${max} characters.`
      );
    }
    return v;
  };

  const optStr = (key: string, max = 400): string => {
    const v = typeof input[key] === 'string' ? input[key].trim() : '';
    if (v.length > max) {
      throw new StoreError(400, `${key} cannot exceed ${max} characters.`);
    }
    return v;
  };

  const studentNumber = str('studentNumber', 'Registration number', 3, 50).toUpperCase();
  if (!/^[A-Z0-9-]+$/.test(studentNumber)) {
    throw new StoreError(
      400,
      'Registration number may only contain letters, numbers, and hyphens.'
    );
  }

  const firstName = str('firstName', 'First name', 1, 60);
  const lastName = str('lastName', 'Last name', 1, 60);
  const email = str('email', 'Email address', 5, 120).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new StoreError(400, 'Please provide a valid email address.');
  }

  const phone = str('phone', 'Phone number', 5, 32);
  const dateOfBirth = str('dateOfBirth', 'Date of birth', 10, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth)) {
    throw new StoreError(400, 'Date of birth must be in YYYY-MM-DD format.');
  }

  const genderRaw = str('gender', 'Gender', 1, 30) as GenderOption;
  if (!VALID_GENDERS.includes(genderRaw)) {
    throw new StoreError(400, 'Invalid gender selection.');
  }

  const department = str('department', 'Department', 2, 100);
  const program = str('program', 'Course / Programme', 2, 140);
  const providedSchool = optStr('school', 120);
  const school = providedSchool || findSchoolByDepartment(department);
  const minor = optStr('minor', 120);

  const yearOfStudy = Number(input.yearOfStudy);
  if (!Number.isInteger(yearOfStudy) || yearOfStudy < 1 || yearOfStudy > 6) {
    throw new StoreError(400, 'Year of study must be an integer between 1 and 6.');
  }

  const gpa = Number(input.gpa);
  if (!Number.isFinite(gpa) || gpa < 0 || gpa > 4.0) {
    throw new StoreError(400, 'GPA must be between 0.00 and 4.00.');
  }

  const statusRaw = str('status', 'Enrollment status', 2, 30) as StudentStatus;
  if (!VALID_STATUSES.includes(statusRaw)) {
    throw new StoreError(400, 'Invalid enrollment status.');
  }

  const enrollmentDate = str('enrollmentDate', 'Enrollment date', 10, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(enrollmentDate)) {
    throw new StoreError(400, 'Enrollment date must be in YYYY-MM-DD format.');
  }

  const guardianName = optStr('guardianName', 80);
  const guardianPhone = optStr('guardianPhone', 32);
  const address = optStr('address', 200);
  const notes = optStr('notes', 500);

  return {
    studentNumber,
    firstName,
    lastName,
    email,
    phone,
    dateOfBirth,
    gender: genderRaw,
    school,
    department,
    program,
    minor,
    yearOfStudy,
    gpa: Math.round(gpa * 100) / 100,
    status: statusRaw,
    enrollmentDate,
    guardianName,
    guardianPhone,
    address,
    notes,
  };
}

export function listStudents(query: {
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
}): StudentListResponse {
  const store = ensureStoreFile();
  const allDepartments = Array.from(
    new Set([
      ...ALL_UEAB_DEPARTMENTS,
      ...store.students.map((s) => s.department),
    ])
  ).sort((a, b) => a.localeCompare(b));
  const allCourses = Array.from(
    new Set([...ALL_UEAB_MAJORS, ...store.students.map((s) => s.program)])
  ).sort((a, b) => a.localeCompare(b));

  const search = (query.search ?? '').trim().toLowerCase();
  const department = (query.department ?? '').trim();
  const course = (query.course ?? '').trim();
  const gender = (query.gender ?? '').trim();
  const status = (query.status ?? '').trim();
  const year = query.year ? Number(query.year) : 0;

  let filtered = store.students.filter((student) => {
    if (department && department !== 'All' && student.department !== department) {
      return false;
    }
    if (course && course !== 'All' && student.program !== course) {
      return false;
    }
    if (gender && gender !== 'All' && student.gender !== gender) {
      return false;
    }
    if (status && status !== 'All' && student.status !== status) {
      return false;
    }
    if (year > 0 && student.yearOfStudy !== year) {
      return false;
    }
    if (search) {
      const haystack = [
        student.studentNumber,
        `${student.firstName} ${student.lastName}`,
        student.email,
        student.school ?? '',
        student.department,
        student.program,
        student.minor ?? '',
        student.phone,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(search)) {
        return false;
      }
    }
    return true;
  });

  const sortBy = query.sortBy ?? 'studentNumber';
  const sortDir = query.sortDir === 'desc' ? -1 : 1;

  filtered = filtered.sort((a, b) => {
    switch (sortBy) {
      case 'name':
        return (
          `${a.lastName} ${a.firstName}`.localeCompare(
            `${b.lastName} ${b.firstName}`
          ) * sortDir
        );
      case 'department':
        return a.department.localeCompare(b.department) * sortDir;
      case 'program':
        return a.program.localeCompare(b.program) * sortDir;
      case 'gender':
        return a.gender.localeCompare(b.gender) * sortDir;
      case 'yearOfStudy':
        return (a.yearOfStudy - b.yearOfStudy) * sortDir;
      case 'gpa':
        return (a.gpa - b.gpa) * sortDir;
      case 'status':
        return a.status.localeCompare(b.status) * sortDir;
      case 'enrollmentDate':
        return a.enrollmentDate.localeCompare(b.enrollmentDate) * sortDir;
      case 'studentNumber':
      default:
        return a.studentNumber.localeCompare(b.studentNumber) * sortDir;
    }
  });

  const pageSize = Math.min(Math.max(Number(query.pageSize) || 10, 1), 100);
  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(Math.max(Number(query.page) || 1, 1), totalPages);
  const start = (page - 1) * pageSize;

  return {
    items: filtered.slice(start, start + pageSize),
    total,
    page,
    pageSize,
    totalPages,
    departments: allDepartments,
    courses: allCourses,
  };
}

export function getStudentById(id: string): Student {
  const store = ensureStoreFile();
  const student = store.students.find((s) => s.id === id);
  if (!student) {
    throw new StoreError(404, 'Student record not found.');
  }
  return student;
}

export function createStudent(raw: unknown, ctx?: ActorContext): Student {
  const data = validateAndNormalizeStudent(raw);
  const store = ensureStoreFile();

  if (
    store.students.some(
      (s) => s.studentNumber.toUpperCase() === data.studentNumber
    )
  ) {
    throw new StoreError(
      409,
      `A student with registration number "${data.studentNumber}" is already registered.`
    );
  }
  if (store.students.some((s) => s.email.toLowerCase() === data.email)) {
    throw new StoreError(
      409,
      `A student with email "${data.email}" is already registered.`
    );
  }

  const now = new Date().toISOString();
  const newStudent: Student = {
    id: `stu-${crypto.randomUUID().slice(0, 8)}`,
    ...data,
    createdAt: now,
    updatedAt: now,
  };
  store.students.unshift(newStudent);

  pushAuditLog(store, {
    category: 'student',
    action: 'STUDENT_REGISTERED',
    actor: ctx?.actor || 'registrar',
    target: newStudent.studentNumber,
    summary: `Registered student ${newStudent.firstName} ${newStudent.lastName}`,
    details: `${newStudent.program} (${newStudent.department}) · Year ${newStudent.yearOfStudy} · ${newStudent.status}`,
    ipAddress: ctx?.ipAddress || '127.0.0.1',
    outcome: 'success',
  });

  writeStore(store);
  return newStudent;
}

export function updateStudent(
  id: string,
  raw: unknown,
  ctx?: ActorContext
): Student {
  const data = validateAndNormalizeStudent(raw);
  const store = ensureStoreFile();
  const index = store.students.findIndex((s) => s.id === id);
  if (index === -1) {
    throw new StoreError(404, 'Student record not found.');
  }

  if (
    store.students.some(
      (s) => s.id !== id && s.studentNumber.toUpperCase() === data.studentNumber
    )
  ) {
    throw new StoreError(
      409,
      `Another student is already registered with registration number "${data.studentNumber}".`
    );
  }
  if (
    store.students.some(
      (s) => s.id !== id && s.email.toLowerCase() === data.email
    )
  ) {
    throw new StoreError(
      409,
      `Another student is already registered with email "${data.email}".`
    );
  }

  const existing = store.students[index];
  const updated: Student = {
    ...existing,
    ...data,
    updatedAt: new Date().toISOString(),
  };

  const changedFields: string[] = [];
  if (existing.status !== updated.status) {
    changedFields.push(`status (${existing.status} -> ${updated.status})`);
  }
  if (existing.program !== updated.program) {
    changedFields.push(`programme (${existing.program} -> ${updated.program})`);
  }
  if (existing.gpa !== updated.gpa) {
    changedFields.push(`GPA (${existing.gpa.toFixed(2)} -> ${updated.gpa.toFixed(2)})`);
  }
  if (existing.yearOfStudy !== updated.yearOfStudy) {
    changedFields.push(`year (${existing.yearOfStudy} -> ${updated.yearOfStudy})`);
  }
  if (
    existing.firstName !== updated.firstName ||
    existing.lastName !== updated.lastName
  ) {
    changedFields.push('name');
  }
  if (existing.email !== updated.email || existing.phone !== updated.phone) {
    changedFields.push('contact info');
  }

  store.students[index] = updated;

  pushAuditLog(store, {
    category: 'student',
    action: 'STUDENT_UPDATED',
    actor: ctx?.actor || 'registrar',
    target: updated.studentNumber,
    summary: `Updated record for ${updated.firstName} ${updated.lastName}`,
    details:
      changedFields.length > 0
        ? `Updated fields: ${changedFields.join(', ')}.`
        : 'Saved student record details.',
    ipAddress: ctx?.ipAddress || '127.0.0.1',
    outcome: 'success',
  });

  writeStore(store);
  return updated;
}

export function deleteStudent(
  id: string,
  ctx?: ActorContext
): { deletedId: string } {
  const store = ensureStoreFile();
  const index = store.students.findIndex((s) => s.id === id);
  if (index === -1) {
    throw new StoreError(404, 'Student record not found.');
  }
  const target = store.students[index];
  store.students.splice(index, 1);

  pushAuditLog(store, {
    category: 'student',
    action: 'STUDENT_DELETED',
    actor: ctx?.actor || 'registrar',
    target: target.studentNumber,
    summary: `Deleted student record ${target.firstName} ${target.lastName}`,
    details: `Removed ${target.program} (${target.department}) record from registry.`,
    ipAddress: ctx?.ipAddress || '127.0.0.1',
    outcome: 'warning',
  });

  writeStore(store);
  return { deletedId: id };
}

export function getNextStudentNumber(): string {
  const store = ensureStoreFile();
  const year = new Date().getFullYear();
  let maxSeq = 100;
  for (const s of store.students) {
    const match = s.studentNumber.match(/(\d+)$/);
    if (match) {
      const n = Number(match[1]);
      if (n > maxSeq) maxSeq = n;
    }
  }
  return `UEAB-${year}-${String(maxSeq + 1).padStart(4, '0')}`;
}

export function getDashboardStats(): DashboardStats {
  const store = ensureStoreFile();
  const students = store.students;
  const totalStudents = students.length;
  const activeStudents = students.filter((s) => s.status === 'Active').length;
  const onLeaveStudents = students.filter((s) => s.status === 'On Leave').length;
  const graduatedStudents = students.filter(
    (s) => s.status === 'Graduated'
  ).length;
  const withdrawnStudents = students.filter(
    (s) => s.status === 'Withdrawn'
  ).length;

  const averageGpa =
    totalStudents > 0
      ? Math.round(
          (students.reduce((acc, s) => acc + s.gpa, 0) / totalStudents) * 100
        ) / 100
      : 0;

  const deptMap = new Map<string, Student[]>();
  const courseMap = new Map<string, Student[]>();
  const genderMap = new Map<GenderOption, number>([
    ['Female', 0],
    ['Male', 0],
    ['Non-Binary', 0],
    ['Prefer not to say', 0],
  ]);

  for (const s of students) {
    const dList = deptMap.get(s.department) ?? [];
    dList.push(s);
    deptMap.set(s.department, dList);

    const cList = courseMap.get(s.program) ?? [];
    cList.push(s);
    courseMap.set(s.program, cList);

    genderMap.set(s.gender, (genderMap.get(s.gender) ?? 0) + 1);
  }

  const departmentBreakdown = Array.from(deptMap.entries())
    .map(([department, list]) => ({
      department,
      count: list.length,
      activeCount: list.filter((s) => s.status === 'Active').length,
      averageGpa:
        Math.round(
          (list.reduce((acc, s) => acc + s.gpa, 0) / list.length) * 100
        ) / 100,
    }))
    .sort((a, b) => b.count - a.count);

  const courseBreakdown = Array.from(courseMap.entries())
    .map(([course, list]) => ({
      course,
      department: list[0]?.department || '',
      count: list.length,
      activeCount: list.filter((s) => s.status === 'Active').length,
      averageGpa:
        Math.round(
          (list.reduce((acc, s) => acc + s.gpa, 0) / list.length) * 100
        ) / 100,
    }))
    .sort((a, b) => b.count - a.count);

  const genderBreakdown = Array.from(genderMap.entries()).map(
    ([gender, count]) => ({ gender, count })
  );

  const yearMap = new Map<number, number>();
  for (let y = 1; y <= 4; y++) {
    yearMap.set(y, 0);
  }
  for (const s of students) {
    yearMap.set(s.yearOfStudy, (yearMap.get(s.yearOfStudy) ?? 0) + 1);
  }
  const yearBreakdown = Array.from(yearMap.entries())
    .map(([year, count]) => ({ year, count }))
    .sort((a, b) => a.year - b.year);

  const recentRegistrations = [...students]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 5);

  return {
    totalStudents,
    activeStudents,
    onLeaveStudents,
    graduatedStudents,
    withdrawnStudents,
    averageGpa,
    departmentsCount: departmentBreakdown.length,
    coursesCount: courseBreakdown.length,
    departmentBreakdown,
    courseBreakdown,
    genderBreakdown,
    yearBreakdown,
    recentRegistrations,
  };
}

function escapeCsvCell(value: string | number): string {
  let text = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  if (/[",\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function exportStudentsCsv(
  query: {
    search?: string;
    department?: string;
    course?: string;
    gender?: string;
    status?: string;
    year?: string;
  },
  ctx?: ActorContext
): string {
  const { items } = listStudents({
    ...query,
    page: 1,
    pageSize: 10000,
  });

  const headers = [
    'Registration Number',
    'First Name',
    'Last Name',
    'Email',
    'Phone',
    'Date of Birth',
    'Gender',
    'School',
    'Department',
    'Course / Programme (Major)',
    'Minor Area',
    'Year of Study',
    'GPA',
    'Status',
    'Enrollment Date',
    'Guardian Name',
    'Guardian Phone',
    'Address',
  ];

  const rows = items.map((s) =>
    [
      s.studentNumber,
      s.firstName,
      s.lastName,
      s.email,
      s.phone,
      s.dateOfBirth,
      s.gender,
      s.school || findSchoolByDepartment(s.department),
      s.department,
      s.program,
      s.minor || '',
      s.yearOfStudy,
      s.gpa.toFixed(2),
      s.status,
      s.enrollmentDate,
      s.guardianName,
      s.guardianPhone,
      s.address,
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  if (ctx) {
    const store = ensureStoreFile();
    pushAuditLog(store, {
      category: 'student',
      action: 'STUDENT_REPORT_EXPORTED',
      actor: ctx.actor,
      target: `${items.length} records`,
      summary: `Exported ${items.length} student records to CSV`,
      details: `Filters: dept=${query.department || 'All'}, status=${query.status || 'All'}, search="${query.search || ''}"`,
      ipAddress: ctx.ipAddress || '127.0.0.1',
      outcome: 'success',
    });
    writeStore(store);
  }

  return [headers.join(','), ...rows].join('\r\n');
}

// ---------------------------------------------------------------------------
// Module 7: Audit Trail, Incident Activity Tracking & Notification Management
// ---------------------------------------------------------------------------

function validateIncidentPayload(raw: unknown): IncidentFormData {
  if (!raw || typeof raw !== 'object') {
    throw new StoreError(400, 'Invalid incident payload.');
  }
  const input = raw as Record<string, unknown>;

  const title = typeof input.title === 'string' ? input.title.trim() : '';
  if (title.length < 3 || title.length > 140) {
    throw new StoreError(
      400,
      'Incident title must be between 3 and 140 characters.'
    );
  }

  const description =
    typeof input.description === 'string' ? input.description.trim() : '';
  if (description.length < 3 || description.length > 1000) {
    throw new StoreError(
      400,
      'Incident description must be between 3 and 1000 characters.'
    );
  }

  const category =
    typeof input.category === 'string' ? input.category.trim() : '';
  if (category.length < 2 || category.length > 80) {
    throw new StoreError(
      400,
      'Incident category must be between 2 and 80 characters.'
    );
  }

  const severity = (
    typeof input.severity === 'string' ? input.severity.trim() : ''
  ) as IncidentSeverity;
  if (!VALID_INCIDENT_SEVERITIES.includes(severity)) {
    throw new StoreError(400, 'Invalid incident severity.');
  }

  const status = (
    typeof input.status === 'string' ? input.status.trim() : ''
  ) as IncidentStatus;
  if (!VALID_INCIDENT_STATUSES.includes(status)) {
    throw new StoreError(400, 'Invalid incident status.');
  }

  const assignedAnalyst =
    typeof input.assignedAnalyst === 'string'
      ? input.assignedAnalyst.trim()
      : '';
  if (assignedAnalyst.length > 80) {
    throw new StoreError(
      400,
      'Assigned analyst name cannot exceed 80 characters.'
    );
  }

  const assignedAnalystEmail =
    typeof input.assignedAnalystEmail === 'string'
      ? input.assignedAnalystEmail.trim().toLowerCase()
      : '';
  if (
    assignedAnalystEmail.length > 0 &&
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(assignedAnalystEmail)
  ) {
    throw new StoreError(400, 'Please enter a valid analyst email address.');
  }

  const dueDate = typeof input.dueDate === 'string' ? input.dueDate.trim() : '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
    throw new StoreError(400, 'Due date must be in YYYY-MM-DD format.');
  }

  return {
    title,
    description,
    category,
    severity,
    status,
    assignedAnalyst,
    assignedAnalystEmail,
    dueDate,
  };
}

function getNextIncidentCode(incidents: SecurityIncident[]): string {
  const year = new Date().getFullYear();
  let maxSeq = 0;
  for (const inc of incidents) {
    const match = inc.incidentCode.match(/(\d+)$/);
    if (match) {
      const n = Number(match[1]);
      if (n > maxSeq) maxSeq = n;
    }
  }
  return `INC-${year}-${String(maxSeq + 1).padStart(3, '0')}`;
}

export function listIncidents(query?: {
  search?: string;
  severity?: string;
  status?: string;
  overdueOnly?: boolean;
}): {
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
} {
  const store = ensureStoreFile();
  const today = getTodayIsoDate();

  const counts = {
    open: 0,
    investigating: 0,
    contained: 0,
    resolved: 0,
    closed: 0,
    criticalOrHigh: 0,
    overdue: 0,
  };

  for (const inc of store.incidents) {
    if (inc.status === 'Open') counts.open += 1;
    if (inc.status === 'Investigating') counts.investigating += 1;
    if (inc.status === 'Contained') counts.contained += 1;
    if (inc.status === 'Resolved') counts.resolved += 1;
    if (inc.status === 'Closed') counts.closed += 1;
    if (inc.severity === 'Critical' || inc.severity === 'High') {
      counts.criticalOrHigh += 1;
    }
    if (!isFinalIncidentStatus(inc.status) && inc.dueDate < today) {
      counts.overdue += 1;
    }
  }

  const search = (query?.search ?? '').trim().toLowerCase();
  const severity = (query?.severity ?? '').trim();
  const status = (query?.status ?? '').trim();
  const overdueOnly = Boolean(query?.overdueOnly);

  const severityOrder: Record<IncidentSeverity, number> = {
    Critical: 0,
    High: 1,
    Medium: 2,
    Low: 3,
  };

  const items = store.incidents
    .filter((inc) => {
      if (severity && severity !== 'All' && inc.severity !== severity) {
        return false;
      }
      if (status && status !== 'All' && inc.status !== status) {
        return false;
      }
      if (
        overdueOnly &&
        (isFinalIncidentStatus(inc.status) || inc.dueDate >= today)
      ) {
        return false;
      }
      if (search) {
        const haystack = [
          inc.incidentCode,
          inc.title,
          inc.description,
          inc.category,
          inc.assignedAnalyst,
          inc.assignedAnalystEmail,
          inc.reportedBy,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(search)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      const aDone = isFinalIncidentStatus(a.status) ? 1 : 0;
      const bDone = isFinalIncidentStatus(b.status) ? 1 : 0;
      if (aDone !== bDone) return aDone - bDone;
      const sevDiff = severityOrder[a.severity] - severityOrder[b.severity];
      if (sevDiff !== 0) return sevDiff;
      return b.updatedAt.localeCompare(a.updatedAt);
    });

  return {
    items,
    total: items.length,
    counts,
  };
}

export function createIncident(
  raw: unknown,
  ctx: ActorContext
): SecurityIncident {
  const data = validateIncidentPayload(raw);
  const store = ensureStoreFile();
  const now = new Date().toISOString();
  const incidentCode = getNextIncidentCode(store.incidents);

  const created: SecurityIncident = {
    id: `inc-${crypto.randomUUID().slice(0, 8)}`,
    incidentCode,
    ...data,
    reportedBy: ctx.actor,
    createdAt: now,
    updatedAt: now,
    acknowledgedAt: data.status !== 'Open' ? now : undefined,
    resolvedAt: isFinalIncidentStatus(data.status) ? now : undefined,
  };

  store.incidents.unshift(created);

  pushAuditLog(store, {
    category: 'incident',
    action: 'INCIDENT_CREATED',
    actor: ctx.actor,
    target: created.incidentCode,
    summary: `Logged ${created.severity} incident: ${created.title}`,
    details: `Category: ${created.category} · Status: ${created.status} · Due: ${created.dueDate}`,
    ipAddress: ctx.ipAddress || '127.0.0.1',
    outcome:
      created.severity === 'Critical' || created.severity === 'High'
        ? 'warning'
        : 'success',
  });

  if (created.assignedAnalyst) {
    pushAuditLog(store, {
      category: 'incident',
      action: 'INCIDENT_ASSIGNED',
      actor: ctx.actor,
      target: created.incidentCode,
      summary: `Assigned incident to ${created.assignedAnalyst}`,
      details: created.assignedAnalystEmail
        ? `Notification dispatched to ${created.assignedAnalyst} (${created.assignedAnalystEmail}).`
        : `Notification dispatched to ${created.assignedAnalyst}.`,
      ipAddress: ctx.ipAddress || '127.0.0.1',
      outcome: 'success',
    });

    pushNotification(store, {
      type: 'assignment',
      title: `Incident Assigned: ${created.incidentCode}`,
      message: `${created.assignedAnalyst}, you have been assigned "${created.title}" (${created.severity} · Due ${created.dueDate}).`,
      recipient: created.assignedAnalyst,
      incidentId: created.id,
      incidentCode: created.incidentCode,
      priority:
        created.severity === 'Critical'
          ? 'critical'
          : created.severity === 'High'
            ? 'high'
            : 'normal',
    });
  }

  if (created.severity === 'High' || created.severity === 'Critical') {
    pushNotification(store, {
      type: 'high_priority',
      title: `${created.severity} Severity Alert: ${created.incidentCode}`,
      message: `High-priority cybersecurity incident detected — "${created.title}" in ${created.category}.`,
      recipient: created.assignedAnalyst
        ? `${created.assignedAnalyst} & Security Team`
        : 'Security Operations & Registrar',
      incidentId: created.id,
      incidentCode: created.incidentCode,
      priority: created.severity === 'Critical' ? 'critical' : 'high',
    });
  }

  syncOverdueRemindersOnStore(store, ctx.actor, ctx.ipAddress);
  writeStore(store);
  return created;
}

export function updateIncident(
  id: string,
  raw: unknown,
  ctx: ActorContext
): SecurityIncident {
  const data = validateIncidentPayload(raw);
  const store = ensureStoreFile();
  const index = store.incidents.findIndex((inc) => inc.id === id);
  if (index === -1) {
    throw new StoreError(404, 'Security incident record not found.');
  }

  const existing = store.incidents[index];
  const now = new Date().toISOString();
  const nextAcknowledgedAt =
    existing.acknowledgedAt ?? (data.status !== 'Open' ? now : undefined);
  const nextResolvedAt = isFinalIncidentStatus(data.status)
    ? existing.resolvedAt ?? now
    : undefined;

  const updated: SecurityIncident = {
    ...existing,
    ...data,
    updatedAt: now,
    acknowledgedAt: nextAcknowledgedAt,
    resolvedAt: nextResolvedAt,
  };

  store.incidents[index] = updated;

  const changedSummary: string[] = [];
  if (existing.title !== updated.title) {
    changedSummary.push(`title changed`);
  }
  if (existing.category !== updated.category) {
    changedSummary.push(`category (${existing.category} -> ${updated.category})`);
  }
  if (existing.severity !== updated.severity) {
    changedSummary.push(`severity (${existing.severity} -> ${updated.severity})`);
  }
  if (existing.dueDate !== updated.dueDate) {
    changedSummary.push(`due date (${existing.dueDate} -> ${updated.dueDate})`);
  }
  if (existing.description !== updated.description) {
    changedSummary.push(`investigation notes updated`);
  }

  if (existing.status !== updated.status) {
    pushAuditLog(store, {
      category: 'incident',
      action: 'INCIDENT_STATUS_CHANGED',
      actor: ctx.actor,
      target: updated.incidentCode,
      summary: `Status changed from ${existing.status} to ${updated.status}`,
      details: `Incident: "${updated.title}" · Severity: ${updated.severity}.`,
      ipAddress: ctx.ipAddress || '127.0.0.1',
      outcome: 'success',
    });

    pushNotification(store, {
      type: 'status_change',
      title: `Status Changed (${updated.incidentCode}): ${updated.status}`,
      message: `"${updated.title}" transitioned from ${existing.status} to ${updated.status} by ${ctx.actor}.`,
      recipient: updated.assignedAnalyst || 'Security Operations & Registrar',
      incidentId: updated.id,
      incidentCode: updated.incidentCode,
      priority:
        updated.severity === 'Critical'
          ? 'critical'
          : updated.severity === 'High'
            ? 'high'
            : 'normal',
    });
  }

  if (existing.assignedAnalyst !== updated.assignedAnalyst) {
    pushAuditLog(store, {
      category: 'incident',
      action: 'INCIDENT_ASSIGNED',
      actor: ctx.actor,
      target: updated.incidentCode,
      summary: updated.assignedAnalyst
        ? `Reassigned incident from ${existing.assignedAnalyst || 'Unassigned'} to ${updated.assignedAnalyst}`
        : `Unassigned incident from ${existing.assignedAnalyst}`,
      details: `Incident: "${updated.title}" · Due ${updated.dueDate}.`,
      ipAddress: ctx.ipAddress || '127.0.0.1',
      outcome: 'success',
    });

    if (updated.assignedAnalyst) {
      pushNotification(store, {
        type: 'assignment',
        title: `Incident Assigned: ${updated.incidentCode}`,
        message: `${updated.assignedAnalyst}, you have been assigned "${updated.title}" (${updated.severity} · Status: ${updated.status}).`,
        recipient: updated.assignedAnalyst,
        incidentId: updated.id,
        incidentCode: updated.incidentCode,
        priority:
          updated.severity === 'Critical'
            ? 'critical'
            : updated.severity === 'High'
              ? 'high'
              : 'normal',
      });
    }
  }

  const escalatedToHigh =
    (updated.severity === 'High' || updated.severity === 'Critical') &&
    existing.severity !== updated.severity &&
    !(existing.severity === 'Critical' && updated.severity === 'High');

  if (escalatedToHigh) {
    pushNotification(store, {
      type: 'high_priority',
      title: `Escalated to ${updated.severity}: ${updated.incidentCode}`,
      message: `"${updated.title}" severity escalated from ${existing.severity} to ${updated.severity}.`,
      recipient: updated.assignedAnalyst
        ? `${updated.assignedAnalyst} & Security Team`
        : 'Security Operations & Registrar',
      incidentId: updated.id,
      incidentCode: updated.incidentCode,
      priority: updated.severity === 'Critical' ? 'critical' : 'high',
    });
  }

  if (
    changedSummary.length > 0 ||
    (existing.status === updated.status &&
      existing.assignedAnalyst === updated.assignedAnalyst)
  ) {
    pushAuditLog(store, {
      category: 'incident',
      action: 'INCIDENT_UPDATED',
      actor: ctx.actor,
      target: updated.incidentCode,
      summary: `Updated incident details for ${updated.incidentCode}`,
      details:
        changedSummary.length > 0
          ? `Changes: ${changedSummary.join(', ')}.`
          : 'Saved incident investigation record.',
      ipAddress: ctx.ipAddress || '127.0.0.1',
      outcome:
        updated.severity === 'Critical' || updated.severity === 'High'
          ? 'warning'
          : 'success',
    });
  }

  syncOverdueRemindersOnStore(store, ctx.actor, ctx.ipAddress);
  writeStore(store);
  return updated;
}

export function deleteIncident(
  id: string,
  ctx: ActorContext
): { deletedId: string } {
  const store = ensureStoreFile();
  const index = store.incidents.findIndex((inc) => inc.id === id);
  if (index === -1) {
    throw new StoreError(404, 'Security incident record not found.');
  }
  const target = store.incidents[index];
  store.incidents.splice(index, 1);

  pushAuditLog(store, {
    category: 'incident',
    action: 'INCIDENT_DELETED',
    actor: ctx.actor,
    target: target.incidentCode,
    summary: `Deleted incident record: ${target.title}`,
    details: `Removed ${target.severity} / ${target.status} incident (${target.category}).`,
    ipAddress: ctx.ipAddress || '127.0.0.1',
    outcome: 'warning',
  });

  writeStore(store);
  return { deletedId: id };
}

export function listNotifications(query?: {
  type?: string;
  unreadOnly?: boolean;
}): NotificationListResponse {
  const store = ensureStoreFile();
  const typeFilter = (query?.type ?? '').trim();
  const unreadOnly = Boolean(query?.unreadOnly);

  const countsByType = {
    all: store.notifications.length,
    assignment: 0,
    high_priority: 0,
    overdue_reminder: 0,
    status_change: 0,
  };

  let unreadCount = 0;
  for (const n of store.notifications) {
    if (!n.read) unreadCount += 1;
    if (n.type === 'assignment') countsByType.assignment += 1;
    if (n.type === 'high_priority') countsByType.high_priority += 1;
    if (n.type === 'overdue_reminder') countsByType.overdue_reminder += 1;
    if (n.type === 'status_change') countsByType.status_change += 1;
  }

  const items = store.notifications.filter((n) => {
    if (unreadOnly && n.read) return false;
    if (typeFilter && typeFilter !== 'all' && n.type !== typeFilter) {
      return false;
    }
    return true;
  });

  return {
    items,
    unreadCount,
    countsByType,
  };
}

export function markNotificationRead(id: string): SystemNotification {
  const store = ensureStoreFile();
  const target = store.notifications.find((n) => n.id === id);
  if (!target) {
    throw new StoreError(404, 'Notification not found.');
  }
  target.read = true;
  writeStore(store);
  return target;
}

export function markAllNotificationsRead(): { updatedCount: number } {
  const store = ensureStoreFile();
  let updatedCount = 0;
  for (const n of store.notifications) {
    if (!n.read) {
      n.read = true;
      updatedCount += 1;
    }
  }
  if (updatedCount > 0) {
    writeStore(store);
  }
  return { updatedCount };
}

export function syncOverdueInvestigations(ctx?: ActorContext): {
  addedCount: number;
  notifications: NotificationListResponse;
} {
  const store = ensureStoreFile();
  const addedCount = syncOverdueRemindersOnStore(
    store,
    ctx?.actor || 'Overdue Monitor',
    ctx?.ipAddress || '127.0.0.1'
  );
  if (addedCount > 0) {
    writeStore(store);
  }
  return {
    addedCount,
    notifications: listNotifications(),
  };
}

export function listAuditLogs(query?: {
  search?: string;
  category?: string;
  outcome?: string;
  target?: string;
  page?: number;
  pageSize?: number;
}): AuditLogListResponse {
  const store = ensureStoreFile();

  const categoryCounts = {
    all: store.auditLogs.length,
    auth: 0,
    incident: 0,
    student: 0,
    account: 0,
  };

  for (const log of store.auditLogs) {
    if (log.category === 'auth') categoryCounts.auth += 1;
    if (log.category === 'incident') categoryCounts.incident += 1;
    if (log.category === 'student') categoryCounts.student += 1;
    if (log.category === 'account') categoryCounts.account += 1;
  }

  const search = (query?.search ?? '').trim().toLowerCase();
  const category = (query?.category ?? '').trim();
  const outcome = (query?.outcome ?? '').trim();
  const target = (query?.target ?? '').trim().toLowerCase();

  const filtered = store.auditLogs.filter((entry) => {
    if (category && category !== 'all' && entry.category !== category) {
      return false;
    }
    if (outcome && outcome !== 'all' && entry.outcome !== outcome) {
      return false;
    }
    if (target && entry.target.toLowerCase() !== target) {
      return false;
    }
    if (search) {
      const haystack = [
        entry.actor,
        entry.action,
        entry.target,
        entry.summary,
        entry.details,
        entry.ipAddress,
        entry.category,
        entry.outcome,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(search)) return false;
    }
    return true;
  });

  const pageSize = Math.min(Math.max(Number(query?.pageSize) || 15, 1), 100);
  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(Math.max(Number(query?.page) || 1, 1), totalPages);
  const start = (page - 1) * pageSize;

  return {
    items: filtered.slice(start, start + pageSize),
    total,
    page,
    pageSize,
    totalPages,
    categoryCounts,
  };
}

export function exportAuditLogsCsv(
  query: {
    search?: string;
    category?: string;
    outcome?: string;
  },
  ctx?: ActorContext
): string {
  const { items } = listAuditLogs({
    ...query,
    page: 1,
    pageSize: 5000,
  });

  const headers = [
    'Timestamp (UTC)',
    'Category',
    'Action',
    'Actor',
    'Target',
    'Outcome',
    'Summary',
    'Details',
    'IP Address',
  ];

  const rows = items.map((entry) =>
    [
      entry.timestamp,
      entry.category,
      entry.action,
      entry.actor,
      entry.target,
      entry.outcome,
      entry.summary,
      entry.details,
      entry.ipAddress,
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  if (ctx) {
    const store = ensureStoreFile();
    pushAuditLog(store, {
      category: 'account',
      action: 'AUDIT_LOG_EXPORTED',
      actor: ctx.actor,
      target: `${items.length} entries`,
      summary: `Exported ${items.length} audit log records to CSV`,
      details: `Filters: category=${query.category || 'all'}, outcome=${query.outcome || 'all'}, search="${query.search || ''}"`,
      ipAddress: ctx.ipAddress || '127.0.0.1',
      outcome: 'success',
    });
    writeStore(store);
  }

  return [headers.join(','), ...rows].join('\r\n');
}

// ---------------------------------------------------------------------------
// Module 6: Cybersecurity Dashboard, Analyst Performance & Incident Reporting
// ---------------------------------------------------------------------------

function diffHours(startIso?: string, endIso?: string): number | null {
  if (!startIso || !endIso) return null;
  const start = new Date(startIso).getTime();
  const end = new Date(endIso).getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) {
    return null;
  }
  return Math.round(((end - start) / (1000 * 60 * 60)) * 10) / 10;
}

function meanNullableHours(values: Array<number | null>): number | null {
  const valid = values.filter((v): v is number => v !== null);
  if (valid.length === 0) return null;
  const sum = valid.reduce((acc, n) => acc + n, 0);
  return Math.round((sum / valid.length) * 10) / 10;
}

function filterIncidentsForDashboard(
  incidents: SecurityIncident[],
  query?: {
    search?: string;
    severity?: string;
    category?: string;
    status?: string;
    dateFrom?: string;
    dateTo?: string;
  }
): SecurityIncident[] {
  const search = (query?.search ?? '').trim().toLowerCase();
  const severity = (query?.severity ?? '').trim();
  const category = (query?.category ?? '').trim();
  const status = (query?.status ?? '').trim();
  const dateFrom = (query?.dateFrom ?? '').trim();
  const dateTo = (query?.dateTo ?? '').trim();

  return incidents.filter((inc) => {
    if (severity && severity !== 'All' && inc.severity !== severity) {
      return false;
    }
    if (category && category !== 'All' && inc.category !== category) {
      return false;
    }
    if (status && status !== 'All' && inc.status !== status) {
      return false;
    }
    const createdDay = inc.createdAt.slice(0, 10);
    if (dateFrom && createdDay < dateFrom) {
      return false;
    }
    if (dateTo && createdDay > dateTo) {
      return false;
    }
    if (search) {
      const haystack = [
        inc.incidentCode,
        inc.title,
        inc.description,
        inc.category,
        inc.assignedAnalyst,
        inc.assignedAnalystEmail,
        inc.reportedBy,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(search)) return false;
    }
    return true;
  });
}

export function getSecurityDashboard(query?: {
  search?: string;
  severity?: string;
  category?: string;
  status?: string;
  dateFrom?: string;
  dateTo?: string;
}): SecurityDashboardResponse {
  const store = ensureStoreFile();
  const today = getTodayIsoDate();

  const categories = Array.from(
    new Set([
      'Authentication Security',
      'Data Exfiltration',
      'Phishing & Social Engineering',
      'Access Control & Privilege',
      'Malware & Endpoint',
      'Infrastructure & Availability',
      ...store.incidents.map((i) => i.category),
    ])
  ).sort((a, b) => a.localeCompare(b));

  const filtered = filterIncidentsForDashboard(store.incidents, query);

  const incidentMetrics: IncidentResponseMetrics[] = filtered.map((inc) => {
    const ackHours = diffHours(inc.createdAt, inc.acknowledgedAt);
    const resolutionHours = diffHours(inc.createdAt, inc.resolvedAt);
    const overdue = !isFinalIncidentStatus(inc.status) && inc.dueDate < today;
    return {
      incidentId: inc.id,
      incidentCode: inc.incidentCode,
      title: inc.title,
      category: inc.category,
      severity: inc.severity,
      status: inc.status,
      assignedAnalyst: inc.assignedAnalyst || 'Unassigned',
      createdAt: inc.createdAt,
      acknowledgedAt: inc.acknowledgedAt,
      resolvedAt: inc.resolvedAt,
      dueDate: inc.dueDate,
      ackHours,
      resolutionHours,
      isOverdue: overdue,
    };
  });

  const severityBreakdown: IncidentSeverityMetric[] =
    VALID_INCIDENT_SEVERITIES.map((severity) => ({
      severity,
      count: filtered.filter((inc) => inc.severity === severity).length,
    }));

  const statusBreakdown: IncidentStatusMetric[] = VALID_INCIDENT_STATUSES.map(
    (status) => ({
      status,
      count: filtered.filter((inc) => inc.status === status).length,
    })
  );

  const catMap = new Map<
    string,
    { count: number; criticalOrHighCount: number; openCount: number }
  >();
  for (const inc of filtered) {
    const prev = catMap.get(inc.category) ?? {
      count: 0,
      criticalOrHighCount: 0,
      openCount: 0,
    };
    prev.count += 1;
    if (inc.severity === 'Critical' || inc.severity === 'High') {
      prev.criticalOrHighCount += 1;
    }
    if (!isFinalIncidentStatus(inc.status)) {
      prev.openCount += 1;
    }
    catMap.set(inc.category, prev);
  }
  const categoryBreakdown: IncidentCategoryMetric[] = Array.from(
    catMap.entries()
  )
    .map(([category, vals]) => ({
      category,
      ...vals,
    }))
    .sort((a, b) => b.count - a.count);

  const analystMap = new Map<
    string,
    {
      email: string;
      totalAssigned: number;
      openCount: number;
      investigatingCount: number;
      resolvedOrClosedCount: number;
      ackHoursList: Array<number | null>;
      resolutionHoursList: Array<number | null>;
    }
  >();

  for (const inc of filtered) {
    const analystName = inc.assignedAnalyst || 'Unassigned';
    const cur = analystMap.get(analystName) ?? {
      email: inc.assignedAnalystEmail || '',
      totalAssigned: 0,
      openCount: 0,
      investigatingCount: 0,
      resolvedOrClosedCount: 0,
      ackHoursList: [],
      resolutionHoursList: [],
    };
    if (!cur.email && inc.assignedAnalystEmail) {
      cur.email = inc.assignedAnalystEmail;
    }
    cur.totalAssigned += 1;
    if (inc.status === 'Open') cur.openCount += 1;
    if (inc.status === 'Investigating' || inc.status === 'Contained') {
      cur.investigatingCount += 1;
    }
    if (isFinalIncidentStatus(inc.status)) {
      cur.resolvedOrClosedCount += 1;
    }
    cur.ackHoursList.push(diffHours(inc.createdAt, inc.acknowledgedAt));
    cur.resolutionHoursList.push(diffHours(inc.createdAt, inc.resolvedAt));
    analystMap.set(analystName, cur);
  }

  const analystPerformance: AnalystPerformanceMetric[] = Array.from(
    analystMap.entries()
  )
    .map(([analyst, vals]) => ({
      analyst,
      analystEmail: vals.email,
      totalAssigned: vals.totalAssigned,
      openCount: vals.openCount,
      investigatingCount: vals.investigatingCount,
      resolvedOrClosedCount: vals.resolvedOrClosedCount,
      resolutionRate:
        vals.totalAssigned > 0
          ? Math.round(
              (vals.resolvedOrClosedCount / vals.totalAssigned) * 100
            )
          : 0,
      avgAckHours: meanNullableHours(vals.ackHoursList),
      avgResolutionHours: meanNullableHours(vals.resolutionHoursList),
    }))
    .sort((a, b) => b.totalAssigned - a.totalAssigned);

  const dateFrom = (query?.dateFrom ?? '').trim();
  const dateTo = (query?.dateTo ?? '').trim();
  const inDateRange = (iso: string) => {
    const day = iso.slice(0, 10);
    if (dateFrom && day < dateFrom) return false;
    if (dateTo && day > dateTo) return false;
    return true;
  };

  const suspiciousAuditEvents: SuspiciousActivityAlert[] = store.auditLogs
    .filter(
      (log) =>
        inDateRange(log.timestamp) &&
        (log.outcome === 'failure' || log.outcome === 'warning')
    )
    .map((log) => ({
      id: `audit-${log.id}`,
      source: 'audit' as const,
      title: log.summary,
      summary: log.details || `${log.action} on ${log.target}`,
      severityLabel: log.outcome === 'failure' ? 'Suspicious Auth' : 'Security Alert',
      actorOrRecipient: `${log.actor} (${log.ipAddress})`,
      incidentCode: log.target.startsWith('INC-') ? log.target : undefined,
      timestamp: log.timestamp,
    }));

  const alertNotifications: SuspiciousActivityAlert[] = store.notifications
    .filter((n) => inDateRange(n.createdAt))
    .map((n) => ({
      id: `notif-${n.id}`,
      source: 'notification' as const,
      title: n.title,
      summary: n.message,
      severityLabel:
        n.priority === 'critical'
          ? 'Critical Alert'
          : n.priority === 'high'
            ? 'High Alert'
            : 'Status Alert',
      actorOrRecipient: n.recipient,
      incidentCode: n.incidentCode,
      timestamp: n.createdAt,
      read: n.read,
    }));

  const recentAlerts = [...alertNotifications, ...suspiciousAuditEvents]
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
    .slice(0, 12);

  const suspiciousCount =
    suspiciousAuditEvents.length +
    filtered.filter((i) => i.severity === 'Critical' || i.severity === 'High')
      .length;

  return {
    summary: {
      totalIncidents: filtered.length,
      suspiciousActivitiesCount: suspiciousCount,
      criticalAndHighCount: filtered.filter(
        (i) => i.severity === 'Critical' || i.severity === 'High'
      ).length,
      openCount: filtered.filter((i) => i.status === 'Open').length,
      investigatingCount: filtered.filter(
        (i) => i.status === 'Investigating' || i.status === 'Contained'
      ).length,
      containedCount: filtered.filter((i) => i.status === 'Contained').length,
      resolvedCount: filtered.filter((i) => i.status === 'Resolved').length,
      closedCount: filtered.filter((i) => i.status === 'Closed').length,
      overdueCount: incidentMetrics.filter((i) => i.isOverdue).length,
      avgAckHours: meanNullableHours(incidentMetrics.map((i) => i.ackHours)),
      avgResolutionHours: meanNullableHours(
        incidentMetrics.map((i) => i.resolutionHours)
      ),
    },
    severityBreakdown,
    categoryBreakdown,
    statusBreakdown,
    analystPerformance,
    recentAlerts,
    incidents: incidentMetrics,
    categories,
    generatedAt: new Date().toISOString(),
  };
}

export function exportIncidentReportCsv(
  query: {
    search?: string;
    severity?: string;
    category?: string;
    status?: string;
    dateFrom?: string;
    dateTo?: string;
  },
  ctx?: ActorContext
): string {
  const store = ensureStoreFile();
  const today = getTodayIsoDate();
  const filtered = filterIncidentsForDashboard(store.incidents, query);

  const headers = [
    'Incident Code',
    'Title',
    'Category',
    'Severity',
    'Status',
    'Assigned Analyst',
    'Analyst Email',
    'Reported At (UTC)',
    'Acknowledged At (UTC)',
    'Resolved At (UTC)',
    'Ack Time (Hours)',
    'Resolution Time (Hours)',
    'Due Date',
    'Overdue',
    'Reported By',
    'Description',
  ];

  const rows = filtered.map((inc) => {
    const ackHours = diffHours(inc.createdAt, inc.acknowledgedAt);
    const resHours = diffHours(inc.createdAt, inc.resolvedAt);
    const overdue =
      !isFinalIncidentStatus(inc.status) && inc.dueDate < today ? 'Yes' : 'No';

    return [
      inc.incidentCode,
      inc.title,
      inc.category,
      inc.severity,
      inc.status,
      inc.assignedAnalyst || 'Unassigned',
      inc.assignedAnalystEmail || '',
      inc.createdAt,
      inc.acknowledgedAt || '',
      inc.resolvedAt || '',
      ackHours !== null ? ackHours.toFixed(1) : '',
      resHours !== null ? resHours.toFixed(1) : '',
      inc.dueDate,
      overdue,
      inc.reportedBy,
      inc.description,
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  if (ctx) {
    pushAuditLog(store, {
      category: 'incident',
      action: 'INCIDENT_REPORT_EXPORTED',
      actor: ctx.actor,
      target: `${filtered.length} incidents`,
      summary: `Exported cybersecurity incident report (${filtered.length} records)`,
      details: `Filters: severity=${query.severity || 'All'}, category=${query.category || 'All'}, status=${query.status || 'All'}, dateFrom=${query.dateFrom || '-'}, dateTo=${query.dateTo || '-'}`,
      ipAddress: ctx.ipAddress || '127.0.0.1',
      outcome: 'success',
    });
    writeStore(store);
  }

  return [headers.join(','), ...rows].join('\r\n');
}

// ---------------------------------------------------------------------------
// Module 4: AI-Assisted Threat Analysis & Human-in-the-Loop Review
// ---------------------------------------------------------------------------

const VALID_AI_DECISIONS: ReadonlyArray<AiReviewDecision> = [
  'accepted',
  'corrected',
  'dismissed',
  'escalated',
];

export function validateThreatAnalysisRequest(
  raw: unknown
): ThreatAnalysisRequest {
  if (!raw || typeof raw !== 'object') {
    throw new StoreError(400, 'Invalid threat analysis request payload.');
  }
  const input = raw as Record<string, unknown>;

  const eventTitle =
    typeof input.eventTitle === 'string' ? input.eventTitle.trim() : '';
  if (eventTitle.length < 3 || eventTitle.length > 140) {
    throw new StoreError(
      400,
      'Event title must be between 3 and 140 characters.'
    );
  }

  const eventSource =
    typeof input.eventSource === 'string' ? input.eventSource.trim() : '';
  if (eventSource.length < 2 || eventSource.length > 80) {
    throw new StoreError(
      400,
      'Event source must be between 2 and 80 characters.'
    );
  }

  const rawEvidence =
    typeof input.rawEvidence === 'string' ? input.rawEvidence.trim() : '';
  if (rawEvidence.length < 10 || rawEvidence.length > 4000) {
    throw new StoreError(
      400,
      'Event evidence / telemetry must be between 10 and 4000 characters.'
    );
  }

  const sourceIncidentId =
    typeof input.sourceIncidentId === 'string' &&
    input.sourceIncidentId.trim().length > 0
      ? input.sourceIncidentId.trim().slice(0, 60)
      : undefined;

  const sourceIncidentCode =
    typeof input.sourceIncidentCode === 'string' &&
    input.sourceIncidentCode.trim().length > 0
      ? input.sourceIncidentCode.trim().slice(0, 40)
      : undefined;

  return {
    eventTitle,
    eventSource,
    rawEvidence,
    sourceIncidentId,
    sourceIncidentCode,
  };
}

function getNextAnalysisCode(analyses: ThreatAnalysisRecord[]): string {
  const year = new Date().getFullYear();
  let maxSeq = 0;
  for (const item of analyses) {
    const match = item.analysisCode.match(/(\d+)$/);
    if (match) {
      const n = Number(match[1]);
      if (n > maxSeq) maxSeq = n;
    }
  }
  return `AIA-${year}-${String(maxSeq + 1).padStart(3, '0')}`;
}

export function saveThreatAnalysisResult(
  input: ThreatAnalysisRequest,
  assessment: GeneratedThreatAssessment,
  ctx: ActorContext
): ThreatAnalysisRecord {
  const store = ensureStoreFile();
  const now = new Date().toISOString();
  const analysisCode = getNextAnalysisCode(store.aiAnalyses);

  const record: ThreatAnalysisRecord = {
    id: `aia-${crypto.randomUUID().slice(0, 8)}`,
    analysisCode,
    eventTitle: input.eventTitle,
    eventSource: input.eventSource,
    rawEvidence: input.rawEvidence,
    sourceIncidentId: input.sourceIncidentId,
    sourceIncidentCode: input.sourceIncidentCode,
    suggestedCategory: assessment.suggestedCategory,
    recommendedSeverity: assessment.recommendedSeverity,
    threatExplanation: assessment.threatExplanation,
    evidenceSummary: assessment.evidenceSummary,
    keyIndicators: assessment.keyIndicators,
    investigationSteps: assessment.investigationSteps,
    confidenceScore: assessment.confidenceScore,
    confidenceLevel: assessment.confidenceLevel,
    uncertaintyNotes: assessment.uncertaintyNotes,
    modelUsed: assessment.modelUsed,
    analyzedBy: ctx.actor,
    createdAt: now,
    reviewStatus: 'pending_review',
  };

  store.aiAnalyses.unshift(record);
  if (store.aiAnalyses.length > MAX_AI_ANALYSES) {
    store.aiAnalyses.length = MAX_AI_ANALYSES;
  }

  // Strictly log advisory AI run — never execute autonomous security actions
  pushAuditLog(store, {
    category: 'incident',
    action: 'AI_THREAT_ANALYZED',
    actor: ctx.actor,
    target: record.analysisCode,
    summary: `AI advisory analysis generated for "${record.eventTitle}"`,
    details: `Suggested ${record.recommendedSeverity} / ${record.suggestedCategory} (Confidence: ${record.confidenceScore}% ${record.confidenceLevel}). Pending human review.`,
    ipAddress: ctx.ipAddress || '127.0.0.1',
    outcome:
      record.recommendedSeverity === 'Critical' ||
      record.recommendedSeverity === 'High'
        ? 'warning'
        : 'success',
  });

  writeStore(store);
  return record;
}

export function listThreatAnalyses(query?: {
  search?: string;
  reviewStatus?: string;
  severity?: string;
}): ThreatAnalysisListResponse {
  const store = ensureStoreFile();

  const counts = {
    all: store.aiAnalyses.length,
    pending_review: 0,
    accepted: 0,
    corrected: 0,
    dismissed: 0,
    escalated: 0,
  };

  for (const item of store.aiAnalyses) {
    if (item.reviewStatus === 'pending_review') counts.pending_review += 1;
    if (item.reviewStatus === 'accepted') counts.accepted += 1;
    if (item.reviewStatus === 'corrected') counts.corrected += 1;
    if (item.reviewStatus === 'dismissed') counts.dismissed += 1;
    if (item.reviewStatus === 'escalated') counts.escalated += 1;
  }

  const search = (query?.search ?? '').trim().toLowerCase();
  const reviewStatus = (query?.reviewStatus ?? '').trim();
  const severity = (query?.severity ?? '').trim();

  const items = store.aiAnalyses.filter((item) => {
    if (reviewStatus && reviewStatus !== 'all' && item.reviewStatus !== reviewStatus) {
      return false;
    }
    const effectiveSeverity = item.finalSeverity ?? item.recommendedSeverity;
    if (severity && severity !== 'All' && effectiveSeverity !== severity && item.recommendedSeverity !== severity) {
      return false;
    }
    if (search) {
      const haystack = [
        item.analysisCode,
        item.eventTitle,
        item.eventSource,
        item.suggestedCategory,
        item.finalCategory ?? '',
        item.threatExplanation,
        item.evidenceSummary,
        item.rawEvidence,
        item.analyzedBy,
        item.reviewedBy ?? '',
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(search)) return false;
    }
    return true;
  });

  const incidentPresets: SuspiciousEventPreset[] = store.incidents
    .filter((inc) => !isFinalIncidentStatus(inc.status))
    .slice(0, 4)
    .map((inc) => ({
      id: `preset-inc-${inc.id}`,
      label: `${inc.incidentCode} · ${inc.title}`,
      source: `Incident (${inc.reportedBy})`,
      title: inc.title,
      evidence: `${inc.description} [Category: ${inc.category}, Current Severity: ${inc.severity}, Status: ${inc.status}, Analyst: ${inc.assignedAnalyst || 'Unassigned'}, Reported At: ${inc.createdAt}]`,
      incidentId: inc.id,
      incidentCode: inc.incidentCode,
      timestamp: inc.updatedAt,
    }));

  const auditPresets: SuspiciousEventPreset[] = store.auditLogs
    .filter((log) => log.outcome === 'failure' || log.outcome === 'warning')
    .slice(0, 4)
    .map((log) => ({
      id: `preset-aud-${log.id}`,
      label: `Audit Alert · ${log.action} (${log.actor})`,
      source: `Audit Trail (${log.ipAddress})`,
      title: log.summary,
      evidence: `Action: ${log.action} | Actor: ${log.actor} | Target: ${log.target} | IP: ${log.ipAddress} | Time: ${log.timestamp} | Details: ${log.details}`,
      timestamp: log.timestamp,
    }));

  const bruteForceExample: SuspiciousEventPreset = {
    id: 'preset-sample-bruteforce',
    label: 'Sample · Repeated Failed Logins Burst',
    source: 'Authentication Gateway Telemetry',
    title: 'Multiple Failed Login Attempts Followed by Token Probe',
    evidence:
      'Between 05:41:12 UTC and 05:44:08 UTC, 24 failed login attempts targeted accounts registrar@ueab.ac.ke and bursar@ueab.ac.ke from IP 197.232.88.14 (unknown device). One login succeeded 2 minutes later from a different ASN before triggering a rapid directory query.',
    timestamp: new Date().toISOString(),
  };

  return {
    items,
    total: items.length,
    counts,
    recentSuspiciousEvents: [
      bruteForceExample,
      ...incidentPresets,
      ...auditPresets,
    ].slice(0, 8),
  };
}

function addDaysIsoDate(days: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function reviewThreatAnalysis(
  id: string,
  raw: unknown,
  ctx: ActorContext
): {
  analysis: ThreatAnalysisRecord;
  createdIncident?: SecurityIncident;
} {
  if (!raw || typeof raw !== 'object') {
    throw new StoreError(400, 'Invalid review payload.');
  }
  const input = raw as Record<string, unknown>;
  const decision = (
    typeof input.decision === 'string' ? input.decision.trim() : ''
  ) as AiReviewDecision;

  if (!VALID_AI_DECISIONS.includes(decision)) {
    throw new StoreError(
      400,
      'Review decision must be accepted, corrected, dismissed, or escalated.'
    );
  }

  const reviewerNotes =
    typeof input.reviewerNotes === 'string' ? input.reviewerNotes.trim() : '';
  if (reviewerNotes.length > 1000) {
    throw new StoreError(400, 'Reviewer notes cannot exceed 1000 characters.');
  }
  if (
    (decision === 'corrected' || decision === 'dismissed') &&
    reviewerNotes.length < 3
  ) {
    throw new StoreError(
      400,
      'Please include a brief analyst note explaining the correction or dismissal.'
    );
  }

  const store = ensureStoreFile();
  const idx = store.aiAnalyses.findIndex((item) => item.id === id);
  if (idx === -1) {
    throw new StoreError(404, 'AI threat analysis record not found.');
  }

  const existing = store.aiAnalyses[idx];
  const now = new Date().toISOString();

  let finalCategory = existing.suggestedCategory;
  if (
    typeof input.finalCategory === 'string' &&
    input.finalCategory.trim().length > 0
  ) {
    finalCategory = input.finalCategory.trim().slice(0, 80);
  }

  let finalSeverity: IncidentSeverity = existing.recommendedSeverity;
  if (
    typeof input.finalSeverity === 'string' &&
    input.finalSeverity.trim().length > 0
  ) {
    const candidate = input.finalSeverity.trim() as IncidentSeverity;
    if (!VALID_INCIDENT_SEVERITIES.includes(candidate)) {
      throw new StoreError(400, 'Invalid severity selection.');
    }
    finalSeverity = candidate;
  }

  const assignedAnalyst =
    typeof input.assignedAnalyst === 'string'
      ? input.assignedAnalyst.trim().slice(0, 80)
      : '';
  const assignedAnalystEmail =
    typeof input.assignedAnalystEmail === 'string'
      ? input.assignedAnalystEmail.trim().toLowerCase()
      : '';
  if (
    assignedAnalystEmail.length > 0 &&
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(assignedAnalystEmail)
  ) {
    throw new StoreError(400, 'Please enter a valid analyst email address.');
  }

  const requestedDueDate =
    typeof input.dueDate === 'string' ? input.dueDate.trim() : '';
  if (requestedDueDate && !/^\d{4}-\d{2}-\d{2}$/.test(requestedDueDate)) {
    throw new StoreError(400, 'Due date must be in YYYY-MM-DD format.');
  }

  let createdIncident: SecurityIncident | undefined;
  let linkedIncidentId = existing.linkedIncidentId ?? existing.sourceIncidentId;
  let linkedIncidentCode =
    existing.linkedIncidentCode ?? existing.sourceIncidentCode;

  const shouldPromoteToIncident =
    decision === 'escalated' ||
    (Boolean(input.createIncident) &&
      (decision === 'accepted' || decision === 'corrected'));

  if (shouldPromoteToIncident) {
    const existingIncIdx = linkedIncidentId
      ? store.incidents.findIndex((i) => i.id === linkedIncidentId)
      : -1;

    if (existingIncIdx !== -1 && decision === 'escalated') {
      const targetInc = store.incidents[existingIncIdx];
      const nextAnalyst = assignedAnalyst || targetInc.assignedAnalyst;
      const nextEmail = assignedAnalystEmail || targetInc.assignedAnalystEmail;
      const nextDueDate = requestedDueDate || targetInc.dueDate;
      const escalatedSeverity: IncidentSeverity =
        finalSeverity === 'Low' || finalSeverity === 'Medium'
          ? 'High'
          : finalSeverity;

      const updatedInc: SecurityIncident = {
        ...targetInc,
        category: finalCategory,
        severity: escalatedSeverity,
        status:
          targetInc.status === 'Open' || isFinalIncidentStatus(targetInc.status)
            ? 'Investigating'
            : targetInc.status,
        assignedAnalyst: nextAnalyst,
        assignedAnalystEmail: nextEmail,
        dueDate: nextDueDate,
        acknowledgedAt: targetInc.acknowledgedAt ?? now,
        resolvedAt: undefined,
        updatedAt: now,
      };
      store.incidents[existingIncIdx] = updatedInc;
      createdIncident = updatedInc;
      linkedIncidentId = updatedInc.id;
      linkedIncidentCode = updatedInc.incidentCode;
      finalSeverity = escalatedSeverity;

      pushAuditLog(store, {
        category: 'incident',
        action: 'INCIDENT_STATUS_CHANGED',
        actor: ctx.actor,
        target: updatedInc.incidentCode,
        summary: `Human analyst escalated ${updatedInc.incidentCode} from AI review (${existing.analysisCode})`,
        details: `Updated to ${updatedInc.severity} / ${updatedInc.category}. Notes: ${reviewerNotes || 'Escalated for investigation.'}`,
        ipAddress: ctx.ipAddress || '127.0.0.1',
        outcome: 'warning',
      });

      pushNotification(store, {
        type: 'high_priority',
        title: `Escalated ${updatedInc.severity} Incident: ${updatedInc.incidentCode}`,
        message: `Analyst ${ctx.actor} escalated "${updatedInc.title}" after reviewing ${existing.analysisCode}.`,
        recipient: updatedInc.assignedAnalyst || 'Security Operations & Registrar',
        incidentId: updatedInc.id,
        incidentCode: updatedInc.incidentCode,
        priority: updatedInc.severity === 'Critical' ? 'critical' : 'high',
      });
    } else if (existingIncIdx === -1) {
      const incidentCode = getNextIncidentCode(store.incidents);
      const effectiveSeverity: IncidentSeverity =
        decision === 'escalated' &&
        (finalSeverity === 'Low' || finalSeverity === 'Medium')
          ? 'High'
          : finalSeverity;
      finalSeverity = effectiveSeverity;

      const newIncident: SecurityIncident = {
        id: `inc-${crypto.randomUUID().slice(0, 8)}`,
        incidentCode,
        title: existing.eventTitle,
        description: `${existing.evidenceSummary} [AI Analysis ${existing.analysisCode} — Human Decision: ${decision.toUpperCase()}${reviewerNotes ? ` · Notes: ${reviewerNotes}` : ''}]`,
        category: finalCategory,
        severity: effectiveSeverity,
        status: decision === 'escalated' ? 'Investigating' : 'Open',
        assignedAnalyst,
        assignedAnalystEmail,
        dueDate: requestedDueDate || addDaysIsoDate(3),
        reportedBy: `${ctx.actor} (via ${existing.analysisCode})`,
        createdAt: now,
        updatedAt: now,
        acknowledgedAt: decision === 'escalated' ? now : undefined,
      };
      store.incidents.unshift(newIncident);
      createdIncident = newIncident;
      linkedIncidentId = newIncident.id;
      linkedIncidentCode = newIncident.incidentCode;

      pushAuditLog(store, {
        category: 'incident',
        action: 'INCIDENT_CREATED',
        actor: ctx.actor,
        target: newIncident.incidentCode,
        summary: `Logged ${newIncident.severity} incident from human review of ${existing.analysisCode}`,
        details: `Category: ${newIncident.category} · Status: ${newIncident.status} · Due: ${newIncident.dueDate}`,
        ipAddress: ctx.ipAddress || '127.0.0.1',
        outcome:
          newIncident.severity === 'Critical' || newIncident.severity === 'High'
            ? 'warning'
            : 'success',
      });

      if (newIncident.assignedAnalyst) {
        pushNotification(store, {
          type: 'assignment',
          title: `Incident Assigned: ${newIncident.incidentCode}`,
          message: `${newIncident.assignedAnalyst}, you have been assigned "${newIncident.title}" (${newIncident.severity} · Due ${newIncident.dueDate}).`,
          recipient: newIncident.assignedAnalyst,
          incidentId: newIncident.id,
          incidentCode: newIncident.incidentCode,
          priority:
            newIncident.severity === 'Critical'
              ? 'critical'
              : newIncident.severity === 'High'
                ? 'high'
                : 'normal',
        });
      }

      if (
        newIncident.severity === 'Critical' ||
        newIncident.severity === 'High'
      ) {
        pushNotification(store, {
          type: 'high_priority',
          title: `${newIncident.severity} Severity Alert: ${newIncident.incidentCode}`,
          message: `Analyst ${ctx.actor} confirmed ${newIncident.severity} incident "${newIncident.title}" from ${existing.analysisCode}.`,
          recipient: newIncident.assignedAnalyst
            ? `${newIncident.assignedAnalyst} & Security Team`
            : 'Security Operations & Registrar',
          incidentId: newIncident.id,
          incidentCode: newIncident.incidentCode,
          priority: newIncident.severity === 'Critical' ? 'critical' : 'high',
        });
      }
    }
  }

  const updated: ThreatAnalysisRecord = {
    ...existing,
    reviewStatus: decision as AiReviewStatus,
    reviewedBy: ctx.actor,
    reviewedAt: now,
    reviewerNotes: reviewerNotes || existing.reviewerNotes,
    finalCategory: decision === 'dismissed' ? undefined : finalCategory,
    finalSeverity: decision === 'dismissed' ? undefined : finalSeverity,
    linkedIncidentId,
    linkedIncidentCode,
  };

  store.aiAnalyses[idx] = updated;

  pushAuditLog(store, {
    category: 'incident',
    action: 'AI_ANALYSIS_REVIEWED',
    actor: ctx.actor,
    target: updated.analysisCode,
    summary: `Human analyst ${decision} AI recommendation ${updated.analysisCode}`,
    details:
      decision === 'dismissed'
        ? `Dismissed as non-actionable. Rationale: ${reviewerNotes}`
        : `Final classification: ${finalSeverity} / ${finalCategory}${linkedIncidentCode ? ` · Linked: ${linkedIncidentCode}` : ''}.${reviewerNotes ? ` Notes: ${reviewerNotes}` : ''}`,
    ipAddress: ctx.ipAddress || '127.0.0.1',
    outcome: decision === 'escalated' ? 'warning' : 'success',
  });

  writeStore(store);
  return {
    analysis: updated,
    createdIncident,
  };
}

