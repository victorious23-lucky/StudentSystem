import { Pencil, Trash2, X } from 'lucide-react';
import { findSchoolByDepartment } from '../data/ueabCourses';
import type { Student } from '../types/student';

interface StudentDetailDrawerProps {
  student: Student | null;
  onClose: () => void;
  onEdit: (student: Student) => void;
  onDelete: (student: Student) => void;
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

export function StudentDetailDrawer({
  student,
  onClose,
  onEdit,
  onDelete,
}: StudentDetailDrawerProps) {
  if (!student) return null;

  const initials =
    `${student.firstName.charAt(0)}${student.lastName.charAt(0)}`.toUpperCase();
  const schoolName =
    student.school || findSchoolByDepartment(student.department) || 'University of Eastern Africa, Baraton';

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-slate-900/40"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drawer-student-name"
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <div className="relative z-50 w-full max-w-lg bg-white border-l border-slate-200 h-full flex flex-col shadow-xl">
        {/* Drawer Header */}
        <div className="px-6 py-5 border-b border-slate-200 flex items-start justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-lg bg-slate-900 text-white font-display font-semibold text-sm flex items-center justify-center shrink-0">
              {initials}
            </div>
            <div className="min-w-0">
              <h2
                id="drawer-student-name"
                className="font-display text-lg font-semibold text-slate-900 truncate"
              >
                {student.firstName} {student.lastName}
              </h2>
              <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5">
                <span className="font-mono text-slate-700 tabular-nums">
                  {student.studentNumber}
                </span>
                <span aria-hidden="true">·</span>
                <span className={`font-medium ${statusTextClass(student.status)}`}>
                  {student.status}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close student profile"
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
          <div>
            <h3 className="text-xs font-medium text-slate-500 pb-2 border-b border-slate-100 mb-3">
              Academic Placement
            </h3>
            <dl className="grid grid-cols-2 gap-4 text-sm">
              <div className="col-span-2">
                <dt className="text-xs text-slate-500">School</dt>
                <dd className="mt-0.5 font-medium text-slate-900">
                  {schoolName}
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-xs text-slate-500">Department</dt>
                <dd className="mt-0.5 font-medium text-slate-900">
                  {student.department}
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-xs text-slate-500">Course / Major Programme</dt>
                <dd className="mt-0.5 font-medium text-slate-900">
                  {student.program}
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-xs text-slate-500">Minor Area</dt>
                <dd className="mt-0.5 text-slate-800">
                  {student.minor || 'None declared'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Year of Study</dt>
                <dd className="mt-0.5 font-mono text-slate-900 tabular-nums">
                  Year {student.yearOfStudy}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Cumulative GPA</dt>
                <dd className="mt-0.5 font-mono font-medium text-slate-900 tabular-nums">
                  {student.gpa.toFixed(2)} / 4.00
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Enrollment Date</dt>
                <dd className="mt-0.5 font-mono text-xs text-slate-800 tabular-nums">
                  {student.enrollmentDate}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Standing</dt>
                <dd className={`mt-0.5 font-medium ${statusTextClass(student.status)}`}>
                  {student.status}
                </dd>
              </div>
            </dl>
          </div>

          <div>
            <h3 className="text-xs font-medium text-slate-500 pb-2 border-b border-slate-100 mb-3">
              Personal & Contact Details
            </h3>
            <dl className="grid grid-cols-2 gap-4 text-sm">
              <div className="col-span-2">
                <dt className="text-xs text-slate-500">Institutional Email</dt>
                <dd className="mt-0.5 text-slate-900">{student.email}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Phone Number</dt>
                <dd className="mt-0.5 font-mono text-xs text-slate-800 tabular-nums">
                  {student.phone}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Date of Birth</dt>
                <dd className="mt-0.5 font-mono text-xs text-slate-800 tabular-nums">
                  {student.dateOfBirth}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Gender</dt>
                <dd className="mt-0.5 text-slate-900">{student.gender}</dd>
              </div>
              <div className="col-span-2">
                <dt className="text-xs text-slate-500">Residential Address</dt>
                <dd className="mt-0.5 text-slate-900">
                  {student.address || 'Not recorded'}
                </dd>
              </div>
            </dl>
          </div>

          <div>
            <h3 className="text-xs font-medium text-slate-500 pb-2 border-b border-slate-100 mb-3">
              Guardian & Registrar Remarks
            </h3>
            <dl className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <dt className="text-xs text-slate-500">Guardian Name</dt>
                <dd className="mt-0.5 text-slate-900">
                  {student.guardianName || 'Not recorded'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Guardian Phone</dt>
                <dd className="mt-0.5 font-mono text-xs text-slate-800 tabular-nums">
                  {student.guardianPhone || 'Not recorded'}
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-xs text-slate-500">Notes</dt>
                <dd className="mt-1 text-slate-700 leading-relaxed">
                  {student.notes || 'No administrative remarks recorded.'}
                </dd>
              </div>
            </dl>
          </div>

          <div className="pt-2 border-t border-slate-100 text-xs text-slate-400 tabular-nums">
            Last updated {new Date(student.updatedAt).toLocaleDateString()}
          </div>
        </div>

        {/* Drawer Footer Actions */}
        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onDelete(student)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-rose-200 bg-white text-xs font-medium text-rose-700 hover:bg-rose-50 transition-colors whitespace-nowrap"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Delete Record</span>
          </button>

          <button
            type="button"
            onClick={() => onEdit(student)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-700 text-xs font-medium text-white hover:bg-blue-800 transition-colors whitespace-nowrap"
          >
            <Pencil className="w-3.5 h-3.5" />
            <span>Edit Details</span>
          </button>
        </div>
      </div>
    </div>
  );
}
