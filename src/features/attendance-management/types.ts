import type {
  ApiStaffAttendanceStatus,
  ApiStudentAttendanceStatus,
  NotifyParentsMode,
  StaffAttendanceSource,
} from '@/api/services/attendanceService';

export type AttendanceTarget = 'students' | 'staff';
export type AttendanceTab = 'dashboard' | 'attendance' | 'monthly' | 'alerts';

export type UiAttStatus =
  | 'Present'
  | 'Absent'
  | 'Late'
  | 'Half Day'
  | 'Leave'
  | 'Not Marked';

export interface StudentDailyRowState {
  id: string;
  studentId: string;
  name: string;
  rollNo: string;
  status: UiAttStatus;
  remark: string;
  markedBy: string | null;
  markedAt: string | null;
}

export interface StaffDailyRowState {
  id: string;
  staffId: string;
  empCode: string;
  name: string;
  department: string;
  designation: string;
  status: UiAttStatus;
  checkIn: string;
  checkOut: string;
  remark: string;
  source: StaffAttendanceSource | null;
  markedBy: string | null;
  markedAt: string | null;
}

export interface AttendanceStats {
  total: number;
  markedTotal: number;
  present: number;
  absent: number;
  late: number;
  halfDay: number;
  onLeave: number;
  secondaryExceptionCount: number; // Late + HalfDay for students; OnLeave + HalfDay for staff
  notMarked: number;
  rate: number;
  presentPct: string;
  absentPct: string;
  secondaryPct: string;
  notMarkedPct: string;
}

export interface StaffDepartmentBreakdownItem {
  department: string;
  total: number;
  present: number;
  absent: number;
  onLeave: number;
  halfDay: number;
  notMarked: number;
  rate: number;
}

export interface StaffSourceBreakdown {
  mobileGps: number;
  manual: number;
  web: number;
  other: number;
  unmarked: number;
}

export interface StudentDailyExceptionRow {
  id: string;
  studentId: string;
  rollNo: string;
  name: string;
  classId?: string;
  sectionId?: string;
  className?: string;
  sectionName?: string;
  status: UiAttStatus;
  remark: string;
  markedAt: string | null;
}

export interface AttendanceExportSchoolInfo {
  name: string;
  slug?: string;
}

export type {
  ApiStaffAttendanceStatus,
  ApiStudentAttendanceStatus,
  NotifyParentsMode,
  StaffAttendanceSource,
};
