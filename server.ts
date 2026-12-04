import 'dotenv/config';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import type { AuthUser } from './src/types/student.ts';
import {
  AiServiceError,
  analyzeSuspiciousActivityWithAi,
} from './src/server/aiThreatAnalyzer.ts';
import {
  authenticateAdmin,
  bootstrapAdmin,
  createIncident,
  createStudent,
  deleteIncident,
  deleteStudent,
  exportAuditLogsCsv,
  exportIncidentReportCsv,
  exportStudentsCsv,
  getAuthStatus,
  getDashboardStats,
  getNextStudentNumber,
  getSecurityDashboard,
  getStudentById,
  issueAuthToken,
  listAuditLogs,
  listIncidents,
  listNotifications,
  listStudents,
  listThreatAnalyses,
  logAuthEvent,
  markAllNotificationsRead,
  markNotificationRead,
  reviewThreatAnalysis,
  saveThreatAnalysisResult,
  StoreError,
  syncOverdueInvestigations,
  updateAdminAccount,
  updateIncident,
  updateStudent,
  validateThreatAnalysisRequest,
  verifyAuthToken,
} from './src/server/store.ts';

interface AuthenticatedRequest extends Request {
  authUser?: AuthUser;
}

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

// Sliding-window rate limiter for authentication routes
const authAttempts = new Map<string, number[]>();
const RATE_WINDOW_MS = 15 * 60 * 1000;
const RATE_MAX_ATTEMPTS = 20;

function getClientIp(req: Request): string {
  return req.ip || req.socket.remoteAddress || '127.0.0.1';
}

function getActorContext(req: AuthenticatedRequest) {
  return {
    actor: req.authUser?.username || 'registrar',
    ipAddress: getClientIp(req),
  };
}

function checkAuthRateLimit(req: Request, res: Response, next: NextFunction) {
  const ip = getClientIp(req);
  const now = Date.now();
  const timestamps = (authAttempts.get(ip) ?? []).filter(
    (ts) => now - ts < RATE_WINDOW_MS
  );
  if (timestamps.length >= RATE_MAX_ATTEMPTS) {
    return res.status(429).json({
      error: 'Too many authentication attempts. Please wait 15 minutes and try again.',
    });
  }
  timestamps.push(now);
  authAttempts.set(ip, timestamps);
  next();
}

function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  const token = header.slice('Bearer '.length).trim();
  const user = verifyAuthToken(token);
  if (!user) {
    return res.status(401).json({ error: 'Session expired or invalid token.' });
  }
  req.authUser = user;
  next();
}

function handleRouteError(err: unknown, res: Response) {
  if (err instanceof StoreError || err instanceof AiServiceError) {
    return res.status(err.status).json({ error: err.message });
  }
  console.error('Unexpected API error:', err);
  return res.status(500).json({ error: 'Internal server error.' });
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  // Baseline security headers
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use(express.json({ limit: '256kb' }));

  // Public auth status & login/bootstrap endpoints
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.get('/api/auth/status', (_req, res) => {
    try {
      res.json(getAuthStatus());
    } catch (err) {
      handleRouteError(err, res);
    }
  });

  app.post('/api/auth/bootstrap', checkAuthRateLimit, (req, res) => {
    try {
      const { username, fullName, email, password } = req.body ?? {};
      if (
        typeof fullName !== 'string' ||
        typeof email !== 'string' ||
        typeof password !== 'string'
      ) {
        return res
          .status(400)
          .json({ error: 'Username, full name, email, and password are required.' });
      }
      const derivedUsername =
        typeof username === 'string' && username.trim().length > 0
          ? username
          : email.split('@')[0] || 'registrar';
      const user = bootstrapAdmin({
        username: derivedUsername,
        fullName,
        email,
        password,
      });
      logAuthEvent({
        action: 'ADMIN_CLAIMED',
        actor: user.username,
        summary: `Administrator account claimed by ${user.fullName}`,
        details: `Institutional email: ${user.email}`,
        ipAddress: getClientIp(req),
        outcome: 'success',
      });
      const token = issueAuthToken(user);
      res.status(201).json({ token, user });
    } catch (err) {
      handleRouteError(err, res);
    }
  });

  app.post('/api/auth/login', checkAuthRateLimit, (req, res) => {
    const { identifier, email, username, password } = req.body ?? {};
    const loginId =
      typeof identifier === 'string'
        ? identifier
        : typeof username === 'string'
          ? username
          : typeof email === 'string'
            ? email
            : '';
    try {
      if (typeof password !== 'string') {
        return res.status(400).json({ error: 'Password is required.' });
      }
      const user = authenticateAdmin({
        identifier: loginId,
        password,
      });
      logAuthEvent({
        action: 'USER_LOGIN',
        actor: user.username,
        summary: `Successful sign-in by ${user.fullName} (@${user.username})`,
        details: `Session token issued for ${user.email}.`,
        ipAddress: getClientIp(req),
        outcome: 'success',
      });
      const token = issueAuthToken(user);
      res.json({ token, user });
    } catch (err) {
      if (err instanceof StoreError && (err.status === 401 || err.status === 403)) {
        logAuthEvent({
          action: 'LOGIN_FAILED',
          actor: loginId.trim() || 'unknown',
          summary: `Failed sign-in attempt for "${loginId.trim() || 'unspecified'}"`,
          details: err.message,
          ipAddress: getClientIp(req),
          outcome: 'failure',
        });
      }
      handleRouteError(err, res);
    }
  });

  app.post('/api/auth/logout', requireAuth, (req: AuthenticatedRequest, res) => {
    try {
      const actor = req.authUser?.username || 'registrar';
      logAuthEvent({
        action: 'USER_LOGOUT',
        actor,
        summary: `Administrator @${actor} signed out`,
        details: 'Active session closed by user.',
        ipAddress: getClientIp(req),
        outcome: 'success',
      });
      res.json({ ok: true });
    } catch (err) {
      handleRouteError(err, res);
    }
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({ user: req.authUser });
  });

  app.put(
    '/api/auth/profile',
    requireAuth,
    (req: AuthenticatedRequest, res) => {
      try {
        const { currentPassword, newPassword, username, fullName, email } =
          req.body ?? {};
        if (typeof currentPassword !== 'string') {
          return res.status(400).json({
            error: 'Current password is required to save account changes.',
          });
        }
        const user = updateAdminAccount(
          {
            currentPassword,
            newPassword: typeof newPassword === 'string' ? newPassword : undefined,
            username: typeof username === 'string' ? username : undefined,
            fullName: typeof fullName === 'string' ? fullName : undefined,
            email: typeof email === 'string' ? email : undefined,
          },
          getActorContext(req)
        );
        const token = issueAuthToken(user);
        res.json({ token, user });
      } catch (err) {
        handleRouteError(err, res);
      }
    }
  );

  // Protected Student Management API endpoints
  app.get('/api/students/stats', requireAuth, (_req, res) => {
    try {
      res.json(getDashboardStats());
    } catch (err) {
      handleRouteError(err, res);
    }
  });

  app.get('/api/students/next-number', requireAuth, (_req, res) => {
    try {
      res.json({ studentNumber: getNextStudentNumber() });
    } catch (err) {
      handleRouteError(err, res);
    }
  });

  app.get(
    '/api/students/export',
    requireAuth,
    (req: AuthenticatedRequest, res) => {
      try {
        const csv = exportStudentsCsv(
          {
            search: typeof req.query.search === 'string' ? req.query.search : undefined,
            department:
              typeof req.query.department === 'string'
                ? req.query.department
                : undefined,
            course: typeof req.query.course === 'string' ? req.query.course : undefined,
            gender: typeof req.query.gender === 'string' ? req.query.gender : undefined,
            status: typeof req.query.status === 'string' ? req.query.status : undefined,
            year: typeof req.query.year === 'string' ? req.query.year : undefined,
          },
          getActorContext(req)
        );
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader(
          'Content-Disposition',
          `attachment; filename="student-records-${new Date().toISOString().slice(0, 10)}.csv"`
        );
        res.send(csv);
      } catch (err) {
        handleRouteError(err, res);
      }
    }
  );

  app.get('/api/students', requireAuth, (req, res) => {
    try {
      const result = listStudents({
        search: typeof req.query.search === 'string' ? req.query.search : undefined,
        department:
          typeof req.query.department === 'string'
            ? req.query.department
            : undefined,
        course: typeof req.query.course === 'string' ? req.query.course : undefined,
        gender: typeof req.query.gender === 'string' ? req.query.gender : undefined,
        status: typeof req.query.status === 'string' ? req.query.status : undefined,
        year: typeof req.query.year === 'string' ? req.query.year : undefined,
        sortBy: typeof req.query.sortBy === 'string' ? req.query.sortBy : undefined,
        sortDir:
          typeof req.query.sortDir === 'string' ? req.query.sortDir : undefined,
        page: req.query.page ? Number(req.query.page) : 1,
        pageSize: req.query.pageSize ? Number(req.query.pageSize) : 10,
      });
      res.json(result);
    } catch (err) {
      handleRouteError(err, res);
    }
  });

  app.get('/api/students/:id', requireAuth, (req, res) => {
    try {
      const student = getStudentById(req.params.id);
      res.json(student);
    } catch (err) {
      handleRouteError(err, res);
    }
  });

  app.post('/api/students', requireAuth, (req: AuthenticatedRequest, res) => {
    try {
      const created = createStudent(req.body, getActorContext(req));
      res.status(201).json(created);
    } catch (err) {
      handleRouteError(err, res);
    }
  });

  app.put('/api/students/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    try {
      const updated = updateStudent(
        String(req.params.id),
        req.body,
        getActorContext(req)
      );
      res.json(updated);
    } catch (err) {
      handleRouteError(err, res);
    }
  });

  app.delete(
    '/api/students/:id',
    requireAuth,
    (req: AuthenticatedRequest, res) => {
      try {
        const result = deleteStudent(
          String(req.params.id),
          getActorContext(req)
        );
        res.json(result);
      } catch (err) {
        handleRouteError(err, res);
      }
    }
  );

  // Module 7: Audit Trail, Login History, Incident Tracking & Notifications
  app.get('/api/audit/export', requireAuth, (req: AuthenticatedRequest, res) => {
    try {
      const csv = exportAuditLogsCsv(
        {
          search: typeof req.query.search === 'string' ? req.query.search : undefined,
          category:
            typeof req.query.category === 'string' ? req.query.category : undefined,
          outcome:
            typeof req.query.outcome === 'string' ? req.query.outcome : undefined,
        },
        getActorContext(req)
      );
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="audit-trail-${new Date().toISOString().slice(0, 10)}.csv"`
      );
      res.send(csv);
    } catch (err) {
      handleRouteError(err, res);
    }
  });

  app.get('/api/audit', requireAuth, (req, res) => {
    try {
      const result = listAuditLogs({
        search: typeof req.query.search === 'string' ? req.query.search : undefined,
        category:
          typeof req.query.category === 'string' ? req.query.category : undefined,
        outcome:
          typeof req.query.outcome === 'string' ? req.query.outcome : undefined,
        target: typeof req.query.target === 'string' ? req.query.target : undefined,
        page: req.query.page ? Number(req.query.page) : 1,
        pageSize: req.query.pageSize ? Number(req.query.pageSize) : 15,
      });
      res.json(result);
    } catch (err) {
      handleRouteError(err, res);
    }
  });

  // Module 6: Cybersecurity Incident Dashboard & Reporting
  app.get('/api/incidents/dashboard', requireAuth, (req, res) => {
    try {
      const result = getSecurityDashboard({
        search: typeof req.query.search === 'string' ? req.query.search : undefined,
        severity:
          typeof req.query.severity === 'string' ? req.query.severity : undefined,
        category:
          typeof req.query.category === 'string' ? req.query.category : undefined,
        status: typeof req.query.status === 'string' ? req.query.status : undefined,
        dateFrom:
          typeof req.query.dateFrom === 'string' ? req.query.dateFrom : undefined,
        dateTo: typeof req.query.dateTo === 'string' ? req.query.dateTo : undefined,
      });
      res.json(result);
    } catch (err) {
      handleRouteError(err, res);
    }
  });

  app.get(
    '/api/incidents/report/export',
    requireAuth,
    (req: AuthenticatedRequest, res) => {
      try {
        const csv = exportIncidentReportCsv(
          {
            search: typeof req.query.search === 'string' ? req.query.search : undefined,
            severity:
              typeof req.query.severity === 'string'
                ? req.query.severity
                : undefined,
            category:
              typeof req.query.category === 'string'
                ? req.query.category
                : undefined,
            status: typeof req.query.status === 'string' ? req.query.status : undefined,
            dateFrom:
              typeof req.query.dateFrom === 'string'
                ? req.query.dateFrom
                : undefined,
            dateTo:
              typeof req.query.dateTo === 'string' ? req.query.dateTo : undefined,
          },
          getActorContext(req)
        );
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader(
          'Content-Disposition',
          `attachment; filename="security-incident-report-${new Date().toISOString().slice(0, 10)}.csv"`
        );
        res.send(csv);
      } catch (err) {
        handleRouteError(err, res);
      }
    }
  );

  app.get('/api/incidents', requireAuth, (req, res) => {
    try {
      const result = listIncidents({
        search: typeof req.query.search === 'string' ? req.query.search : undefined,
        severity:
          typeof req.query.severity === 'string' ? req.query.severity : undefined,
        status: typeof req.query.status === 'string' ? req.query.status : undefined,
        overdueOnly: req.query.overdueOnly === 'true',
      });
      res.json(result);
    } catch (err) {
      handleRouteError(err, res);
    }
  });

  app.post('/api/incidents', requireAuth, (req: AuthenticatedRequest, res) => {
    try {
      const created = createIncident(req.body, getActorContext(req));
      res.status(201).json(created);
    } catch (err) {
      handleRouteError(err, res);
    }
  });

  app.put('/api/incidents/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    try {
      const updated = updateIncident(
        String(req.params.id),
        req.body,
        getActorContext(req)
      );
      res.json(updated);
    } catch (err) {
      handleRouteError(err, res);
    }
  });

  app.delete(
    '/api/incidents/:id',
    requireAuth,
    (req: AuthenticatedRequest, res) => {
      try {
        const result = deleteIncident(
          String(req.params.id),
          getActorContext(req)
        );
        res.json(result);
      } catch (err) {
        handleRouteError(err, res);
      }
    }
  );

  app.get('/api/notifications', requireAuth, (req, res) => {
    try {
      const result = listNotifications({
        type: typeof req.query.type === 'string' ? req.query.type : undefined,
        unreadOnly: req.query.unreadOnly === 'true',
      });
      res.json(result);
    } catch (err) {
      handleRouteError(err, res);
    }
  });

  app.post('/api/notifications/read-all', requireAuth, (_req, res) => {
    try {
      res.json(markAllNotificationsRead());
    } catch (err) {
      handleRouteError(err, res);
    }
  });

  app.post(
    '/api/notifications/check-overdue',
    requireAuth,
    (req: AuthenticatedRequest, res) => {
      try {
        res.json(syncOverdueInvestigations(getActorContext(req)));
      } catch (err) {
        handleRouteError(err, res);
      }
    }
  );

  app.post('/api/notifications/:id/read', requireAuth, (req, res) => {
    try {
      res.json(markNotificationRead(String(req.params.id)));
    } catch (err) {
      handleRouteError(err, res);
    }
  });

  // Module 4: AI-Assisted Threat Analysis & Human Review
  app.get('/api/ai-analyses', requireAuth, (req, res) => {
    try {
      const result = listThreatAnalyses({
        search: typeof req.query.search === 'string' ? req.query.search : undefined,
        reviewStatus:
          typeof req.query.reviewStatus === 'string'
            ? req.query.reviewStatus
            : undefined,
        severity:
          typeof req.query.severity === 'string' ? req.query.severity : undefined,
      });
      res.json(result);
    } catch (err) {
      handleRouteError(err, res);
    }
  });

  app.post(
    '/api/ai-analyses/analyze',
    requireAuth,
    async (req: AuthenticatedRequest, res) => {
      try {
        const input = validateThreatAnalysisRequest(req.body);
        const assessment = await analyzeSuspiciousActivityWithAi(input);
        const saved = saveThreatAnalysisResult(
          input,
          assessment,
          getActorContext(req)
        );
        res.status(201).json(saved);
      } catch (err) {
        handleRouteError(err, res);
      }
    }
  );

  app.post(
    '/api/ai-analyses/:id/review',
    requireAuth,
    (req: AuthenticatedRequest, res) => {
      try {
        const result = reviewThreatAnalysis(
          String(req.params.id),
          req.body,
          getActorContext(req)
        );
        res.json(result);
      } catch (err) {
        handleRouteError(err, res);
      }
    }
  );

  // Unknown /api routes return 404 JSON
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  if (isProduction) {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ScholarBase Student Management System running on port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
