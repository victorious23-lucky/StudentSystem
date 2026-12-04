import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import type { Student, StudentListResponse } from '../types/student';

interface StudentDirectoryProps {
  data: StudentListResponse | null;
  loading: boolean;
  error: string | null;
  search: string;
  department: string;
  course: string;
  gender: string;
  status: string;
  year: string;
  sortBy: string;
  sortDir: 'asc' | 'desc';
  page: number;
  pageSize: number;
  exporting: boolean;
  onSearchChange: (val: string) => void;
  onDepartmentChange: (val: string) => void;
  onCourseChange: (val: string) => void;
  onGenderChange: (val: string) => void;
  onStatusChange: (val: string) => void;
  onYearChange: (val: string) => void;
  onSortChange: (column: string) => void;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  onResetFilters: () => void;
  onExportCsv: () => void;
  onRetry: () => void;
  onAddNew: () => void;
  onViewStudent: (student: Student) => void;
  onEditStudent: (student: Student) => void;
  onDeleteStudent: (student: Student) => void;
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

export function StudentDirectory({
  data,
  loading,
  error,
  search,
  department,
  course,
  gender,
  status,
  year,
  sortBy,
  sortDir,
  page,
  pageSize,
  exporting,
  onSearchChange,
  onDepartmentChange,
  onCourseChange,
  onGenderChange,
  onStatusChange,
  onYearChange,
  onSortChange,
  onPageChange,
  onPageSizeChange,
  onResetFilters,
  onExportCsv,
  onRetry,
  onAddNew,
  onViewStudent,
  onEditStudent,
  onDeleteStudent,
}: StudentDirectoryProps) {
  const hasActiveFilters =
    search.trim() !== '' ||
    department !== 'All' ||
    course !== 'All' ||
    gender !== 'All' ||
    status !== 'All' ||
    year !== 'All';

  function renderSortIcon(col: string) {
    if (sortBy !== col) {
      return <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />;
    }
    return sortDir === 'asc' ? (
      <ArrowUp className="w-3.5 h-3.5 text-blue-700" />
    ) : (
      <ArrowDown className="w-3.5 h-3.5 text-blue-700" />
    );
  }

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      {/* Search & Filter Toolbar */}
      <div className="p-4 sm:p-5 border-b border-slate-200 space-y-3">
        <div className="flex flex-col xl:flex-row xl:items-center gap-3">
          <div className="relative flex-1 min-w-[240px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search by registration number, student name, course, or email..."
              aria-label="Search student records"
              className="w-full rounded-lg border border-slate-300 bg-white pl-10 pr-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={course}
              onChange={(e) => onCourseChange(e.target.value)}
              aria-label="Filter by course"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 max-w-[210px]"
            >
              <option value="All">All Courses</option>
              {(data?.courses ?? []).map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              value={department}
              onChange={(e) => onDepartmentChange(e.target.value)}
              aria-label="Filter by department"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            >
              <option value="All">All Departments</option>
              {(data?.departments ?? []).map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>

            <select
              value={gender}
              onChange={(e) => onGenderChange(e.target.value)}
              aria-label="Filter by gender"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            >
              <option value="All">All Genders</option>
              <option value="Female">Female</option>
              <option value="Male">Male</option>
              <option value="Non-Binary">Non-Binary</option>
              <option value="Prefer not to say">Prefer not to say</option>
            </select>

            <select
              value={status}
              onChange={(e) => onStatusChange(e.target.value)}
              aria-label="Filter by enrollment status"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            >
              <option value="All">All Statuses</option>
              <option value="Active">Active</option>
              <option value="On Leave">On Leave</option>
              <option value="Graduated">Graduated</option>
              <option value="Withdrawn">Withdrawn</option>
            </select>

            <select
              value={year}
              onChange={(e) => onYearChange(e.target.value)}
              aria-label="Filter by year of study"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            >
              <option value="All">All Years</option>
              <option value="1">Year 1</option>
              <option value="2">Year 2</option>
              <option value="3">Year 3</option>
              <option value="4">Year 4</option>
              <option value="5">Year 5</option>
              <option value="6">Year 6</option>
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={onResetFilters}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            )}

            <button
              type="button"
              onClick={onExportCsv}
              disabled={exporting || !data || data.total === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{exporting ? 'Exporting...' : 'Download CSV'}</span>
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-slate-500">
          <span className="tabular-nums">
            {data
              ? `Showing ${data.items.length} of ${data.total} matching ${
                  data.total === 1 ? 'record' : 'records'
                }`
              : 'Loading records...'}
          </span>
          {hasActiveFilters && <span>Active search or filter applied</span>}
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div className="p-8 text-center">
          <p className="text-sm font-medium text-rose-700">{error}</p>
          <button
            type="button"
            onClick={onRetry}
            className="mt-3 px-4 py-2 rounded-lg bg-slate-900 text-xs font-medium text-white hover:bg-slate-800"
          >
            Retry Query
          </button>
        </div>
      )}

      {/* Loading Skeleton */}
      {!error && loading && !data && (
        <div className="divide-y divide-slate-100">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div
              key={i}
              className="px-5 py-3.5 flex items-center justify-between gap-4 animate-pulse"
            >
              <div className="h-4 w-28 bg-slate-200 rounded" />
              <div className="h-4 w-40 bg-slate-200 rounded" />
              <div className="h-4 w-36 bg-slate-200 rounded hidden md:block" />
              <div className="h-4 w-16 bg-slate-200 rounded" />
              <div className="h-4 w-20 bg-slate-200 rounded" />
            </div>
          ))}
        </div>
      )}

      {/* Empty State */}
      {!error && data && data.items.length === 0 && (
        <div className="px-6 py-16 text-center max-w-md mx-auto">
          <p className="font-display text-base font-semibold text-slate-900">
            {hasActiveFilters
              ? 'No matching student records found'
              : 'No student records registered'}
          </p>
          <p className="mt-1.5 text-sm text-slate-500">
            {hasActiveFilters
              ? 'No students matched your current search query or filter selection. Clear filters to view all records.'
              : 'Register the first student to begin managing institutional academic records.'}
          </p>
          <div className="mt-5 flex items-center justify-center gap-3">
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={onResetFilters}
                className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Clear All Filters
              </button>
            ) : (
              <button
                type="button"
                onClick={onAddNew}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-700 text-xs font-medium text-white hover:bg-blue-800"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Register First Student</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* High-Density Data Table */}
      {!error && data && data.items.length > 0 && (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-600">
                  <th className="py-2.5 px-5 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onSortChange('studentNumber')}
                      className="inline-flex items-center gap-1.5 hover:text-slate-900"
                    >
                      <span>Reg. Number</span>
                      {renderSortIcon('studentNumber')}
                    </button>
                  </th>
                  <th className="py-2.5 px-4 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onSortChange('name')}
                      className="inline-flex items-center gap-1.5 hover:text-slate-900"
                    >
                      <span>Full Name & Email</span>
                      {renderSortIcon('name')}
                    </button>
                  </th>
                  <th className="py-2.5 px-4 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onSortChange('gender')}
                      className="inline-flex items-center gap-1.5 hover:text-slate-900"
                    >
                      <span>Gender</span>
                      {renderSortIcon('gender')}
                    </button>
                  </th>
                  <th className="py-2.5 px-4 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onSortChange('program')}
                      className="inline-flex items-center gap-1.5 hover:text-slate-900"
                    >
                      <span>Course & Department</span>
                      {renderSortIcon('program')}
                    </button>
                  </th>
                  <th className="py-2.5 px-4 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onSortChange('yearOfStudy')}
                      className="inline-flex items-center gap-1.5 hover:text-slate-900"
                    >
                      <span>Year</span>
                      {renderSortIcon('yearOfStudy')}
                    </button>
                  </th>
                  <th className="py-2.5 px-4 whitespace-nowrap text-right">
                    <button
                      type="button"
                      onClick={() => onSortChange('gpa')}
                      className="inline-flex items-center gap-1.5 hover:text-slate-900 ml-auto"
                    >
                      <span>GPA</span>
                      {renderSortIcon('gpa')}
                    </button>
                  </th>
                  <th className="py-2.5 px-4 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onSortChange('status')}
                      className="inline-flex items-center gap-1.5 hover:text-slate-900"
                    >
                      <span>Status</span>
                      {renderSortIcon('status')}
                    </button>
                  </th>
                  <th className="py-2.5 px-5 whitespace-nowrap text-right">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {data.items.map((student) => (
                  <tr
                    key={student.id}
                    className="hover:bg-slate-50/90 transition-colors"
                  >
                    <td className="py-2.5 px-5 font-mono text-xs font-medium text-slate-700 tabular-nums whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onViewStudent(student)}
                        className="hover:text-blue-700 hover:underline text-left"
                      >
                        {student.studentNumber}
                      </button>
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      <div className="font-medium text-slate-900">
                        {student.firstName} {student.lastName}
                      </div>
                      <div className="text-xs text-slate-500">
                        {student.email}
                      </div>
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-700 whitespace-nowrap">
                      {student.gender}
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      <div className="text-slate-900">{student.program}</div>
                      <div className="text-xs text-slate-500">
                        {student.department}
                      </div>
                    </td>
                    <td className="py-2.5 px-4 font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                      Year {student.yearOfStudy}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-xs font-medium text-slate-900 tabular-nums text-right whitespace-nowrap">
                      {student.gpa.toFixed(2)}
                    </td>
                    <td
                      className={`py-2.5 px-4 text-xs font-medium whitespace-nowrap ${statusTextClass(
                        student.status
                      )}`}
                    >
                      {student.status}
                    </td>
                    <td className="py-2.5 px-5 whitespace-nowrap text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onViewStudent(student)}
                          title="View student record"
                          aria-label={`View ${student.firstName} ${student.lastName}`}
                          className="p-1.5 rounded-md text-slate-500 hover:text-blue-700 hover:bg-blue-50 transition-colors"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onEditStudent(student)}
                          title="Edit student record"
                          aria-label={`Edit ${student.firstName} ${student.lastName}`}
                          className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteStudent(student)}
                          title="Delete student record"
                          aria-label={`Delete ${student.firstName} ${student.lastName}`}
                          className="p-1.5 rounded-md text-slate-500 hover:text-rose-700 hover:bg-rose-50 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          <div className="px-5 py-3.5 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4 bg-slate-50/40">
            <div className="flex items-center gap-3">
              <span className="text-xs text-slate-600 tabular-nums">
                Page {page} of {data.totalPages}
              </span>
              <select
                value={pageSize}
                onChange={(e) => onPageSizeChange(Number(e.target.value))}
                aria-label="Rows per page"
                className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700 focus:border-blue-600 focus:outline-none"
              >
                <option value={10}>10 per page</option>
                <option value={25}>25 per page</option>
                <option value={50}>50 per page</option>
              </select>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onPageChange(page - 1)}
                disabled={page <= 1}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Previous</span>
              </button>
              <button
                type="button"
                onClick={() => onPageChange(page + 1)}
                disabled={page >= data.totalPages}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
              >
                <span>Next</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
