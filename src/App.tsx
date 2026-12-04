import { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCircle2, Menu, Plus, X } from 'lucide-react';
import { AdminAccountView } from './components/AdminAccountView';
import { AuditTrailView } from './components/AuditTrailView';
import { AuthGate } from './components/AuthGate';
import { ConfirmDeleteModal } from './components/ConfirmDeleteModal';
import { IncidentsAlertsView } from './components/IncidentsAlertsView';
import { OverviewView } from './components/OverviewView';
import { ProgramsView } from './components/ProgramsView';
import { SecurityDashboardView } from './components/SecurityDashboardView';
import { Sidebar, type WorkspaceView } from './components/Sidebar';
import { StudentDetailDrawer } from './components/StudentDetailDrawer';
import { StudentDirectory } from './components/StudentDirectory';
import { StudentForm } from './components/StudentForm';
import { ThreatAnalysisView } from './components/ThreatAnalysisView';
import { api, ApiError } from './lib/api';
import type {
  AuthStatusResponse,
  AuthUser,
  DashboardStats,
  Student,
  StudentFormData,
  StudentListResponse,
} from './types/student';

const VIEW_TITLES: Record<WorkspaceView, string> = {
  overview: 'Overview',
  directory: 'Student Directory',
  register: 'Register Student',
  programs: 'Courses & Reports',
  'security-dashboard': 'Security Dashboard & Reports',
  'ai-analysis': 'AI-Assisted Threat Analysis',
  incidents: 'Incidents & Alerts',
  audit: 'Audit Trail & Logs',
  account: 'Administrator',
};

export default function App() {
  const [authStatus, setAuthStatus] = useState<AuthStatusResponse | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authLoadError, setAuthLoadError] = useState<string | null>(null);

  // In-memory session credentials (never persisted to localStorage)
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);

  const [activeView, setActiveView] = useState<WorkspaceView>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Overview stats state
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [statsLoading, setStatsLoading] = useState(false);
  const [statsError, setStatsError] = useState<string | null>(null);

  // Directory query & list state
  const [directoryData, setDirectoryData] =
    useState<StudentListResponse | null>(null);
  const [directoryLoading, setDirectoryLoading] = useState(false);
  const [directoryError, setDirectoryError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [department, setDepartment] = useState('All');
  const [course, setCourse] = useState('All');
  const [gender, setGender] = useState('All');
  const [status, setStatus] = useState('All');
  const [year, setYear] = useState('All');
  const [sortBy, setSortBy] = useState('studentNumber');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [exporting, setExporting] = useState(false);

  // Registration & Edit state
  const [suggestedStudentNumber, setSuggestedStudentNumber] =
    useState<string>('UEAB-2026-0113');
  const [prefillAcademic, setPrefillAcademic] = useState<{
    school: string;
    department: string;
    program: string;
  } | null>(null);
  const [formSubmitting, setFormSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);

  // Detail Drawer & Delete Modal state
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [deletingStudent, setDeletingStudent] = useState<Student | null>(null);
  const [deletingInProgress, setDeletingInProgress] = useState(false);

  // Toast banner & unread notification counter
  const [toast, setToast] = useState<string | null>(null);
  const [unreadAlerts, setUnreadAlerts] = useState<number | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const loadAuthStatus = useCallback(async () => {
    setAuthLoading(true);
    setAuthLoadError(null);
    try {
      const result = await api.getAuthStatus();
      setAuthStatus(result);
    } catch {
      setAuthLoadError(
        'Unable to connect to the ScholarBase server. Please try again.'
      );
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAuthStatus();
  }, [loadAuthStatus]);

  // Debounce search input for smooth querying
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [search]);

  const handleSignOut = useCallback(() => {
    if (token) {
      api.logout(token).catch(() => {
        // Ignore network errors when tearing down session
      });
    }
    setToken(null);
    setUser(null);
    setStats(null);
    setDirectoryData(null);
    setSelectedStudent(null);
    setEditingStudent(null);
    setDeletingStudent(null);
    setUnreadAlerts(null);
    setActiveView('overview');
    loadAuthStatus();
  }, [token, loadAuthStatus]);

  const handleAuthError = useCallback(
    (err: unknown): boolean => {
      if (err instanceof ApiError && err.status === 401) {
        handleSignOut();
        return true;
      }
      return false;
    },
    [handleSignOut]
  );

  const fetchStats = useCallback(async () => {
    if (!token) return;
    setStatsLoading(true);
    setStatsError(null);
    try {
      const data = await api.getStats(token);
      setStats(data);
    } catch (err) {
      if (!handleAuthError(err)) {
        setStatsError(
          err instanceof ApiError
            ? err.message
            : 'Failed to load academic overview.'
        );
      }
    } finally {
      setStatsLoading(false);
    }
  }, [token, handleAuthError]);

  const fetchDirectory = useCallback(async () => {
    if (!token) return;
    setDirectoryLoading(true);
    setDirectoryError(null);
    try {
      const data = await api.listStudents(token, {
        search: debouncedSearch,
        department,
        course,
        gender,
        status,
        year,
        sortBy,
        sortDir,
        page,
        pageSize,
      });
      setDirectoryData(data);
    } catch (err) {
      if (!handleAuthError(err)) {
        setDirectoryError(
          err instanceof ApiError
            ? err.message
            : 'Failed to load student directory.'
        );
      }
    } finally {
      setDirectoryLoading(false);
    }
  }, [
    token,
    debouncedSearch,
    department,
    course,
    gender,
    status,
    year,
    sortBy,
    sortDir,
    page,
    pageSize,
    handleAuthError,
  ]);

  const fetchNextStudentNumber = useCallback(async () => {
    if (!token) return;
    try {
      const res = await api.getNextStudentNumber(token);
      setSuggestedStudentNumber(res.studentNumber);
    } catch {
      // keep existing fallback suggestion
    }
  }, [token]);

  const refreshUnreadAlerts = useCallback(async () => {
    if (!token) return;
    try {
      const res = await api.listNotifications(token, { unreadOnly: true });
      setUnreadAlerts(res.unreadCount);
    } catch {
      // keep existing unread counter
    }
  }, [token]);

  useEffect(() => {
    if (!token) return;
    fetchStats();
  }, [token, fetchStats]);

  useEffect(() => {
    if (!token) return;
    fetchDirectory();
  }, [token, fetchDirectory]);

  useEffect(() => {
    if (!token) return;
    refreshUnreadAlerts();
  }, [token, refreshUnreadAlerts]);

  useEffect(() => {
    if (token && activeView === 'register') {
      fetchNextStudentNumber();
    }
  }, [token, activeView, fetchNextStudentNumber]);

  function handleAuthenticated(newToken: string, newUser: AuthUser) {
    setToken(newToken);
    setUser(newUser);
    setActiveView('overview');
  }

  function handleSelectView(view: WorkspaceView) {
    setFormError(null);
    setActiveView(view);
  }

  function handleNavigateDirectory(filters?: {
    department?: string;
    course?: string;
    gender?: string;
  }) {
    if (filters) {
      setDepartment(filters.department ?? 'All');
      setCourse(filters.course ?? 'All');
      setGender(filters.gender ?? 'All');
    }
    setPage(1);
    setActiveView('directory');
  }

  function handleSortChange(column: string) {
    if (sortBy === column) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(column);
      setSortDir('asc');
    }
    setPage(1);
  }

  function handleResetFilters() {
    setSearch('');
    setDebouncedSearch('');
    setDepartment('All');
    setCourse('All');
    setGender('All');
    setStatus('All');
    setYear('All');
    setPage(1);
  }

  async function handleExportCsv() {
    if (!token) return;
    setExporting(true);
    try {
      await api.downloadCsv(token, {
        search: debouncedSearch,
        department,
        course,
        gender,
        status,
        year,
      });
      showToast('Student records exported to CSV.');
    } catch (err) {
      if (!handleAuthError(err)) {
        showToast('Failed to export student records.');
      }
    } finally {
      setExporting(false);
    }
  }

  async function handleCreateStudent(data: StudentFormData) {
    if (!token) return;
    setFormSubmitting(true);
    setFormError(null);
    try {
      const created = await api.createStudent(token, data);
      await Promise.all([fetchStats(), fetchDirectory(), fetchNextStudentNumber()]);
      setPrefillAcademic(null);
      setActiveView('directory');
      setSelectedStudent(created);
      showToast(
        `Registered ${created.firstName} ${created.lastName} (${created.studentNumber}).`
      );
    } catch (err) {
      if (!handleAuthError(err)) {
        setFormError(
          err instanceof ApiError
            ? err.message
            : 'Unable to register student record.'
        );
      }
    } finally {
      setFormSubmitting(false);
    }
  }

  async function handleUpdateStudent(data: StudentFormData) {
    if (!token || !editingStudent) return;
    setFormSubmitting(true);
    setFormError(null);
    try {
      const updated = await api.updateStudent(token, editingStudent.id, data);
      setEditingStudent(null);
      if (selectedStudent?.id === updated.id) {
        setSelectedStudent(updated);
      }
      await Promise.all([fetchStats(), fetchDirectory()]);
      showToast(
        `Updated record for ${updated.firstName} ${updated.lastName}.`
      );
    } catch (err) {
      if (!handleAuthError(err)) {
        setFormError(
          err instanceof ApiError
            ? err.message
            : 'Unable to update student record.'
        );
      }
    } finally {
      setFormSubmitting(false);
    }
  }

  async function handleConfirmDelete() {
    if (!token || !deletingStudent) return;
    setDeletingInProgress(true);
    try {
      const target = deletingStudent;
      await api.deleteStudent(token, target.id);
      setDeletingStudent(null);
      if (selectedStudent?.id === target.id) {
        setSelectedStudent(null);
      }
      await Promise.all([fetchStats(), fetchDirectory()]);
      showToast(
        `Deleted record ${target.studentNumber} (${target.firstName} ${target.lastName}).`
      );
    } catch (err) {
      if (!handleAuthError(err)) {
        showToast(
          err instanceof ApiError
            ? err.message
            : 'Unable to delete student record.'
        );
      }
    } finally {
      setDeletingInProgress(false);
    }
  }

  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-blue-700 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="mt-3 text-sm text-slate-600">
            Initializing ScholarBase registry...
          </p>
        </div>
      </div>
    );
  }

  if (authLoadError || !authStatus) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-6 text-center">
          <h1 className="font-display text-lg font-semibold text-slate-900">
            Connection Interrupted
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            {authLoadError || 'Unable to verify server status.'}
          </p>
          <button
            type="button"
            onClick={loadAuthStatus}
            className="mt-4 px-4 py-2 rounded-lg bg-blue-700 text-xs font-medium text-white hover:bg-blue-800"
          >
            Retry Connection
          </button>
        </div>
      </div>
    );
  }

  if (!token || !user) {
    return (
      <AuthGate authStatus={authStatus} onAuthenticated={handleAuthenticated} />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex">
      <Sidebar
        activeView={activeView}
        onSelectView={handleSelectView}
        user={user}
        onSignOut={handleSignOut}
        totalStudents={stats?.totalStudents ?? null}
        unreadAlerts={unreadAlerts}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Workspace Top Bar */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg"
            >
              <Menu className="w-5 h-5" />
            </button>
            <nav
              aria-label="Breadcrumb"
              className="flex items-center gap-2 text-sm min-w-0"
            >
              <span className="text-slate-500 whitespace-nowrap">Registrar</span>
              <span className="text-slate-300" aria-hidden="true">
                /
              </span>
              <h1 className="font-display font-semibold text-slate-900 truncate">
                {VIEW_TITLES[activeView]}
              </h1>
            </nav>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => handleSelectView('incidents')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <Bell className="w-3.5 h-3.5 text-slate-500" />
              <span>Alerts</span>
              {unreadAlerts !== null && unreadAlerts > 0 && (
                <span className="font-mono font-semibold tabular-nums text-rose-700">
                  {unreadAlerts}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleSelectView('register')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-700 text-xs font-medium text-white hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Register Student</span>
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-4 sm:p-8 max-w-[1440px] w-full mx-auto">
          {toast && (
            <div
              role="status"
              className="mb-5 flex items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
            >
              <span className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>{toast}</span>
              </span>
              <button
                type="button"
                onClick={() => setToast(null)}
                aria-label="Dismiss notification"
                className="text-emerald-700 hover:text-emerald-900 p-0.5"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {activeView === 'overview' && (
            <OverviewView
              stats={stats}
              loading={statsLoading}
              error={statsError}
              onRetry={fetchStats}
              onNavigateDirectory={handleNavigateDirectory}
              onNavigateRegister={() => handleSelectView('register')}
              onNavigateReports={() => handleSelectView('programs')}
              onViewStudent={(student) => setSelectedStudent(student)}
            />
          )}

          {activeView === 'directory' && (
            <StudentDirectory
              data={directoryData}
              loading={directoryLoading}
              error={directoryError}
              search={search}
              department={department}
              course={course}
              gender={gender}
              status={status}
              year={year}
              sortBy={sortBy}
              sortDir={sortDir}
              page={page}
              pageSize={pageSize}
              exporting={exporting}
              onSearchChange={setSearch}
              onDepartmentChange={(val) => {
                setDepartment(val);
                setPage(1);
              }}
              onCourseChange={(val) => {
                setCourse(val);
                setPage(1);
              }}
              onGenderChange={(val) => {
                setGender(val);
                setPage(1);
              }}
              onStatusChange={(val) => {
                setStatus(val);
                setPage(1);
              }}
              onYearChange={(val) => {
                setYear(val);
                setPage(1);
              }}
              onSortChange={handleSortChange}
              onPageChange={setPage}
              onPageSizeChange={(size) => {
                setPageSize(size);
                setPage(1);
              }}
              onResetFilters={handleResetFilters}
              onExportCsv={handleExportCsv}
              onRetry={fetchDirectory}
              onAddNew={() => handleSelectView('register')}
              onViewStudent={(student) => setSelectedStudent(student)}
              onEditStudent={(student) => {
                setFormError(null);
                setEditingStudent(student);
              }}
              onDeleteStudent={(student) => setDeletingStudent(student)}
            />
          )}

          {activeView === 'register' && (
            <div className="max-w-4xl bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
              <div className="pb-5 border-b border-slate-200 mb-6">
                <h2 className="font-display text-lg font-semibold text-slate-900">
                  New Student Registration
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Complete the University of Eastern Africa, Baraton (UEAB) enrollment record below. Duplicate registration numbers and email addresses are automatically prevented.
                </p>
              </div>
              <StudentForm
                mode="create"
                prefillAcademic={prefillAcademic}
                suggestedStudentNumber={suggestedStudentNumber}
                submitting={formSubmitting}
                serverError={formError}
                onSubmit={handleCreateStudent}
                onCancel={() => {
                  setPrefillAcademic(null);
                  handleSelectView('directory');
                }}
              />
            </div>
          )}

          {activeView === 'programs' && (
            <ProgramsView
              stats={stats}
              loading={statsLoading}
              token={token}
              onInspectCourse={(c) => handleNavigateDirectory({ course: c })}
              onInspectDepartment={(d) => handleNavigateDirectory({ department: d })}
              onInspectGender={(g) => handleNavigateDirectory({ gender: g })}
              onRegisterIntoCourse={(payload) => {
                setPrefillAcademic(payload);
                handleSelectView('register');
              }}
            />
          )}

          {activeView === 'security-dashboard' && (
            <SecurityDashboardView
              token={token}
              user={user}
              onAuthError={handleAuthError}
              onNotify={showToast}
              onOpenIncidents={() => handleSelectView('incidents')}
              onOpenAudit={() => handleSelectView('audit')}
            />
          )}

          {activeView === 'ai-analysis' && (
            <ThreatAnalysisView
              token={token}
              onAuthError={handleAuthError}
              onNotify={showToast}
              onOpenIncidents={() => handleSelectView('incidents')}
              onUnreadCountRefresh={refreshUnreadAlerts}
            />
          )}

          {activeView === 'incidents' && (
            <IncidentsAlertsView
              token={token}
              onAuthError={handleAuthError}
              onNotify={showToast}
              onUnreadCountChange={(count) => setUnreadAlerts(count)}
            />
          )}

          {activeView === 'audit' && (
            <AuditTrailView
              token={token}
              onAuthError={handleAuthError}
              onNotify={showToast}
            />
          )}

          {activeView === 'account' && (
            <AdminAccountView
              user={user}
              authStatus={authStatus}
              token={token}
              onSessionUpdated={(nextToken, nextUser) => {
                setToken(nextToken);
                setUser(nextUser);
              }}
              onSignOut={handleSignOut}
            />
          )}
        </main>
      </div>

      {/* Detail Slide-over Drawer */}
      <StudentDetailDrawer
        student={selectedStudent}
        onClose={() => setSelectedStudent(null)}
        onEdit={(student) => {
          setFormError(null);
          setEditingStudent(student);
        }}
        onDelete={(student) => setDeletingStudent(student)}
      />

      {/* Edit Student Modal */}
      {editingStudent && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-modal-title"
        >
          <div className="w-full max-w-4xl bg-white border border-slate-200 rounded-xl shadow-xl my-8 max-h-[90vh] flex flex-col">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 shrink-0">
              <div>
                <h2
                  id="edit-modal-title"
                  className="font-display text-lg font-semibold text-slate-900"
                >
                  Update Student Record
                </h2>
                <p className="text-xs text-slate-500 mt-0.5 font-mono">
                  {editingStudent.studentNumber} · {editingStudent.firstName}{' '}
                  {editingStudent.lastName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingStudent(null)}
                disabled={formSubmitting}
                aria-label="Close edit modal"
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto">
              <StudentForm
                mode="edit"
                initialData={editingStudent}
                submitting={formSubmitting}
                serverError={formError}
                onSubmit={handleUpdateStudent}
                onCancel={() => setEditingStudent(null)}
              />
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      <ConfirmDeleteModal
        student={deletingStudent}
        deleting={deletingInProgress}
        onCancel={() => setDeletingStudent(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
