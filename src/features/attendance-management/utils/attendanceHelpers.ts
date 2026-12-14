import type {
  ApiStaffAttendanceStatus,
  ApiStudentAttendanceStatus,
  NotifyParentsMode,
  StaffAttendanceRecordDTO,
  StudentAttendanceRecordDTO,
} from '@/api/services/attendanceService';
import type {
  AttendanceStats,
  AttendanceTab,
  AttendanceTarget,
  StaffDailyRowState,
  StaffDepartmentBreakdownItem,
  StaffSourceBreakdown,
  StudentDailyRowState,
  UiAttStatus,
} from '../types';

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentYearMonth(): string {
  return getTodayIsoDate().slice(0, 7);
}

export function resolveAttendanceTarget(
  canViewStudents: boolean,
  canViewStaff: boolean,
  requested?: string | null,
): AttendanceTarget {
  const norm = String(requested || '').toLowerCase();
  if (norm === 'staff' && canViewStaff) return 'staff';
  if (norm === 'students' && canViewStudents) return 'students';
  if (canViewStudents) return 'students';
  if (canViewStaff) return 'staff';
  return 'students';
}

export function resolveAttendanceTab(requested?: string | null): AttendanceTab {
  const norm = String(requested || '').toLowerCase();
  if (norm === 'attendance') return 'attendance';
  if (norm === 'monthly') return 'monthly';
  if (norm === 'alerts' || norm === 'late') return 'alerts';
  return 'dashboard';
}

export function apiStudentStatusToUi(status?: string, isMarked?: boolean): UiAttStatus {
  if (!isMarked) return 'Not Marked';
  switch (String(status || '').toUpperCase()) {
    case 'PRESENT':
      return 'Present';
    case 'ABSENT':
      return 'Absent';
    case 'LATE':
      return 'Late';
    case 'HALF_DAY':
      return 'Half Day';
    default:
      return 'Present';
  }
}

export function uiStudentStatusToApi(status: UiAttStatus): ApiStudentAttendanceStatus {
  switch (status) {
    case 'Absent':
      return 'ABSENT';
    case 'Late':
      return 'LATE';
    case 'Half Day':
    case 'Leave':
      return 'HALF_DAY';
    default:
      return 'PRESENT';
  }
}

export function apiStaffStatusToUi(status?: string, isMarked?: boolean): UiAttStatus {
  if (!isMarked) return 'Not Marked';
  switch (String(status || '').toUpperCase()) {
    case 'PRESENT':
      return 'Present';
    case 'ABSENT':
      return 'Absent';
    case 'HALF_DAY':
      return 'Half Day';
    case 'ON_LEAVE':
    case 'LEAVE':
      return 'Leave';
    default:
      return 'Not Marked';
  }
}

export function uiStaffStatusToApi(status: UiAttStatus): ApiStaffAttendanceStatus {
  switch (status) {
    case 'Absent':
      return 'ABSENT';
    case 'Half Day':
      return 'HALF_DAY';
    case 'Leave':
      return 'ON_LEAVE';
    default:
      return 'PRESENT';
  }
}

export function mapStudentRecordsToRows(
  records: StudentAttendanceRecordDTO[],
  isMarked: boolean,
): StudentDailyRowState[] {
  return records.map((r) => ({
    id: r.studentId,
    studentId: r.studentId,
    name: r.name || 'Student',
    rollNo: r.rollNo || '',
    status: apiStudentStatusToUi(r.status, isMarked),
    remark: r.remark || '',
    markedBy: r.markedBy || null,
    markedAt: r.markedAt || null,
  }));
}

export function mapStaffRecordsToRows(
  records: StaffAttendanceRecordDTO[],
  isMarked: boolean,
): StaffDailyRowState[] {
  return records.map((r) => ({
    id: r.staffId,
    staffId: r.staffId,
    empCode: r.employeeCode || r.staffId,
    name: r.name || 'Staff',
    department: r.department || 'Unassigned',
    designation: r.designation || 'Staff',
    status: apiStaffStatusToUi(r.status, isMarked),
    checkIn: r.checkIn || '',
    checkOut: r.checkOut || '',
    remark: r.remark || '',
    source: r.source ?? null,
    markedBy: r.markedBy || null,
    markedAt: r.markedAt || null,
  }));
}

/**
 * Computes corrected attendance rate:
 * - Students: (Present + Late + 0.5 * HalfDay) / MarkedTotal
 * - Staff: (Present + 0.5 * HalfDay) / MarkedTotal (ON_LEAVE excluded from Present)
 */
export function computeAttendanceStats(
  target: AttendanceTarget,
  rows: Array<{ status: UiAttStatus }>,
): AttendanceStats {
  const total = rows.length;
  let present = 0;
  let absent = 0;
  let late = 0;
  let halfDay = 0;
  let onLeave = 0;
  let notMarked = 0;

  for (const r of rows) {
    switch (r.status) {
      case 'Present':
        present++;
        break;
      case 'Absent':
        absent++;
        break;
      case 'Late':
        late++;
        break;
      case 'Half Day':
        halfDay++;
        break;
      case 'Leave':
        onLeave++;
        break;
      case 'Not Marked':
      default:
        notMarked++;
        break;
    }
  }

  const markedTotal = Math.max(0, total - notMarked);
  const effectivePresent =
    target === 'students'
      ? present + late + 0.5 * halfDay
      : present + 0.5 * halfDay;
  const rate =
    markedTotal > 0
      ? Number(Math.min(100, (effectivePresent / markedTotal) * 100).toFixed(1))
      : 0;

  const secondaryExceptionCount =
    target === 'students' ? late + halfDay : onLeave + halfDay;

  return {
    total,
    markedTotal,
    present,
    absent,
    late,
    halfDay,
    onLeave,
    secondaryExceptionCount,
    notMarked,
    rate,
    presentPct: total > 0 ? ((present / total) * 100).toFixed(1) : '0.0',
    absentPct: total > 0 ? ((absent / total) * 100).toFixed(1) : '0.0',
    secondaryPct: total > 0 ? ((secondaryExceptionCount / total) * 100).toFixed(1) : '0.0',
    notMarkedPct: total > 0 ? ((notMarked / total) * 100).toFixed(1) : '0.0',
  };
}

export function computeStaffDepartmentBreakdown(
  rows: StaffDailyRowState[],
): StaffDepartmentBreakdownItem[] {
  const map = new Map<string, StaffDailyRowState[]>();
  for (const r of rows) {
    const dept = (r.department || 'Unassigned').trim() || 'Unassigned';
    const list = map.get(dept) || [];
    list.push(r);
    map.set(dept, list);
  }

  return Array.from(map.entries())
    .map(([department, items]) => {
      const s = computeAttendanceStats('staff', items);
      return {
        department,
        total: s.total,
        present: s.present,
        absent: s.absent,
        onLeave: s.onLeave,
        halfDay: s.halfDay,
        notMarked: s.notMarked,
        rate: s.rate,
      };
    })
    .sort((a, b) => b.total - a.total || a.department.localeCompare(b.department));
}

export function computeStaffSourceBreakdown(
  rows: StaffDailyRowState[],
): StaffSourceBreakdown {
  const counts: StaffSourceBreakdown = {
    mobileGps: 0,
    manual: 0,
    web: 0,
    other: 0,
    unmarked: 0,
  };

  for (const r of rows) {
    if (r.status === 'Not Marked' || !r.source) {
      counts.unmarked++;
      continue;
    }
    const src = String(r.source).toUpperCase();
    if (src === 'MOBILE_GPS') counts.mobileGps++;
    else if (src === 'MANUAL') counts.manual++;
    else if (src === 'WEB') counts.web++;
    else counts.other++;
  }

  return counts;
}

export function getMonthPillMeta(
  status: string | undefined,
  target: AttendanceTarget,
): { code: string; label: string; className: string } {
  const up = String(status || '').toUpperCase();
  if (up === 'PRESENT') {
    return {
      code: 'P',
      label: 'Present',
      className: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    };
  }
  if (up === 'ABSENT') {
    return {
      code: 'A',
      label: 'Absent',
      className: 'bg-rose-100 text-rose-800 border-rose-200',
    };
  }
  if (up === 'LATE') {
    return {
      code: 'L',
      label: 'Late',
      className: 'bg-amber-100 text-amber-800 border-amber-200',
    };
  }
  if (up === 'HALF_DAY') {
    return {
      code: target === 'staff' ? 'HD' : 'H',
      label: 'Half Day',
      className: 'bg-sky-100 text-sky-800 border-sky-200',
    };
  }
  if (up === 'ON_LEAVE' || up === 'LEAVE') {
    return {
      code: 'LV',
      label: 'On Leave',
      className: 'bg-indigo-100 text-indigo-800 border-indigo-200',
    };
  }
  return {
    code: '·',
    label: 'Not Marked',
    className: 'bg-slate-50 text-slate-300 border-slate-100',
  };
}

export function isWeekendIsoDate(dateIso: string): boolean {
  const d = new Date(`${dateIso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return false;
  const day = d.getDay();
  return day === 0; // Sunday
}

export function formatMarkedTimestamp(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function getStatusBadgeClasses(status: UiAttStatus): string {
  switch (status) {
    case 'Present':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'Absent':
      return 'bg-rose-50 text-rose-700 border-rose-200';
    case 'Late':
      return 'bg-amber-50 text-amber-700 border-amber-200';
    case 'Half Day':
      return 'bg-sky-50 text-sky-700 border-sky-200';
    case 'Leave':
      return 'bg-indigo-50 text-indigo-700 border-indigo-200';
    case 'Not Marked':
    default:
      return 'bg-slate-100 text-slate-600 border-slate-200';
  }
}

export const NOTIFY_PARENTS_MODE_OPTIONS: Array<{
  value: NotifyParentsMode;
  label: string;
}> = [
  { value: 'EXCEPTIONS', label: 'Exceptions (Absent / Late / Half-Day)' },
  { value: 'ALL', label: 'All Marked Students' },
  { value: 'ABSENT_ONLY', label: 'Absent Only' },
  { value: 'NONE', label: 'Off (No Parent Alerts)' },
];

export async function captureCurrentBrowserPosition(
  timeoutMs = 8000,
): Promise<{ lat: number; lng: number }> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    throw new Error('Browser geolocation is unavailable on this device.');
  }
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          lat: Number(pos.coords.latitude),
          lng: Number(pos.coords.longitude),
        });
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          reject(new Error('Location permission denied. Enable GPS access to punch in/out on campus.'));
        } else if (err.code === err.TIMEOUT) {
          reject(new Error('Location lookup timed out. Please retry in an open area.'));
        } else {
          reject(new Error(err.message || 'Unable to acquire device GPS coordinates.'));
        }
      },
      {
        enableHighAccuracy: true,
        timeout: timeoutMs,
        maximumAge: 15_000,
      },
    );
  });
}
