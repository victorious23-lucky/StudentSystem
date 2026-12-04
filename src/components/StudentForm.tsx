import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ALL_UEAB_MINORS,
  UEAB_SCHOOLS,
  findSchoolByDepartment,
} from '../data/ueabCourses';
import type {
  GenderOption,
  Student,
  StudentFormData,
  StudentStatus,
} from '../types/student';

interface StudentFormProps {
  mode: 'create' | 'edit';
  initialData?: Student | null;
  prefillAcademic?: {
    school: string;
    department: string;
    program: string;
  } | null;
  suggestedStudentNumber?: string;
  submitting: boolean;
  serverError: string | null;
  onSubmit: (data: StudentFormData) => void;
  onCancel?: () => void;
}

function buildInitialState(
  mode: 'create' | 'edit',
  initialData?: Student | null,
  suggestedStudentNumber?: string,
  prefillAcademic?: {
    school: string;
    department: string;
    program: string;
  } | null
): StudentFormData {
  if (mode === 'edit' && initialData) {
    return {
      studentNumber: initialData.studentNumber,
      firstName: initialData.firstName,
      lastName: initialData.lastName,
      email: initialData.email,
      phone: initialData.phone,
      dateOfBirth: initialData.dateOfBirth,
      gender: initialData.gender,
      school:
        initialData.school ||
        findSchoolByDepartment(initialData.department) ||
        UEAB_SCHOOLS[0].name,
      department: initialData.department,
      program: initialData.program,
      minor: initialData.minor || '',
      yearOfStudy: initialData.yearOfStudy,
      gpa: initialData.gpa,
      status: initialData.status,
      enrollmentDate: initialData.enrollmentDate,
      guardianName: initialData.guardianName,
      guardianPhone: initialData.guardianPhone,
      address: initialData.address,
      notes: initialData.notes,
    };
  }
  const today = new Date().toISOString().slice(0, 10);
  const defaultSchool = prefillAcademic?.school || UEAB_SCHOOLS[0].name;
  const defaultDepartment =
    prefillAcademic?.department ||
    UEAB_SCHOOLS[0].departments[1].name;
  const defaultProgram =
    prefillAcademic?.program ||
    UEAB_SCHOOLS[0].departments[1].majors[1];

  return {
    studentNumber: suggestedStudentNumber || 'UEAB-2026-0113',
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    dateOfBirth: '2005-01-15',
    gender: 'Female',
    school: defaultSchool,
    department: defaultDepartment,
    program: defaultProgram,
    minor: '',
    yearOfStudy: 1,
    gpa: 3.5,
    status: 'Active',
    enrollmentDate: today,
    guardianName: '',
    guardianPhone: '',
    address: '',
    notes: '',
  };
}

export function StudentForm({
  mode,
  initialData,
  prefillAcademic,
  suggestedStudentNumber,
  submitting,
  serverError,
  onSubmit,
  onCancel,
}: StudentFormProps) {
  const [form, setForm] = useState<StudentFormData>(() =>
    buildInitialState(mode, initialData, suggestedStudentNumber, prefillAcademic)
  );

  useEffect(() => {
    if (mode === 'create' && suggestedStudentNumber) {
      setForm((prev) =>
        prev.studentNumber === 'UEAB-2026-0113' || prev.studentNumber === ''
          ? { ...prev, studentNumber: suggestedStudentNumber }
          : prev
      );
    }
  }, [mode, suggestedStudentNumber]);

  useEffect(() => {
    if (mode === 'create' && prefillAcademic) {
      setForm((prev) => ({
        ...prev,
        school: prefillAcademic.school,
        department: prefillAcademic.department,
        program: prefillAcademic.program,
      }));
    }
  }, [mode, prefillAcademic]);

  useEffect(() => {
    if (mode === 'edit' && initialData) {
      setForm(buildInitialState('edit', initialData));
    }
  }, [mode, initialData]);

  const selectedSchoolObj = useMemo(
    () =>
      UEAB_SCHOOLS.find((s) => s.name === form.school) ?? UEAB_SCHOOLS[0],
    [form.school]
  );

  const departmentsForSchool = useMemo(() => {
    const depts = selectedSchoolObj.departments;
    if (form.department && !depts.some((d) => d.name === form.department)) {
      return [...depts, { name: form.department, majors: [], minors: [] }];
    }
    return depts;
  }, [selectedSchoolObj, form.department]);

  const selectedDepartmentObj = useMemo(
    () =>
      departmentsForSchool.find((d) => d.name === form.department) ??
      departmentsForSchool[0],
    [departmentsForSchool, form.department]
  );

  const majorsForDepartment = useMemo(() => {
    const majors = selectedDepartmentObj?.majors ?? [];
    if (form.program && !majors.includes(form.program)) {
      return [...majors, form.program];
    }
    return majors;
  }, [selectedDepartmentObj, form.program]);

  function handleSchoolChange(nextSchool: string) {
    const schoolObj = UEAB_SCHOOLS.find((s) => s.name === nextSchool);
    if (!schoolObj) {
      setForm((prev) => ({ ...prev, school: nextSchool }));
      return;
    }
    const firstDept = schoolObj.departments[0];
    const firstMajor = firstDept?.majors[0] ?? '';
    setForm((prev) => ({
      ...prev,
      school: schoolObj.name,
      department: firstDept?.name ?? prev.department,
      program: firstMajor,
    }));
  }

  function handleDepartmentChange(nextDept: string) {
    const deptObj = departmentsForSchool.find((d) => d.name === nextDept);
    const firstMajor = deptObj?.majors[0] ?? '';
    setForm((prev) => ({
      ...prev,
      department: nextDept,
      program: firstMajor || prev.program,
    }));
  }

  function updateField<K extends keyof StudentFormData>(
    key: K,
    value: StudentFormData[K]
  ) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    onSubmit(form);
  }

  const inputClass =
    'w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20';
  const labelClass = 'block text-xs font-medium text-slate-700 mb-1.5';

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      {serverError && (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          {serverError}
        </div>
      )}

      {/* Section 1: Student Identity & Contact */}
      <div>
        <div className="pb-3 border-b border-slate-200 mb-4">
          <h3 className="font-display text-sm font-semibold text-slate-900">
            01. Identity & Contact Information
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Unique registration number, personal demographics, and student contact details
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label htmlFor="stu-number" className={labelClass}>
              Registration Number *
            </label>
            <input
              id="stu-number"
              type="text"
              required
              value={form.studentNumber}
              onChange={(e) =>
                updateField('studentNumber', e.target.value.toUpperCase())
              }
              placeholder="UEAB-2026-0113"
              className={`${inputClass} font-mono uppercase`}
            />
          </div>

          <div>
            <label htmlFor="stu-first-name" className={labelClass}>
              First Name *
            </label>
            <input
              id="stu-first-name"
              type="text"
              required
              value={form.firstName}
              onChange={(e) => updateField('firstName', e.target.value)}
              placeholder="e.g. Faith"
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="stu-last-name" className={labelClass}>
              Last Name *
            </label>
            <input
              id="stu-last-name"
              type="text"
              required
              value={form.lastName}
              onChange={(e) => updateField('lastName', e.target.value)}
              placeholder="e.g. Chebet"
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="stu-email" className={labelClass}>
              Email Address *
            </label>
            <input
              id="stu-email"
              type="email"
              required
              value={form.email}
              onChange={(e) => updateField('email', e.target.value)}
              placeholder="student@ueab.ac.ke"
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="stu-phone" className={labelClass}>
              Phone Number *
            </label>
            <input
              id="stu-phone"
              type="tel"
              required
              value={form.phone}
              onChange={(e) => updateField('phone', e.target.value)}
              placeholder="+254 712 000 000"
              className={inputClass}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="stu-dob" className={labelClass}>
                Date of Birth *
              </label>
              <input
                id="stu-dob"
                type="date"
                required
                value={form.dateOfBirth}
                onChange={(e) => updateField('dateOfBirth', e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="stu-gender" className={labelClass}>
                Gender *
              </label>
              <select
                id="stu-gender"
                value={form.gender}
                onChange={(e) =>
                  updateField('gender', e.target.value as GenderOption)
                }
                className={inputClass}
              >
                <option value="Female">Female</option>
                <option value="Male">Male</option>
                <option value="Non-Binary">Non-Binary</option>
                <option value="Prefer not to say">Prefer not to say</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Section 2: Academic Enrollment (UEAB Schools, Departments, Majors & Minors) */}
      <div>
        <div className="pb-3 border-b border-slate-200 mb-4">
          <h3 className="font-display text-sm font-semibold text-slate-900">
            02. UEAB School, Department & Course Placement
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Select the student’s campus school, department, major programme, and optional minor area
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="stu-school" className={labelClass}>
              School *
            </label>
            <select
              id="stu-school"
              value={form.school || selectedSchoolObj.name}
              onChange={(e) => handleSchoolChange(e.target.value)}
              className={inputClass}
            >
              {UEAB_SCHOOLS.map((school) => (
                <option key={school.name} value={school.name}>
                  {school.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="stu-department" className={labelClass}>
              Department *
            </label>
            <select
              id="stu-department"
              value={form.department}
              onChange={(e) => handleDepartmentChange(e.target.value)}
              className={inputClass}
            >
              {departmentsForSchool.map((dept) => (
                <option key={dept.name} value={dept.name}>
                  {dept.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="stu-program" className={labelClass}>
              Course / Major Programme *
            </label>
            <select
              id="stu-program"
              required
              value={form.program}
              onChange={(e) => updateField('program', e.target.value)}
              className={inputClass}
            >
              {majorsForDepartment.map((course) => (
                <option key={course} value={course}>
                  {course}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="stu-minor" className={labelClass}>
              Minor Area (Optional)
            </label>
            <select
              id="stu-minor"
              value={form.minor || ''}
              onChange={(e) => updateField('minor', e.target.value)}
              className={inputClass}
            >
              <option value="">None / No Minor Declared</option>
              {selectedDepartmentObj && selectedDepartmentObj.minors.length > 0 && (
                <optgroup label={`Offered in ${selectedDepartmentObj.name}`}>
                  {selectedDepartmentObj.minors.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </optgroup>
              )}
              <optgroup label="All Campus Minors">
                {ALL_UEAB_MINORS.map((m) => (
                  <option key={`all-${m}`} value={m}>
                    {m}
                  </option>
                ))}
              </optgroup>
            </select>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label htmlFor="stu-status" className={labelClass}>
              Enrollment Status *
            </label>
            <select
              id="stu-status"
              value={form.status}
              onChange={(e) =>
                updateField('status', e.target.value as StudentStatus)
              }
              className={inputClass}
            >
              <option value="Active">Active</option>
              <option value="On Leave">On Leave</option>
              <option value="Graduated">Graduated</option>
              <option value="Withdrawn">Withdrawn</option>
            </select>
          </div>

          <div>
            <label htmlFor="stu-year" className={labelClass}>
              Year of Study *
            </label>
            <select
              id="stu-year"
              value={form.yearOfStudy}
              onChange={(e) => updateField('yearOfStudy', Number(e.target.value))}
              className={inputClass}
            >
              {[1, 2, 3, 4, 5, 6].map((y) => (
                <option key={y} value={y}>
                  Year {y}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="stu-gpa" className={labelClass}>
              Cumulative GPA (0.00 - 4.00) *
            </label>
            <input
              id="stu-gpa"
              type="number"
              required
              min={0}
              max={4}
              step={0.01}
              value={form.gpa}
              onChange={(e) => updateField('gpa', Number(e.target.value))}
              className={`${inputClass} font-mono tabular-nums`}
            />
          </div>

          <div>
            <label htmlFor="stu-enrollment-date" className={labelClass}>
              Enrollment Date *
            </label>
            <input
              id="stu-enrollment-date"
              type="date"
              required
              value={form.enrollmentDate}
              onChange={(e) => updateField('enrollmentDate', e.target.value)}
              className={inputClass}
            />
          </div>
        </div>
      </div>

      {/* Section 3: Guardian & Residential Details */}
      <div>
        <div className="pb-3 border-b border-slate-200 mb-4">
          <h3 className="font-display text-sm font-semibold text-slate-900">
            03. Guardian & Residential Record
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Emergency contact and administrative notes
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="stu-guardian-name" className={labelClass}>
              Guardian / Emergency Contact Name
            </label>
            <input
              id="stu-guardian-name"
              type="text"
              value={form.guardianName}
              onChange={(e) => updateField('guardianName', e.target.value)}
              placeholder="Full name"
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="stu-guardian-phone" className={labelClass}>
              Guardian Contact Phone
            </label>
            <input
              id="stu-guardian-phone"
              type="tel"
              value={form.guardianPhone}
              onChange={(e) => updateField('guardianPhone', e.target.value)}
              placeholder="+254 712 000 000"
              className={inputClass}
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="stu-address" className={labelClass}>
              Residential Address
            </label>
            <input
              id="stu-address"
              type="text"
              value={form.address}
              onChange={(e) => updateField('address', e.target.value)}
              placeholder="Residence hall or home address"
              className={inputClass}
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="stu-notes" className={labelClass}>
              Registrar Notes
            </label>
            <textarea
              id="stu-notes"
              rows={3}
              value={form.notes}
              onChange={(e) => updateField('notes', e.target.value)}
              placeholder="Academic honors, transfer credits, or administrative remarks..."
              className={inputClass}
            />
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            className="px-4 py-2 rounded-lg border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={submitting}
          className="px-5 py-2 rounded-lg bg-blue-700 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-60 transition-colors whitespace-nowrap"
        >
          {submitting
            ? mode === 'create'
              ? 'Registering Student...'
              : 'Saving Changes...'
            : mode === 'create'
              ? 'Register Student'
              : 'Save Changes'}
        </button>
      </div>
    </form>
  );
}
