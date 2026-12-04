import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Download,
  FileText,
  Plus,
  Printer,
  Search,
} from 'lucide-react';
import {
  ALL_UEAB_MAJORS,
  ALL_UEAB_MINORS,
  UEAB_SCHOOLS,
} from '../data/ueabCourses';
import { api } from '../lib/api';
import type { DashboardStats, Student } from '../types/student';

interface ProgramsViewProps {
  stats: DashboardStats | null;
  loading: boolean;
  token: string;
  onInspectCourse: (course: string) => void;
  onInspectDepartment: (department: string) => void;
  onInspectGender: (gender: string) => void;
  onRegisterIntoCourse: (payload: {
    school: string;
    department: string;
    program: string;
  }) => void;
}

export function ProgramsView({
  stats,
  loading,
  token,
  onInspectCourse,
  onInspectDepartment,
  onInspectGender,
  onRegisterIntoCourse,
}: ProgramsViewProps) {
  const [activeTab, setActiveTab] = useState<'catalogue' | 'reports'>('catalogue');
  const [catalogueQuery, setCatalogueQuery] = useState('');
  const [selectedSchool, setSelectedSchool] = useState<string>('All');

  const [reportCourse, setReportCourse] = useState('All');
  const [reportGender, setReportGender] = useState('All');
  const [reportStatus, setReportStatus] = useState('All');
  const [reportRows, setReportRows] = useState<Student[]>([]);
  const [reportLoading, setReportLoading] = useState(false);
  const [exportingReport, setExportingReport] = useState(false);

  useEffect(() => {
    if (activeTab !== 'reports' || !token) return;
    let cancelled = false;
    setReportLoading(true);
    api
      .listStudents(token, {
        course: reportCourse,
        gender: reportGender,
        status: reportStatus,
        page: 1,
        pageSize: 100,
        sortBy: 'studentNumber',
        sortDir: 'asc',
      })
      .then((res) => {
        if (!cancelled) {
          setReportRows(res.items);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setReportRows([]);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setReportLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [activeTab, token, reportCourse, reportGender, reportStatus]);

  const reportSummary = useMemo(() => {
    const total = reportRows.length;
    const active = reportRows.filter((s) => s.status === 'Active').length;
    const avgGpa =
      total > 0
        ? reportRows.reduce((sum, s) => sum + s.gpa, 0) / total
        : 0;
    return { total, active, avgGpa };
  }, [reportRows]);

  const courseCountsMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of stats?.courseBreakdown ?? []) {
      map.set(item.course, item.count);
    }
    return map;
  }, [stats]);

  const filteredSchools = useMemo(() => {
    const q = catalogueQuery.trim().toLowerCase();
    return UEAB_SCHOOLS.filter(
      (s) => selectedSchool === 'All' || s.name === selectedSchool
    )
      .map((school) => {
        const depts = school.departments
          .map((dept) => {
            if (!q) return dept;
            const deptMatches =
              dept.name.toLowerCase().includes(q) ||
              school.name.toLowerCase().includes(q);
            const majors = deptMatches
              ? dept.majors
              : dept.majors.filter((m) => m.toLowerCase().includes(q));
            const minors = deptMatches
              ? dept.minors
              : dept.minors.filter((m) => m.toLowerCase().includes(q));
            return { ...dept, majors, minors };
          })
          .filter((d) => d.majors.length > 0 || d.minors.length > 0);
        return { ...school, departments: depts };
      })
      .filter((s) => s.departments.length > 0);
  }, [catalogueQuery, selectedSchool]);

  if (loading || !stats) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 animate-pulse">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-12 bg-slate-100 rounded-lg" />
        ))}
      </div>
    );
  }

  async function handleGenerateCsvReport() {
    setExportingReport(true);
    try {
      await api.downloadCsv(token, {
        course: reportCourse,
        gender: reportGender,
        status: reportStatus,
      });
    } finally {
      setExportingReport(false);
    }
  }

  function handlePrintSummary() {
    window.print();
  }

  return (
    <div className="space-y-6">
      {/* Header & Segmented Tab Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white border border-slate-200 rounded-xl px-6 py-4">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900">
            UEAB Academic Catalogue & Student Reports
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
            {UEAB_SCHOOLS.length} Schools ·{' '}
            {UEAB_SCHOOLS.reduce((acc, s) => acc + s.departments.length, 0)}{' '}
            Departments · {ALL_UEAB_MAJORS.length} Major Programmes ·{' '}
            {ALL_UEAB_MINORS.length} Minor Areas
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setActiveTab('catalogue')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              activeTab === 'catalogue'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Campus Course Catalogue
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('reports')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              activeTab === 'reports'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Enrollment Reports & CSV
          </button>
        </div>
      </div>

      {activeTab === 'catalogue' && (
        <div className="space-y-6">
          {/* Catalogue Filter Bar */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={catalogueQuery}
                onChange={(e) => setCatalogueQuery(e.target.value)}
                placeholder="Search UEAB majors, minors, departments, or options (e.g. Nursing, BBIT, Chemistry, GIS)..."
                aria-label="Search campus courses"
                className="w-full rounded-lg border border-slate-300 bg-white pl-10 pr-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>
            <select
              value={selectedSchool}
              onChange={(e) => setSelectedSchool(e.target.value)}
              aria-label="Filter by School"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            >
              <option value="All">All 5 UEAB Schools</option>
              {UEAB_SCHOOLS.map((school) => (
                <option key={school.name} value={school.name}>
                  {school.name}
                </option>
              ))}
            </select>
          </div>

          {filteredSchools.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
              <p className="text-sm font-medium text-slate-900">
                No matching courses found in the UEAB catalogue
              </p>
              <button
                type="button"
                onClick={() => {
                  setCatalogueQuery('');
                  setSelectedSchool('All');
                }}
                className="mt-3 px-4 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Reset Catalogue Filter
              </button>
            </div>
          ) : (
            filteredSchools.map((school) => (
              <section
                key={school.name}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden"
              >
                <div className="px-6 py-4 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-2.5">
                    <BookOpen className="w-4 h-4 text-blue-700 shrink-0" />
                    <h3 className="font-display text-sm font-semibold text-slate-900">
                      {school.name}
                    </h3>
                  </div>
                  <span className="text-xs text-slate-500 tabular-nums">
                    {school.departments.length}{' '}
                    {school.departments.length === 1 ? 'department' : 'departments'}
                  </span>
                </div>

                <div className="divide-y divide-slate-200">
                  {school.departments.map((dept) => (
                    <div key={dept.name} className="p-6 space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                        <h4 className="font-display text-sm font-semibold text-slate-800">
                          {dept.name}
                        </h4>
                        <button
                          type="button"
                          onClick={() => onInspectDepartment(dept.name)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800 self-start sm:self-auto"
                        >
                          <span>Filter directory by department</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {dept.majors.length > 0 && (
                        <div>
                          <p className="text-xs font-medium text-slate-500 mb-2">
                            Major Programmes & Specializations
                          </p>
                          <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                            {dept.majors.map((major) => {
                              const enrolledCount = courseCountsMap.get(major) ?? 0;
                              return (
                                <div
                                  key={major}
                                  className="px-4 py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 hover:bg-slate-50/70 transition-colors"
                                >
                                  <div className="text-sm text-slate-900 font-medium">
                                    {major}
                                  </div>
                                  <div className="flex items-center gap-4 text-xs shrink-0">
                                    <span className="font-mono text-slate-500 tabular-nums">
                                      {enrolledCount}{' '}
                                      {enrolledCount === 1 ? 'student' : 'students'}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => onInspectCourse(major)}
                                      className="font-medium text-slate-700 hover:text-blue-700 whitespace-nowrap"
                                    >
                                      View records
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onRegisterIntoCourse({
                                          school: school.name,
                                          department: dept.name,
                                          program: major,
                                        })
                                      }
                                      className="inline-flex items-center gap-1 font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap"
                                    >
                                      <Plus className="w-3 h-3" />
                                      <span>Enroll</span>
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {dept.minors.length > 0 && (
                        <div>
                          <p className="text-xs font-medium text-slate-500 mb-1.5">
                            Minor Areas Offered
                          </p>
                          <p className="text-xs text-slate-700 leading-relaxed">
                            {dept.minors.join(' · ')}
                          </p>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            ))
          )}
        </div>
      )}

      {activeTab === 'reports' && (
        <div className="space-y-6">
          {/* Report Generator Card + Live Preview */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-6 border-b border-slate-200">
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-5 border-b border-slate-200">
                <div>
                  <div className="flex items-center gap-2 text-xs font-medium text-blue-700 mb-1">
                    <FileText className="w-4 h-4" />
                    <span>Student Report Generator</span>
                  </div>
                  <h2 className="font-display text-base font-semibold text-slate-900">
                    Generate Custom Student Roster Reports
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Preview matching student records below, print the formatted report, or download as CSV
                  </p>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={handlePrintSummary}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Print Report</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleGenerateCsvReport}
                    disabled={exportingReport || reportRows.length === 0}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-700 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>
                      {exportingReport ? 'Generating...' : 'Download Report (CSV)'}
                    </span>
                  </button>
                </div>
              </div>

              <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label
                    htmlFor="report-course"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Filter by Course / Programme
                  </label>
                  <select
                    id="report-course"
                    value={reportCourse}
                    onChange={(e) => setReportCourse(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  >
                    <option value="All">All Courses</option>
                    {ALL_UEAB_MAJORS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="report-gender"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Filter by Gender
                  </label>
                  <select
                    id="report-gender"
                    value={reportGender}
                    onChange={(e) => setReportGender(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  >
                    <option value="All">All Genders</option>
                    <option value="Female">Female</option>
                    <option value="Male">Male</option>
                    <option value="Non-Binary">Non-Binary</option>
                    <option value="Prefer not to say">Prefer not to say</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="report-status"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Filter by Enrollment Status
                  </label>
                  <select
                    id="report-status"
                    value={reportStatus}
                    onChange={(e) => setReportStatus(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  >
                    <option value="All">All Statuses</option>
                    <option value="Active">Active</option>
                    <option value="On Leave">On Leave</option>
                    <option value="Graduated">Graduated</option>
                    <option value="Withdrawn">Withdrawn</option>
                  </select>
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center gap-6 text-xs text-slate-600 tabular-nums">
                <span>
                  Matched Records:{' '}
                  <strong className="font-mono text-slate-900">
                    {reportSummary.total}
                  </strong>
                </span>
                <span>
                  Active Enrollment:{' '}
                  <strong className="font-mono text-emerald-700">
                    {reportSummary.active}
                  </strong>
                </span>
                <span>
                  Cohort Mean GPA:{' '}
                  <strong className="font-mono text-slate-900">
                    {reportSummary.avgGpa.toFixed(2)}
                  </strong>
                </span>
              </div>
            </div>

            {reportLoading ? (
              <div className="p-8 text-center text-sm text-slate-500">
                Generating report preview...
              </div>
            ) : reportRows.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                No student records match the selected report filters.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-600">
                      <th className="py-2.5 px-6 whitespace-nowrap">Reg. Number</th>
                      <th className="py-2.5 px-4 whitespace-nowrap">Full Name</th>
                      <th className="py-2.5 px-4 whitespace-nowrap">Gender</th>
                      <th className="py-2.5 px-4 whitespace-nowrap">Course / Programme</th>
                      <th className="py-2.5 px-4 whitespace-nowrap">Year</th>
                      <th className="py-2.5 px-4 whitespace-nowrap text-right">GPA</th>
                      <th className="py-2.5 px-6 whitespace-nowrap">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {reportRows.map((s) => (
                      <tr key={s.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-6 font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                          {s.studentNumber}
                        </td>
                        <td className="py-2.5 px-4 font-medium text-slate-900 whitespace-nowrap">
                          {s.firstName} {s.lastName}
                        </td>
                        <td className="py-2.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                          {s.gender}
                        </td>
                        <td className="py-2.5 px-4 text-slate-700 whitespace-nowrap">
                          {s.program}
                        </td>
                        <td className="py-2.5 px-4 font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                          Year {s.yearOfStudy}
                        </td>
                        <td className="py-2.5 px-4 font-mono text-xs text-slate-900 tabular-nums text-right whitespace-nowrap">
                          {s.gpa.toFixed(2)}
                        </td>
                        <td className="py-2.5 px-6 text-xs font-medium text-slate-700 whitespace-nowrap">
                          {s.status}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Course Enrollment Breakdown */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-5 border-b border-slate-200">
              <h2 className="font-display text-base font-semibold text-slate-900">
                Course & Programme Enrollment Report
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Total enrolled students, active standing counts, and mean GPA across active programmes
              </p>
            </div>

            {stats.courseBreakdown.length === 0 ? (
              <div className="p-12 text-center text-sm text-slate-500">
                No courses have registered students yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-600">
                      <th className="py-3 px-6 whitespace-nowrap">
                        Course / Programme
                      </th>
                      <th className="py-3 px-4 whitespace-nowrap">Department</th>
                      <th className="py-3 px-4 whitespace-nowrap text-right">
                        Total Students
                      </th>
                      <th className="py-3 px-4 whitespace-nowrap text-right">
                        Active
                      </th>
                      <th className="py-3 px-4 whitespace-nowrap text-right">
                        Share
                      </th>
                      <th className="py-3 px-4 whitespace-nowrap text-right">
                        Mean GPA
                      </th>
                      <th className="py-3 px-6 whitespace-nowrap text-right">
                        Records
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {stats.courseBreakdown.map((item) => {
                      const share =
                        stats.totalStudents > 0
                          ? Math.round((item.count / stats.totalStudents) * 100)
                          : 0;
                      return (
                        <tr
                          key={item.course}
                          className="hover:bg-slate-50/80 transition-colors"
                        >
                          <td className="py-3.5 px-6 font-medium text-slate-900 whitespace-nowrap">
                            {item.course}
                          </td>
                          <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">
                            {item.department}
                          </td>
                          <td className="py-3.5 px-4 font-mono text-xs text-slate-900 tabular-nums text-right whitespace-nowrap">
                            {item.count}
                          </td>
                          <td className="py-3.5 px-4 font-mono text-xs text-emerald-700 tabular-nums text-right whitespace-nowrap">
                            {item.activeCount}
                          </td>
                          <td className="py-3.5 px-4 font-mono text-xs text-slate-600 tabular-nums text-right whitespace-nowrap">
                            {share}%
                          </td>
                          <td className="py-3.5 px-4 font-mono text-xs font-medium text-slate-900 tabular-nums text-right whitespace-nowrap">
                            {item.averageGpa.toFixed(2)}
                          </td>
                          <td className="py-3.5 px-6 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => onInspectCourse(item.course)}
                              className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800"
                            >
                              <span>View students</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Department & Gender Summary Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200">
                <h3 className="font-display text-sm font-semibold text-slate-900">
                  Department Summary
                </h3>
              </div>
              <div className="divide-y divide-slate-100">
                {stats.departmentBreakdown.map((dept) => (
                  <div
                    key={dept.department}
                    className="px-6 py-3 flex items-center justify-between gap-4 text-sm"
                  >
                    <button
                      type="button"
                      onClick={() => onInspectDepartment(dept.department)}
                      className="font-medium text-slate-800 hover:text-blue-700 text-left truncate"
                    >
                      {dept.department}
                    </button>
                    <span className="font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap shrink-0">
                      {dept.count} students · GPA {dept.averageGpa.toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200">
                <h3 className="font-display text-sm font-semibold text-slate-900">
                  Gender Demographics Summary
                </h3>
              </div>
              <div className="divide-y divide-slate-100">
                {stats.genderBreakdown.map((g) => {
                  const pct =
                    stats.totalStudents > 0
                      ? Math.round((g.count / stats.totalStudents) * 100)
                      : 0;
                  return (
                    <div
                      key={g.gender}
                      className="px-6 py-3 flex items-center justify-between text-sm"
                    >
                      <button
                        type="button"
                        onClick={() => onInspectGender(g.gender)}
                        className="font-medium text-slate-800 hover:text-blue-700 text-left"
                      >
                        {g.gender}
                      </button>
                      <span className="font-mono text-xs text-slate-600 tabular-nums">
                        {g.count} ({pct}%)
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
