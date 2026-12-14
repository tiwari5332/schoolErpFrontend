import React, { useMemo, useState } from 'react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useDebounce } from '@/shared/hooks/useDebounce';
import { ExportMenu } from '@/core/export/ExportMenu';
import type { ExportReportOptions } from '@/core/export/exportService';
import type {
  StaffMonthlyAttendanceDTO,
  StudentMonthlyAttendanceDTO,
} from '@/api/services/attendanceService';
import { CalendarDays, Loader2, Search, ShieldAlert } from 'lucide-react';
import type { AttendanceExportSchoolInfo, AttendanceTarget } from '../types';
import { getMonthPillMeta, isWeekendIsoDate } from '../utils/attendanceHelpers';

interface MonthlyRegisterTabProps {
  target: AttendanceTarget;
  selectedMonth: string;
  onMonthChange: (month: string) => void;
  activeClassLabel: string;
  selectedDepartment: string;
  departments: string[];
  onDepartmentChange: (dept: string) => void;
  searchTerm: string;
  onSearchChange: (val: string) => void;
  isLoading: boolean;
  studentMonthly?: StudentMonthlyAttendanceDTO;
  staffMonthly?: StaffMonthlyAttendanceDTO;
  schoolInfo: AttendanceExportSchoolInfo;
  generatedBy: string;
}

export function MonthlyRegisterTab({
  target,
  selectedMonth,
  onMonthChange,
  activeClassLabel,
  selectedDepartment,
  departments,
  onDepartmentChange,
  searchTerm,
  onSearchChange,
  isLoading,
  studentMonthly,
  staffMonthly,
  schoolInfo,
  generatedBy,
}: MonthlyRegisterTabProps) {
  const [atRiskOnly, setAtRiskOnly] = useState(false);
  const debouncedSearch = useDebounce(searchTerm, 200);

  const studentDays = useMemo(() => studentMonthly?.days || [], [studentMonthly]);
  const studentHolidaySet = useMemo(
    () => new Set(studentMonthly?.holidayDates || []),
    [studentMonthly],
  );

  const staffDays = useMemo(() => staffMonthly?.days || [], [staffMonthly]);
  const staffHolidaySet = useMemo(
    () => new Set(staffMonthly?.holidayDates || []),
    [staffMonthly],
  );

  const filteredStudents = useMemo(() => {
    const list = studentMonthly?.students || [];
    const q = debouncedSearch.trim().toLowerCase();
    return list.filter((s) => {
      if (atRiskOnly && !(s.totalMarked > 0 && s.percent < 75)) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.rollNo.toLowerCase().includes(q) ||
        s.admissionNo.toLowerCase().includes(q)
      );
    });
  }, [studentMonthly, debouncedSearch, atRiskOnly]);

  const filteredStaff = useMemo(() => {
    const list = staffMonthly?.staff || [];
    const q = debouncedSearch.trim().toLowerCase();
    return list.filter((s) => {
      if (selectedDepartment !== 'all' && s.department !== selectedDepartment) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.employeeCode.toLowerCase().includes(q) ||
        s.department.toLowerCase().includes(q) ||
        s.designation.toLowerCase().includes(q)
      );
    });
  }, [staffMonthly, selectedDepartment, debouncedSearch]);

  const derivedDepartments = useMemo(() => {
    const set = new Set(departments);
    for (const row of staffMonthly?.staff || []) {
      if (row.department) set.add(row.department);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [departments, staffMonthly]);

  const getExportOptions = (): Omit<ExportReportOptions, 'format'> => {
    if (target === 'students') {
      const days = studentDays;
      return {
        title: `Student Monthly Attendance Register (${selectedMonth})`,
        reportKey: `student_monthly_register_${selectedMonth}`,
        filtersApplied: {
          Month: selectedMonth,
          Section: activeClassLabel || 'All',
          Filter: atRiskOnly ? '< 75% At Risk' : 'All Students',
        },
        columns: [
          { header: 'Roll No', key: 'rollNo', width: 9 },
          { header: 'Student Name', key: 'name', width: 22 },
          ...days.map((d) => ({ header: d.slice(-2), key: `d_${d}`, width: 5, align: 'center' as const })),
          { header: 'Present', key: 'presentCount', width: 9, type: 'number' as const },
          { header: 'Absent', key: 'absentCount', width: 9, type: 'number' as const },
          { header: 'Late', key: 'lateCount', width: 8, type: 'number' as const },
          { header: 'Half', key: 'halfDayCount', width: 8, type: 'number' as const },
          { header: '%', key: 'percent', width: 8 },
        ],
        rows: filteredStudents.map((row) => {
          const dayCols: Record<string, string> = {};
          for (const d of days) {
            dayCols[`d_${d}`] = getMonthPillMeta(row.marks?.[d], 'students').code;
          }
          return {
            rollNo: row.rollNo || '—',
            name: row.name,
            ...dayCols,
            presentCount: row.presentCount,
            absentCount: row.absentCount,
            lateCount: row.lateCount,
            halfDayCount: row.halfDayCount,
            percent: `${row.percent}%`,
          };
        }),
        school: schoolInfo,
        generatedBy,
      };
    }

    const days = staffDays;
    return {
      title: `Staff Monthly Attendance Register (${selectedMonth})`,
      reportKey: `staff_monthly_register_${selectedMonth}`,
      filtersApplied: {
        Month: selectedMonth,
        Department: selectedDepartment === 'all' ? 'All Departments' : selectedDepartment,
      },
      columns: [
        { header: 'Emp Code', key: 'employeeCode', width: 12 },
        { header: 'Staff Name', key: 'name', width: 22 },
        { header: 'Department', key: 'department', width: 16 },
        ...days.map((d) => ({ header: d.slice(-2), key: `d_${d}`, width: 5, align: 'center' as const })),
        { header: 'Present', key: 'presentCount', width: 9, type: 'number' as const },
        { header: 'Leave', key: 'leaveCount', width: 9, type: 'number' as const },
        { header: 'Absent', key: 'absentCount', width: 9, type: 'number' as const },
        { header: '%', key: 'percent', width: 8 },
      ],
      rows: filteredStaff.map((row) => {
        const dayCols: Record<string, string> = {};
        for (const d of days) {
          dayCols[`d_${d}`] = getMonthPillMeta(row.marks?.[d], 'staff').code;
        }
        return {
          employeeCode: row.employeeCode || row.staffId,
          name: row.name,
          department: row.department || '—',
          ...dayCols,
          presentCount: row.presentCount,
          leaveCount: row.leaveCount,
          absentCount: row.absentCount,
          percent: `${row.percent}%`,
        };
      }),
      school: schoolInfo,
      generatedBy,
    };
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <Card className="border border-slate-200/80 shadow-sm rounded-2xl bg-white p-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-slate-400" />
              <Input
                type="month"
                value={selectedMonth}
                onChange={(e) => onMonthChange(e.target.value)}
                className="h-9 w-[155px] rounded-xl text-xs border-slate-200"
              />
            </div>

            {target === 'staff' && (
              <Select value={selectedDepartment} onValueChange={onDepartmentChange}>
                <SelectTrigger className="h-9 w-[170px] rounded-xl text-xs border-slate-200">
                  <SelectValue placeholder="All Departments" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Departments</SelectItem>
                  {derivedDepartments.map((d) => (
                    <SelectItem key={d} value={d}>
                      {d}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

            <div className="relative w-56">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                placeholder={
                  target === 'students'
                    ? 'Search name, roll or adm no...'
                    : 'Search name, code, dept...'
                }
                value={searchTerm}
                onChange={(e) => onSearchChange(e.target.value)}
                className="pl-9 rounded-xl h-9 text-xs"
              />
            </div>

            {target === 'students' && (
              <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer select-none px-2.5 py-1.5 rounded-xl bg-rose-50/70 border border-rose-200/80">
                <Switch checked={atRiskOnly} onCheckedChange={setAtRiskOnly} />
                <ShieldAlert className="h-3.5 w-3.5 text-rose-600" />
                <span>&lt; 75% At Risk Only</span>
              </label>
            )}
          </div>

          <div className="flex items-center justify-between lg:justify-end gap-3">
            <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
              <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200">
                P = Present
              </Badge>
              <Badge variant="outline" className="bg-rose-50 text-rose-700 border-rose-200">
                A = Absent
              </Badge>
              {target === 'students' ? (
                <>
                  <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200">
                    L = Late
                  </Badge>
                  <Badge variant="outline" className="bg-sky-50 text-sky-700 border-sky-200">
                    H = Half Day
                  </Badge>
                </>
              ) : (
                <>
                  <Badge variant="outline" className="bg-sky-50 text-sky-700 border-sky-200">
                    HD = Half Day
                  </Badge>
                  <Badge variant="outline" className="bg-indigo-50 text-indigo-700 border-indigo-200">
                    LV = Leave
                  </Badge>
                </>
              )}
              <Badge variant="outline" className="bg-amber-50/70 text-amber-800 border-amber-200">
                Shaded = Holiday/Sun
              </Badge>
            </div>
            <ExportMenu getExportOptions={getExportOptions} />
          </div>
        </div>
      </Card>

      {/* Register Matrix */}
      <Card className="border border-slate-200/80 shadow-sm rounded-2xl bg-white overflow-hidden">
        {isLoading ? (
          <div className="py-12 text-center text-xs text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin inline mr-2 text-indigo-600" />
            Loading monthly register ({selectedMonth})...
          </div>
        ) : target === 'students' ? (
          filteredStudents.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400">
              No student monthly records found for {selectedMonth}.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="sticky left-0 z-20 bg-slate-50 py-2.5 px-3 text-left font-semibold w-[74px] min-w-[74px]">
                      Roll No
                    </th>
                    <th className="sticky left-[74px] z-20 bg-slate-50 py-2.5 px-3 text-left font-semibold min-w-[175px] border-r border-slate-200">
                      Student Name
                    </th>
                    {studentDays.map((day) => {
                      const isSpecial = studentHolidaySet.has(day) || isWeekendIsoDate(day);
                      return (
                        <th
                          key={day}
                          title={studentHolidaySet.has(day) ? `${day} (Holiday)` : day}
                          className={`py-2 px-1 text-center font-mono text-[10px] min-w-[28px] ${
                            isSpecial ? 'bg-amber-50/90 text-amber-800' : ''
                          }`}
                        >
                          {day.slice(-2)}
                        </th>
                      );
                    })}
                    <th className="py-2.5 px-2.5 text-right font-semibold border-l border-slate-200">
                      Present
                    </th>
                    <th className="py-2.5 px-2.5 text-right font-semibold">Absent</th>
                    <th className="py-2.5 px-2.5 text-right font-semibold">Late</th>
                    <th className="py-2.5 px-2.5 text-right font-semibold">Half</th>
                    <th className="sticky right-0 z-20 bg-slate-50 py-2.5 px-3 text-right font-semibold border-l border-slate-200 min-w-[68px]">
                      %
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredStudents.map((row) => {
                    const isLow = row.totalMarked > 0 && row.percent < 75;
                    return (
                      <tr key={row.studentId} className="hover:bg-slate-50/70">
                        <td className="sticky left-0 z-10 bg-white py-2 px-3 font-mono text-slate-500 w-[74px] min-w-[74px]">
                          {row.rollNo || '—'}
                        </td>
                        <td className="sticky left-[74px] z-10 bg-white py-2 px-3 font-medium text-slate-800 min-w-[175px] border-r border-slate-200 whitespace-nowrap">
                          {row.name}
                        </td>
                        {studentDays.map((day) => {
                          const isSpecial = studentHolidaySet.has(day) || isWeekendIsoDate(day);
                          const pill = getMonthPillMeta(row.marks?.[day], 'students');
                          return (
                            <td
                              key={day}
                              className={`p-1 text-center ${isSpecial ? 'bg-amber-50/50' : ''}`}
                            >
                              <span
                                title={`${day}: ${pill.label}${studentHolidaySet.has(day) ? ' (Holiday)' : ''}`}
                                className={`inline-flex items-center justify-center h-5 w-5 rounded border text-[9px] font-bold ${pill.className}`}
                              >
                                {pill.code}
                              </span>
                            </td>
                          );
                        })}
                        <td className="py-2 px-2.5 text-right font-semibold text-emerald-700 border-l border-slate-200">
                          {row.presentCount}
                        </td>
                        <td className="py-2 px-2.5 text-right font-semibold text-rose-600">
                          {row.absentCount}
                        </td>
                        <td className="py-2 px-2.5 text-right text-amber-600">{row.lateCount}</td>
                        <td className="py-2 px-2.5 text-right text-sky-700">{row.halfDayCount}</td>
                        <td className="sticky right-0 z-10 bg-white py-2 px-3 text-right border-l border-slate-200">
                          <Badge
                            variant="outline"
                            className={
                              isLow
                                ? 'bg-rose-50 text-rose-700 border-rose-300 text-[10px] font-bold'
                                : 'bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px] font-bold'
                            }
                          >
                            {row.percent}%
                          </Badge>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        ) : filteredStaff.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-400">
            No staff monthly records found for {selectedMonth}.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="sticky left-0 z-20 bg-slate-50 py-2.5 px-3 text-left font-semibold w-[96px] min-w-[96px]">
                    Emp Code
                  </th>
                  <th className="sticky left-[96px] z-20 bg-slate-50 py-2.5 px-3 text-left font-semibold min-w-[165px]">
                    Staff Name
                  </th>
                  <th className="md:sticky md:left-[261px] z-20 bg-slate-50 py-2.5 px-3 text-left font-semibold min-w-[125px] border-r border-slate-200">
                    Department
                  </th>
                  {staffDays.map((day) => {
                    const isSpecial = staffHolidaySet.has(day) || isWeekendIsoDate(day);
                    return (
                      <th
                        key={day}
                        title={staffHolidaySet.has(day) ? `${day} (Holiday)` : day}
                        className={`py-2 px-1 text-center font-mono text-[10px] min-w-[28px] ${
                          isSpecial ? 'bg-amber-50/90 text-amber-800' : ''
                        }`}
                      >
                        {day.slice(-2)}
                      </th>
                    );
                  })}
                  <th className="py-2.5 px-2.5 text-right font-semibold border-l border-slate-200">
                    Present
                  </th>
                  <th className="py-2.5 px-2.5 text-right font-semibold">Leave</th>
                  <th className="py-2.5 px-2.5 text-right font-semibold">Absent</th>
                  <th className="sticky right-0 z-20 bg-slate-50 py-2.5 px-3 text-right font-semibold border-l border-slate-200 min-w-[68px]">
                    %
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredStaff.map((row) => (
                  <tr key={row.staffId} className="hover:bg-slate-50/70">
                    <td className="sticky left-0 z-10 bg-white py-2 px-3 font-mono text-slate-500 w-[96px] min-w-[96px] whitespace-nowrap">
                      {row.employeeCode || row.staffId}
                    </td>
                    <td className="sticky left-[96px] z-10 bg-white py-2 px-3 font-medium text-slate-800 min-w-[165px] whitespace-nowrap">
                      {row.name}
                    </td>
                    <td className="md:sticky md:left-[261px] z-10 bg-white py-2 px-3 text-slate-600 min-w-[125px] border-r border-slate-200 whitespace-nowrap">
                      {row.department || '—'}
                    </td>
                    {staffDays.map((day) => {
                      const isSpecial = staffHolidaySet.has(day) || isWeekendIsoDate(day);
                      const pill = getMonthPillMeta(row.marks?.[day], 'staff');
                      return (
                        <td
                          key={day}
                          className={`p-1 text-center ${isSpecial ? 'bg-amber-50/50' : ''}`}
                        >
                          <span
                            title={`${day}: ${pill.label}${staffHolidaySet.has(day) ? ' (Holiday)' : ''}`}
                            className={`inline-flex items-center justify-center h-5 w-5 rounded border text-[9px] font-bold ${pill.className}`}
                          >
                            {pill.code}
                          </span>
                        </td>
                      );
                    })}
                    <td className="py-2 px-2.5 text-right font-semibold text-emerald-700 border-l border-slate-200">
                      {row.presentCount}
                    </td>
                    <td className="py-2 px-2.5 text-right text-indigo-700">{row.leaveCount}</td>
                    <td className="py-2 px-2.5 text-right font-semibold text-rose-600">
                      {row.absentCount}
                    </td>
                    <td className="sticky right-0 z-10 bg-white py-2 px-3 text-right border-l border-slate-200">
                      <Badge
                        variant="outline"
                        className={
                          row.totalMarked > 0 && row.percent < 75
                            ? 'bg-rose-50 text-rose-700 border-rose-300 text-[10px] font-bold'
                            : 'bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px] font-bold'
                        }
                      >
                        {row.percent}%
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
