import httpClient from '../httpClient';

export type ApiStudentAttendanceStatus = 'PRESENT' | 'ABSENT' | 'LATE' | 'HALF_DAY';
export type ApiStaffAttendanceStatus = 'PRESENT' | 'ABSENT' | 'HALF_DAY' | 'ON_LEAVE';
export type NotifyParentsMode = 'NONE' | 'ABSENT_ONLY' | 'EXCEPTIONS' | 'ALL';
export type StaffAttendanceSource = 'MANUAL' | 'MOBILE_GPS' | 'WEB' | string;

export interface StudentAttendanceRecordDTO {
  studentId: string;
  rollNo: string;
  name: string;
  status: ApiStudentAttendanceStatus;
  remark: string | null;
  markedBy: string | null;
  markedAt: string | null;
}

export interface StudentAttendanceSheetDTO {
  date: string;
  isHoliday: boolean;
  isMarked: boolean;
  records: StudentAttendanceRecordDTO[];
}

export interface MarkStudentAttendancePayload {
  classId: string;
  sectionId: string;
  date: string;
  records: Array<{
    studentId: string;
    status: ApiStudentAttendanceStatus;
    remark?: string | null;
  }>;
  notifyParentsMode?: NotifyParentsMode;
  notifyParentsOfAbsent?: boolean;
  notifyTeachers?: boolean;
}

export interface MarkStudentAttendanceResponseDTO {
  date: string;
  present: number;
  absent: number;
  late: number;
  halfDay: number;
  notified: number;
  teachersNotified: number;
  emailsDelivered: number;
}

export interface StudentSectionSummaryItemDTO {
  classId: string;
  sectionId: string;
  className: string;
  sectionName: string;
  label: string;
  total: number;
  present: number;
  late: number;
  halfDay: number;
  absent: number;
  unmarked: number;
  percent: number;
  isMarked: boolean;
  markedBy: string | null;
  markedByName: string | null;
  markedAt: string | null;
}

export interface StudentAttendanceSummaryDTO {
  date: string;
  isHoliday: boolean;
  classes: StudentSectionSummaryItemDTO[];
}

export interface StudentMonthlyRowDTO {
  studentId: string;
  rollNo: string;
  admissionNo: string;
  name: string;
  marks: Record<string, string>;
  presentCount: number;
  absentCount: number;
  lateCount: number;
  halfDayCount: number;
  totalMarked: number;
  percent: number;
}

export interface StudentMonthlyAttendanceDTO {
  month: string;
  days: string[];
  holidayDates: string[];
  students: StudentMonthlyRowDTO[];
}

export interface LowAttendanceQueryParams {
  threshold?: number;
  classId?: string;
  sectionId?: string;
  month?: string;
  page?: number;
  pageSize?: number;
}

export interface LowAttendanceStudentItemDTO {
  studentId: string;
  admissionNo: string;
  rollNo: string;
  name: string;
  classId: string;
  className: string;
  sectionId: string;
  sectionName: string;
  guardianPhone: string | null;
  guardianEmail: string | null;
  presentDays: number;
  absentDays: number;
  lateDays: number;
  halfDays: number;
  totalMarked: number;
  percent: number;
}

export interface LowAttendanceResponseDTO {
  threshold: number;
  month: string | null;
  totalAtRisk: number;
  page: number;
  pageSize: number;
  totalPages: number;
  items: LowAttendanceStudentItemDTO[];
}

export interface NotifyLowAttendancePayload {
  studentIds: string[];
  threshold?: number;
  customMessage?: string;
  notifyParents?: boolean;
  notifyClassTeacher?: boolean;
}

export interface NotifyLowAttendanceResponseDTO {
  threshold: number;
  studentsCount: number;
  parentsNotified: number;
  teachersNotified: number;
  notified: number;
}

export interface StaffAttendanceRecordDTO {
  staffId: string;
  employeeCode: string;
  name: string;
  department: string;
  designation: string;
  status: ApiStaffAttendanceStatus;
  checkIn: string | null;
  checkOut: string | null;
  remark: string | null;
  source: StaffAttendanceSource | null;
  markedBy: string | null;
  markedAt: string | null;
}

export interface StaffAttendanceSheetDTO {
  date: string;
  isHoliday: boolean;
  isMarked: boolean;
  records: StaffAttendanceRecordDTO[];
}

export interface MarkStaffAttendancePayload {
  date: string;
  notifyStaff?: boolean;
  records: Array<{
    staffId: string;
    status: ApiStaffAttendanceStatus;
    checkIn?: string | null;
    checkOut?: string | null;
    remark?: string | null;
    source?: string | null;
  }>;
}

export interface MarkStaffAttendanceResponseDTO {
  present: number;
  absent: number;
  leave: number;
  notified: number;
}

export interface StaffMonthlyRowDTO {
  staffId: string;
  employeeCode: string;
  name: string;
  department: string;
  designation: string;
  marks: Record<string, string>;
  presentCount: number;
  absentCount: number;
  leaveCount: number;
  halfDayCount: number;
  totalMarked: number;
  percent: number;
}

export interface StaffMonthlyAttendanceDTO {
  month: string;
  days: string[];
  holidayDates: string[];
  staff: StaffMonthlyRowDTO[];
}

export interface MyStaffAttendanceDTO {
  staffId: string;
  month: string;
  presentDays: number;
  leavesTaken: number;
  avgHours: string;
  onTimeRate: number;
  campusGeofence: {
    name: string;
    lat: number | null;
    lng: number | null;
    radiusMeters: number;
  };
  today: {
    date: string;
    punchedIn: boolean;
    punchInTime: string | null;
    punchOutTime: string | null;
    status: string;
  };
  logs: Array<{
    date: string;
    inTime: string;
    outTime: string;
    hours: string;
    mode: string;
    status: string;
  }>;
}

export interface StaffSelfCheckInPayload {
  action: 'CHECK_IN' | 'CHECK_OUT';
  lat?: number;
  lng?: number;
  distanceMeters?: number;
  inCampus?: boolean;
  mode?: string;
}

export interface StaffSelfCheckInResponseDTO {
  status: string;
  checkIn: string | null;
  checkOut: string | null;
  mode: string;
  date: string;
}

function unwrapPayload<T = any>(raw: any): T {
  if (raw && typeof raw === 'object' && 'data' in raw && raw.data !== undefined) {
    return raw.data as T;
  }
  return raw as T;
}

export function normalizeStudentSummaryItem(raw: any): StudentSectionSummaryItemDTO {
  const total = Number(raw?.total ?? raw?.totalStudents ?? 0) || 0;
  const present = Number(raw?.present ?? 0) || 0;
  const late = Number(raw?.late ?? 0) || 0;
  const halfDay = Number(raw?.halfDay ?? 0) || 0;
  const absent = Number(raw?.absent ?? 0) || 0;
  const isMarked = Boolean(raw?.isMarked ?? raw?.marked ?? false);
  const unmarked =
    raw?.unmarked !== undefined && raw?.unmarked !== null
      ? Number(raw.unmarked) || 0
      : Math.max(0, total - (present + late + halfDay + absent));

  // Prefer explicit className / sectionName returned by backend; never corrupt hyphenated class names.
  const className = String(raw?.className ?? '').trim();
  const sectionName = String(raw?.sectionName ?? '').trim();
  const label = String(
    raw?.label || (className && sectionName ? `${className}-${sectionName}` : className || sectionName),
  );

  let fallbackClass = className;
  let fallbackSection = sectionName;
  if (!fallbackClass && label) {
    const lastHyphen = label.lastIndexOf('-');
    if (lastHyphen > 0) {
      fallbackClass = label.slice(0, lastHyphen).trim();
      fallbackSection = fallbackSection || label.slice(lastHyphen + 1).trim();
    } else {
      fallbackClass = label;
    }
  }

  return {
    classId: String(raw?.classId || ''),
    sectionId: String(raw?.sectionId || ''),
    className: fallbackClass,
    sectionName: fallbackSection,
    label,
    total,
    present,
    late,
    halfDay,
    absent,
    unmarked,
    percent: Number(raw?.percent ?? 0) || 0,
    isMarked,
    markedBy: raw?.markedBy ? String(raw.markedBy) : null,
    markedByName: raw?.markedByName ? String(raw.markedByName) : null,
    markedAt: raw?.markedAt ? String(raw.markedAt) : null,
  };
}

export function normalizeStaffRecord(raw: any): StaffAttendanceRecordDTO {
  return {
    staffId: String(raw?.staffId || ''),
    employeeCode: String(raw?.employeeCode || ''),
    name: String(raw?.name || 'Staff'),
    department: String(raw?.department || ''),
    designation: String(raw?.designation || ''),
    status: (raw?.status || 'PRESENT') as ApiStaffAttendanceStatus,
    checkIn: raw?.checkIn ? String(raw.checkIn) : null,
    checkOut: raw?.checkOut ? String(raw.checkOut) : null,
    remark: raw?.remark !== undefined && raw?.remark !== null ? String(raw.remark) : null,
    source: raw?.source !== undefined && raw?.source !== null ? String(raw.source) : null,
    markedBy: raw?.markedBy ? String(raw.markedBy) : null,
    markedAt: raw?.markedAt ? String(raw.markedAt) : null,
  };
}

export const attendanceService = {
  async getStudentAttendance(
    params: { classId: string; sectionId: string; date: string },
    signal?: AbortSignal,
  ): Promise<StudentAttendanceSheetDTO> {
    const res = await httpClient.get<any>('/api/attendance/students', {
      params: {
        classId: params.classId,
        sectionId: params.sectionId,
        date: params.date,
      },
      signal,
    });
    const data = unwrapPayload<any>(res.data) || {};
    const rows = Array.isArray(data.records) ? data.records : [];
    return {
      date: String(data.date || params.date),
      isHoliday: Boolean(data.isHoliday),
      isMarked: Boolean(data.isMarked),
      records: rows.map((r: any) => ({
        studentId: String(r?.studentId || ''),
        rollNo: String(r?.rollNo || ''),
        name: String(r?.name || 'Student'),
        status: (r?.status || 'PRESENT') as ApiStudentAttendanceStatus,
        remark: r?.remark !== undefined && r?.remark !== null ? String(r.remark) : null,
        markedBy: r?.markedBy ? String(r.markedBy) : null,
        markedAt: r?.markedAt ? String(r.markedAt) : null,
      })),
    };
  },

  async markStudentAttendance(
    payload: MarkStudentAttendancePayload,
  ): Promise<MarkStudentAttendanceResponseDTO> {
    const body: MarkStudentAttendancePayload = {
      classId: payload.classId,
      sectionId: payload.sectionId,
      date: payload.date,
      records: payload.records.map((r) => ({
        studentId: r.studentId,
        status: r.status,
        remark: r.remark ?? null,
      })),
      ...(payload.notifyParentsMode !== undefined
        ? { notifyParentsMode: payload.notifyParentsMode }
        : {}),
      notifyParentsOfAbsent:
        payload.notifyParentsOfAbsent ??
        (payload.notifyParentsMode ? payload.notifyParentsMode !== 'NONE' : false),
      ...(payload.notifyTeachers !== undefined
        ? { notifyTeachers: payload.notifyTeachers }
        : {}),
    };
    const res = await httpClient.post<any>('/api/attendance/students', body);
    const data = unwrapPayload<any>(res.data) || {};
    return {
      date: String(data.date || payload.date),
      present: Number(data.present ?? 0) || 0,
      absent: Number(data.absent ?? 0) || 0,
      late: Number(data.late ?? 0) || 0,
      halfDay: Number(data.halfDay ?? 0) || 0,
      notified: Number(data.notified ?? 0) || 0,
      teachersNotified: Number(data.teachersNotified ?? 0) || 0,
      emailsDelivered: Number(data.emailsDelivered ?? 0) || 0,
    };
  },

  async getStudentSummary(
    date?: string,
    signal?: AbortSignal,
  ): Promise<StudentAttendanceSummaryDTO> {
    const res = await httpClient.get<any>('/api/attendance/students/summary', {
      params: date ? { date } : undefined,
      signal,
    });
    const data = unwrapPayload<any>(res.data) || {};
    const rawClasses = Array.isArray(data.classes)
      ? data.classes
      : Array.isArray(data.items)
        ? data.items
        : [];
    return {
      date: String(data.date || date || ''),
      isHoliday: Boolean(data.isHoliday),
      classes: rawClasses.map(normalizeStudentSummaryItem),
    };
  },

  async getStudentMonthly(
    params: { classId: string; sectionId: string; month: string },
    signal?: AbortSignal,
  ): Promise<StudentMonthlyAttendanceDTO> {
    const res = await httpClient.get<any>('/api/attendance/students/monthly', {
      params: {
        classId: params.classId,
        sectionId: params.sectionId,
        month: params.month,
      },
      signal,
    });
    const data = unwrapPayload<any>(res.data) || {};
    const students = Array.isArray(data.students) ? data.students : [];
    return {
      month: String(data.month || params.month),
      days: Array.isArray(data.days) ? data.days.map(String) : [],
      holidayDates: Array.isArray(data.holidayDates) ? data.holidayDates.map(String) : [],
      students: students.map((s: any) => ({
        studentId: String(s?.studentId || ''),
        rollNo: String(s?.rollNo || ''),
        admissionNo: String(s?.admissionNo || ''),
        name: String(s?.name || 'Student'),
        marks: s?.marks && typeof s.marks === 'object' ? s.marks : {},
        presentCount: Number(s?.presentCount ?? 0) || 0,
        absentCount: Number(s?.absentCount ?? 0) || 0,
        lateCount: Number(s?.lateCount ?? 0) || 0,
        halfDayCount: Number(s?.halfDayCount ?? 0) || 0,
        totalMarked: Number(s?.totalMarked ?? 0) || 0,
        percent: Number(s?.percent ?? 0) || 0,
      })),
    };
  },

  async getStudentLowAttendance(
    params: LowAttendanceQueryParams = {},
    signal?: AbortSignal,
  ): Promise<LowAttendanceResponseDTO> {
    const queryParams: Record<string, string | number> = {};
    if (params.threshold !== undefined) queryParams.threshold = params.threshold;
    if (params.classId && params.classId !== 'all') queryParams.classId = params.classId;
    if (params.sectionId && params.sectionId !== 'all') queryParams.sectionId = params.sectionId;
    if (params.month && params.month.trim()) queryParams.month = params.month.trim();
    if (params.page !== undefined) queryParams.page = params.page;
    if (params.pageSize !== undefined) queryParams.pageSize = params.pageSize;

    const res = await httpClient.get<any>('/api/attendance/students/low-attendance', {
      params: queryParams,
      signal,
    });
    const data = unwrapPayload<any>(res.data) || {};
    const items = Array.isArray(data.items) ? data.items : [];
    return {
      threshold: Number(data.threshold ?? params.threshold ?? 75),
      month: data.month ? String(data.month) : null,
      totalAtRisk: Number(data.totalAtRisk ?? items.length) || 0,
      page: Number(data.page ?? params.page ?? 1) || 1,
      pageSize: Number(data.pageSize ?? params.pageSize ?? 50) || 50,
      totalPages: Math.max(1, Number(data.totalPages ?? 1) || 1),
      items: items.map((item: any) => ({
        studentId: String(item?.studentId || ''),
        admissionNo: String(item?.admissionNo || ''),
        rollNo: String(item?.rollNo || ''),
        name: String(item?.name || 'Student'),
        classId: String(item?.classId || ''),
        className: String(item?.className || ''),
        sectionId: String(item?.sectionId || ''),
        sectionName: String(item?.sectionName || ''),
        guardianPhone: item?.guardianPhone ? String(item.guardianPhone) : null,
        guardianEmail: item?.guardianEmail ? String(item.guardianEmail) : null,
        presentDays: Number(item?.presentDays ?? 0) || 0,
        absentDays: Number(item?.absentDays ?? 0) || 0,
        lateDays: Number(item?.lateDays ?? 0) || 0,
        halfDays: Number(item?.halfDays ?? 0) || 0,
        totalMarked: Number(item?.totalMarked ?? 0) || 0,
        percent: Number(item?.percent ?? 0) || 0,
      })),
    };
  },

  async notifyLowAttendance(
    payload: NotifyLowAttendancePayload,
  ): Promise<NotifyLowAttendanceResponseDTO> {
    const body: NotifyLowAttendancePayload = {
      studentIds: payload.studentIds,
      ...(payload.threshold !== undefined ? { threshold: payload.threshold } : {}),
      ...(payload.customMessage && payload.customMessage.trim()
        ? { customMessage: payload.customMessage.trim() }
        : {}),
      notifyParents: payload.notifyParents ?? true,
      notifyClassTeacher: payload.notifyClassTeacher ?? true,
    };
    const res = await httpClient.post<any>('/api/attendance/students/low-attendance/notify', body);
    const data = unwrapPayload<any>(res.data) || {};
    return {
      threshold: Number(data.threshold ?? payload.threshold ?? 75),
      studentsCount: Number(data.studentsCount ?? 0) || 0,
      parentsNotified: Number(data.parentsNotified ?? 0) || 0,
      teachersNotified: Number(data.teachersNotified ?? 0) || 0,
      notified: Number(data.notified ?? 0) || 0,
    };
  },

  async getStaffAttendance(
    date?: string,
    signal?: AbortSignal,
  ): Promise<StaffAttendanceSheetDTO> {
    const res = await httpClient.get<any>('/api/attendance/staff', {
      params: date ? { date } : undefined,
      signal,
    });
    const data = unwrapPayload<any>(res.data) || {};
    const rows = Array.isArray(data.records) ? data.records : [];
    return {
      date: String(data.date || date || ''),
      isHoliday: Boolean(data.isHoliday),
      isMarked: Boolean(data.isMarked),
      records: rows.map(normalizeStaffRecord),
    };
  },

  async markStaffAttendance(
    payload: MarkStaffAttendancePayload,
  ): Promise<MarkStaffAttendanceResponseDTO> {
    const body: MarkStaffAttendancePayload = {
      date: payload.date,
      ...(payload.notifyStaff !== undefined ? { notifyStaff: payload.notifyStaff } : {}),
      records: payload.records.map((r) => ({
        staffId: r.staffId,
        status: r.status,
        ...(r.checkIn !== undefined ? { checkIn: r.checkIn } : {}),
        ...(r.checkOut !== undefined ? { checkOut: r.checkOut } : {}),
        ...(r.remark !== undefined ? { remark: r.remark } : {}),
        ...(r.source !== undefined ? { source: r.source } : {}),
      })),
    };
    const res = await httpClient.post<any>('/api/attendance/staff', body);
    const data = unwrapPayload<any>(res.data) || {};
    return {
      present: Number(data.present ?? 0) || 0,
      absent: Number(data.absent ?? 0) || 0,
      leave: Number(data.leave ?? 0) || 0,
      notified: Number(data.notified ?? 0) || 0,
    };
  },

  async getStaffMonthly(
    month: string,
    signal?: AbortSignal,
  ): Promise<StaffMonthlyAttendanceDTO> {
    const res = await httpClient.get<any>('/api/attendance/staff/monthly', {
      params: { month },
      signal,
    });
    const data = unwrapPayload<any>(res.data) || {};
    const staff = Array.isArray(data.staff) ? data.staff : [];
    return {
      month: String(data.month || month),
      days: Array.isArray(data.days) ? data.days.map(String) : [],
      holidayDates: Array.isArray(data.holidayDates) ? data.holidayDates.map(String) : [],
      staff: staff.map((s: any) => ({
        staffId: String(s?.staffId || ''),
        employeeCode: String(s?.employeeCode || ''),
        name: String(s?.name || 'Staff'),
        department: String(s?.department || ''),
        designation: String(s?.designation || ''),
        marks: s?.marks && typeof s.marks === 'object' ? s.marks : {},
        presentCount: Number(s?.presentCount ?? 0) || 0,
        absentCount: Number(s?.absentCount ?? 0) || 0,
        leaveCount: Number(s?.leaveCount ?? 0) || 0,
        halfDayCount: Number(s?.halfDayCount ?? 0) || 0,
        totalMarked: Number(s?.totalMarked ?? 0) || 0,
        percent: Number(s?.percent ?? 0) || 0,
      })),
    };
  },

  async getMyStaffAttendance(
    month?: string,
    signal?: AbortSignal,
  ): Promise<MyStaffAttendanceDTO> {
    const res = await httpClient.get<any>('/api/attendance/staff/me', {
      params: month ? { month } : undefined,
      signal,
    });
    const data = unwrapPayload<any>(res.data) || {};
    const geo = data.campusGeofence || {};
    const today = data.today || {};
    return {
      staffId: String(data.staffId || ''),
      month: String(data.month || month || ''),
      presentDays: Number(data.presentDays ?? 0) || 0,
      leavesTaken: Number(data.leavesTaken ?? 0) || 0,
      avgHours: String(data.avgHours || '--'),
      onTimeRate: Number(data.onTimeRate ?? 0) || 0,
      campusGeofence: {
        name: String(geo.name || 'School Campus'),
        lat: typeof geo.lat === 'number' && Number.isFinite(geo.lat) ? geo.lat : null,
        lng: typeof geo.lng === 'number' && Number.isFinite(geo.lng) ? geo.lng : null,
        radiusMeters: Number(geo.radiusMeters ?? 50) || 50,
      },
      today: {
        date: String(today.date || ''),
        punchedIn: Boolean(today.punchedIn),
        punchInTime: today.punchInTime ? String(today.punchInTime) : null,
        punchOutTime: today.punchOutTime ? String(today.punchOutTime) : null,
        status: String(today.status || 'NOT_MARKED'),
      },
      logs: Array.isArray(data.logs)
        ? data.logs.map((l: any) => ({
            date: String(l?.date || ''),
            inTime: String(l?.inTime || '--:--'),
            outTime: String(l?.outTime || '--:--'),
            hours: String(l?.hours || '--'),
            mode: String(l?.mode || ''),
            status: String(l?.status || 'Present'),
          }))
        : [],
    };
  },

  async staffSelfCheckIn(
    payload: StaffSelfCheckInPayload,
  ): Promise<StaffSelfCheckInResponseDTO> {
    const res = await httpClient.post<any>('/api/attendance/staff/check-in', payload);
    const data = unwrapPayload<any>(res.data) || {};
    return {
      status: String(data.status || 'PRESENT'),
      checkIn: data.checkIn ? String(data.checkIn) : null,
      checkOut: data.checkOut ? String(data.checkOut) : null,
      mode: String(data.mode || ''),
      date: String(data.date || ''),
    };
  },
};

export default attendanceService;
