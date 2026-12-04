import { ArrowRight, Plus, Search } from 'lucide-react';
import type { DashboardStats, Student } from '../types/student';

interface OverviewViewProps {
  stats: DashboardStats | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onNavigateDirectory: (filters?: { department?: string; course?: string; gender?: string }) => void;
  onNavigateRegister: () => void;
  onNavigateReports: () => void;
  onViewStudent: (student: Student) => void;
}

function statusTextClass(status: Student['status']): string {
  switch (status) {
    case 'Active':
      return 'text-emerald-700';
    case 'On Leave':
      return 'text-amber-700';
    case 'Graduated':
      return 'text-blue-700';
    case 'Withdrawn':
      return 'text-rose-700';
  }
}

export function OverviewView({
  stats,
  loading,
  error,
  onRetry,
  onNavigateDirectory,
  onNavigateRegister,
  onNavigateReports,
  onViewStudent,
}: OverviewViewProps) {
  if (error) {
    return (
      <div className="bg-white border border-rose-200 rounded-xl p-6">
        <p className="text-sm font-medium text-rose-800">{error}</p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-3 px-4 py-2 rounded-lg bg-slate-900 text-xs font-medium text-white hover:bg-slate-800"
        >
          Retry Loading Overview
        </button>
      </div>
    );
  }

  if (loading || !stats) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="bg-white border border-slate-200 rounded-xl p-5 h-28 animate-pulse"
            >
              <div className="h-3 w-24 bg-slate-200 rounded mb-4" />
              <div className="h-7 w-16 bg-slate-200 rounded" />
            </div>
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl h-80 animate-pulse" />
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl h-80 animate-pulse" />
        </div>
      </div>
    );
  }

  const maxCourseCount = Math.max(
    1,
    ...stats.courseBreakdown.map((c) => c.count)
  );
  const maxGenderCount = Math.max(
    1,
    ...stats.genderBreakdown.map((g) => g.count)
  );

  return (
    <div className="space-y-6">
      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Total Registered Students</p>
          <p className="mt-2 font-display text-3xl font-semibold text-slate-900 tabular-nums">
            {stats.totalStudents}
          </p>
          <p className="mt-2 text-xs text-slate-500 tabular-nums">
            Across {stats.coursesCount} courses · {stats.departmentsCount} departments
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Active Enrollment</p>
          <p className="mt-2 font-display text-3xl font-semibold text-slate-900 tabular-nums">
            {stats.activeStudents}
          </p>
          <p className="mt-2 text-xs text-slate-500 tabular-nums">
            {stats.onLeaveStudents} on leave · {stats.withdrawnStudents} withdrawn
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Graduated Students</p>
          <p className="mt-2 font-display text-3xl font-semibold text-slate-900 tabular-nums">
            {stats.graduatedStudents}
          </p>
          <p className="mt-2 text-xs text-slate-500">
            Completed programme requirements
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Mean Cumulative GPA</p>
          <p className="mt-2 font-display text-3xl font-semibold text-slate-900 tabular-nums">
            {stats.averageGpa.toFixed(2)}
          </p>
          <p className="mt-2 text-xs text-slate-500 tabular-nums">
            Scale 0.00 to 4.00
          </p>
        </div>
      </div>

      {/* Middle Analytics & Registration Statistics */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Students by Course / Programme
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Click a course to filter matching student records
              </p>
            </div>
            <button
              type="button"
              onClick={onNavigateReports}
              className="text-xs font-medium text-blue-700 hover:text-blue-800 flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <span>Course reports</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {stats.courseBreakdown.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-sm text-slate-500">No course enrollment data available yet.</p>
            </div>
          ) : (
            <div className="mt-4 divide-y divide-slate-100">
              {stats.courseBreakdown.map((item) => {
                const widthPct = Math.max(
                  6,
                  Math.round((item.count / maxCourseCount) * 100)
                );
                return (
                  <button
                    key={item.course}
                    type="button"
                    onClick={() => onNavigateDirectory({ course: item.course })}
                    className="w-full py-3 text-left group hover:bg-slate-50/80 rounded-lg px-2 -mx-2 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-4 text-sm mb-1.5">
                      <span className="font-medium text-slate-800 group-hover:text-blue-700 transition-colors truncate">
                        {item.course}
                      </span>
                      <span className="text-xs text-slate-500 tabular-nums whitespace-nowrap shrink-0">
                        <span className="font-mono font-medium text-slate-900">
                          {item.count}
                        </span>{' '}
                        {item.count === 1 ? 'student' : 'students'} · Avg GPA{' '}
                        <span className="font-mono">{item.averageGpa.toFixed(2)}</span>
                      </span>
                    </div>
                    <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-blue-600 rounded-full transition-all duration-300"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
          <div className="space-y-6">
            <div>
              <div className="pb-3 border-b border-slate-100">
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Registration Statistics by Gender
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Click any category to filter the student directory
                </p>
              </div>
              <div className="mt-4 space-y-3">
                {stats.genderBreakdown.map((item) => {
                  const widthPct = Math.round(
                    (item.count / maxGenderCount) * 100
                  );
                  return (
                    <button
                      key={item.gender}
                      type="button"
                      onClick={() => onNavigateDirectory({ gender: item.gender })}
                      className="w-full text-left space-y-1.5 group"
                    >
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-slate-700 font-medium group-hover:text-blue-700 transition-colors">
                          {item.gender}
                        </span>
                        <span className="font-mono text-xs text-slate-600 tabular-nums">
                          {item.count} {item.count === 1 ? 'student' : 'students'}
                        </span>
                      </div>
                      <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-slate-800 rounded-full transition-all duration-300"
                          style={{
                            width: `${Math.max(item.count > 0 ? 6 : 0, widthPct)}%`,
                          }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100">
              <h3 className="text-xs font-medium text-slate-500 mb-3">
                Academic Year Distribution
              </h3>
              <div className="grid grid-cols-4 gap-2">
                {stats.yearBreakdown.map((y) => (
                  <div
                    key={y.year}
                    className="rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-center"
                  >
                    <p className="text-xs text-slate-500">Year {y.year}</p>
                    <p className="mt-0.5 font-mono text-sm font-semibold text-slate-900 tabular-nums">
                      {y.count}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-6 pt-5 border-t border-slate-100 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onNavigateRegister}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-blue-700 text-xs font-medium text-white hover:bg-blue-800 transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Register Student</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateDirectory()}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              <Search className="w-3.5 h-3.5" />
              <span>Search Records</span>
            </button>
          </div>
        </div>
      </div>

      {/* Recent Registrations */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Recently Registered Students
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Latest entries added to the academic registry
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateDirectory()}
            className="text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap"
          >
            Open full directory
          </button>
        </div>

        {stats.recentRegistrations.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm text-slate-600">No students have been registered yet.</p>
            <button
              type="button"
              onClick={onNavigateRegister}
              className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-700 text-xs font-medium text-white hover:bg-blue-800"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Register First Student</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-2.5 px-6 whitespace-nowrap">Reg. Number</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Full Name</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Gender</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Course / Programme</th>
                  <th className="py-2.5 px-4 whitespace-nowrap text-right">GPA</th>
                  <th className="py-2.5 px-6 whitespace-nowrap">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {stats.recentRegistrations.map((student) => (
                  <tr
                    key={student.id}
                    onClick={() => onViewStudent(student)}
                    className="hover:bg-slate-50 cursor-pointer transition-colors"
                  >
                    <td className="py-3 px-6 font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                      {student.studentNumber}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                      {student.firstName} {student.lastName}
                    </td>
                    <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                      {student.gender}
                    </td>
                    <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                      {student.program}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-800 tabular-nums text-right whitespace-nowrap">
                      {student.gpa.toFixed(2)}
                    </td>
                    <td
                      className={`py-3 px-6 text-xs font-medium whitespace-nowrap ${statusTextClass(
                        student.status
                      )}`}
                    >
                      {student.status}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
