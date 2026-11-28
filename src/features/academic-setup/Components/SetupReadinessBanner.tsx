import React from 'react';
import { CheckCircle2, AlertCircle, Sparkles } from "lucide-react";
import { Department, ClassGroup, SetupSubject, GradeScale } from '../Constants';

interface SetupReadinessBannerProps {
  hasActiveSession: boolean;
  departments: Department[];
  classes: ClassGroup[];
  subjects: SetupSubject[];
  gradeScales: GradeScale[];
  onNavigateTab: (tab: string) => void;
}

export function SetupReadinessBanner({
  hasActiveSession,
  departments = [],
  classes = [],
  subjects = [],
  gradeScales = [],
  onNavigateTab,
}: SetupReadinessBannerProps) {
  const allSections = classes.flatMap(c => c.sections || []);
  const sectionsWithTeacher = allSections.filter(s => Boolean(s.classTeacherId || s.classTeacherName));

  const checks = [
    { id: 'sessions', label: '1. Active Session', done: hasActiveSession, tab: 'sessions' },
    { id: 'departments', label: '2. Departments', done: departments.length > 0, tab: 'departments' },
    { id: 'subjects', label: '3. Subjects Catalog', done: subjects.length > 0, tab: 'subjects' },
    { id: 'classes', label: '4. Classes & Sections', done: classes.length > 0 && allSections.length > 0, tab: 'classes' },
    { id: 'teachers', label: '5. Class Teachers', done: allSections.length > 0 && sectionsWithTeacher.length === allSections.length, tab: 'teacher-mapping' },
    { id: 'grading', label: '6. Grading Scale', done: gradeScales.length > 0, tab: 'grading' },
  ];

  const completedCount = checks.filter(c => c.done).length;
  const percent = Math.round((completedCount / checks.length) * 100);

  return (
    <div className="bg-gradient-to-r from-slate-50 via-indigo-50/40 to-cyan-50/40 border border-slate-200 rounded-xl p-4 shadow-sm">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-indigo-100 text-indigo-600 rounded-lg">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
              Academic Setup Readiness — {percent}% Complete
            </h4>
            <p className="text-[11px] text-slate-500">
              {completedCount === checks.length
                ? 'All foundational academic configurations are ready for attendance, exams, and fees.'
                : `${completedCount} of ${checks.length} core setup steps configured. Click any step to jump directly.`}
            </p>
          </div>
        </div>

        <div className="w-full md:w-48 h-2 bg-slate-200 rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-indigo-500 to-emerald-500 transition-all duration-500"
            style={{ width: `${percent}%` }}
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {checks.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onNavigateTab(item.tab)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors ${
              item.done
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                : 'bg-white text-amber-700 border-amber-200 hover:bg-amber-50'
            }`}
          >
            {item.done ? (
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
            ) : (
              <AlertCircle className="h-3.5 w-3.5 text-amber-500" />
            )}
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export default SetupReadinessBanner;

