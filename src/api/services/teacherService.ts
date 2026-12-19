import httpClient from '../httpClient';
import attendanceService, {
  MarkStaffAttendancePayload,
  MarkStaffAttendanceResponseDTO,
  StaffAttendanceRecordDTO,
  StaffAttendanceSheetDTO,
  StaffMonthlyAttendanceDTO,
} from './attendanceService';

export interface SalaryStructure {
  basicPay: number;
  hra: number;
  allowances: number;
  pf: number;
  tax: number;
}

export const DEFAULT_SALARY_STRUCTURE: SalaryStructure = {
  basicPay: 50000,
  hra: 15000,
  allowances: 5000,
  pf: 3000,
  tax: 2000,
};

export function serializeSalaryGrade(s: SalaryStructure): string {
  return [
    Number(s.basicPay) || 0,
    Number(s.hra) || 0,
    Number(s.allowances) || 0,
    Number(s.pf) || 0,
    Number(s.tax) || 0,
  ].join('|');
}

export function parseSalaryGrade(raw?: string | null): SalaryStructure {
  if (!raw) return { ...DEFAULT_SALARY_STRUCTURE };
  const trimmed = String(raw).trim();
  if (trimmed.includes('|')) {
    const [b, h, a, p, t] = trimmed.split('|').map((v) => Number(v));
    if (!Number.isNaN(b)) {
      return {
        basicPay: b || 0,
        hra: Number.isFinite(h) ? h : 0,
        allowances: Number.isFinite(a) ? a : 0,
        pf: Number.isFinite(p) ? p : 0,
        tax: Number.isFinite(t) ? t : 0,
      };
    }
  }
  try {
    const parsed = JSON.parse(trimmed);
    if (parsed && typeof parsed === 'object' && 'basicPay' in parsed) {
      return {
        basicPay: Number(parsed.basicPay) || 0,
        hra: Number(parsed.hra) || 0,
        allowances: Number(parsed.allowances) || 0,
        pf: Number(parsed.pf) || 0,
        tax: Number(parsed.tax) || 0,
      };
    }
  } catch {
    // Legacy non-structured grade strings (e.g. "Grade-A") fall back cleanly to default breakdown
  }
  return { ...DEFAULT_SALARY_STRUCTURE };
}

export type StaffLifecycleStatus = 'ACTIVE' | 'ON_LEAVE' | 'RESIGNED' | 'TERMINATED';

export interface StaffAssignmentDTO {
  classId: string;
  sectionId: string;
  subjectId: string;
  className?: string;
  sectionName?: string;
  subjectName?: string;
  isClassTeacher?: boolean;
}

export type {
  StaffAttendanceRecordDTO,
  StaffAttendanceSheetDTO,
  StaffMonthlyAttendanceDTO,
  MarkStaffAttendancePayload,
  MarkStaffAttendanceResponseDTO,
};

export interface TeacherDTO {
  id: string;
  name: string;
  email: string;
  phone: string;
  department: string;
  designation?: string;
  employeeCode?: string;
  subjects: string[];
  classes: string[];
  experience?: string;
  experienceYears?: number | null;
  qualification?: string;
  status: 'Active' | 'On Leave' | 'Inactive';
  rawStatus?: StaffLifecycleStatus;
  joinDate?: string;
  joiningDate?: string;
  salaryGrade?: string | null;
  address?: string;
  avatar?: string;
  roleId?: string;
  roleKey?: string;
  roleName?: string;
  assignments?: StaffAssignmentDTO[];
  leaveTemplate?: string | null;
  leaveTemplateId?: string | null;
  [key: string]: any;
}

export interface CreateTeacherPayload {
  name?: string;
  firstName?: string;
  lastName?: string;
  employeeCode?: string;
  email?: string;
  phone?: string;
  loginMsisdn?: string;
  dob?: string;
  dateOfBirth?: string;
  gender?: string;
  designation?: string;
  department?: string;
  joiningDate?: string;
  qualification?: string;
  roleId?: string;
  roleKey?: string;
  roleName?: string;
  createLogin?: boolean;
  payrollPin?: string | null;
  clearPayrollPin?: boolean;
  leaveTemplateId?: string | null;
  assignments?: StaffAssignmentDTO[];
  [key: string]: any;
}

export type UpdateTeacherPayload = Partial<CreateTeacherPayload>;

export interface TeacherFilterParams {
  search?: string;
  department?: string;
  status?: string;
}

export interface PayrollRunDTO {
  id: string;
  staffId: string;
  staffName: string;
  employeeCode?: string | null;
  department?: string | null;
  month: string;
  workingDays: number;
  presentDays: number;
  leaveDays: number;
  lopDays: number;
  basicSalary: number;
  allowances: number;
  grossSalary: number;
  deductions: number;
  netSalary: number;
  breakdown?: PayrollBreakdownDTO | null;
  status: 'GENERATED' | 'PAID';
  paidAt?: string | null;
  createdAt?: string;
}

export interface SalaryComponentItem {
  id: string;
  name: string;
  type: 'EARNING' | 'DEDUCTION';
  calcType: 'FIXED' | 'PERCENT_OF_BASIC';
  value: number;
  computedAmount?: number;
}

export interface SalaryHistoryEntry {
  effectiveFrom: string;
  templateName: string;
  payType: string;
  grossSalary: number;
  totalDeductions: number;
  netSalary: number;
  updatedAt: string;
}

export interface StaffSalaryConfigDTO {
  templateId?: string | null;
  templateName?: string | null;
  payType: 'MONTHLY' | 'CONTRACT' | 'HOURLY';
  effectiveFrom: string;
  baseAmount: number;
  components: SalaryComponentItem[];
  basicPay?: number;
  totalAllowances?: number;
  grossSalary?: number;
  totalDeductions?: number;
  netSalary?: number;
  notes?: string;
}

export interface SalaryTemplateDTO {
  id: string;
  name: string;
  description?: string;
  payType: 'MONTHLY' | 'CONTRACT' | 'HOURLY';
  baseAmount: number;
  components: SalaryComponentItem[];
  grossSalary: number;
  totalDeductions: number;
  netSalary: number;
}

export function computeCompensationTotals(baseAmount: number, components: SalaryComponentItem[]) {
  const basicPay = Math.max(0, Math.round(Number(baseAmount) || 0));
  let totalAllowances = 0;
  let totalDeductions = 0;

  const resolvedComponents = (components || []).map((c) => {
    const val = Number(c.value) || 0;
    const calcType: 'FIXED' | 'PERCENT_OF_BASIC' =
      c.calcType === 'PERCENT_OF_BASIC' ? 'PERCENT_OF_BASIC' : 'FIXED';
    const computedAmount = calcType === 'PERCENT_OF_BASIC' ? Math.round((basicPay * val) / 100) : Math.round(val);
    if (c.type === 'DEDUCTION') totalDeductions += computedAmount;
    else totalAllowances += computedAmount;
    return { ...c, calcType, value: val, computedAmount };
  });

  const grossSalary = basicPay + totalAllowances;
  const netSalary = Math.max(0, grossSalary - totalDeductions);
  return { basicPay, totalAllowances, grossSalary, totalDeductions, netSalary, components: resolvedComponents };
}

export function getStaffCompensation(rawStaff: any) {
  const cfg: StaffSalaryConfigDTO | undefined = rawStaff?.salaryConfig;
  if (cfg && typeof cfg.baseAmount === 'number') {
    const totals = computeCompensationTotals(cfg.baseAmount, cfg.components || []);
    return {
      isConfigured: true,
      payType: cfg.payType || 'MONTHLY',
      templateId: cfg.templateId || null,
      templateName: cfg.templateName || rawStaff?.salaryTemplate || 'Custom Structure',
      effectiveFrom: cfg.effectiveFrom || '',
      ...totals,
      history: Array.isArray(rawStaff?.salaryHistory) ? (rawStaff.salaryHistory as SalaryHistoryEntry[]) : [],
    };
  }
  const rawGrade = rawStaff?.salaryGrade;
  if (rawGrade && (String(rawGrade).includes('|') || String(rawGrade).trim().startsWith('{'))) {
    const parsed = parseSalaryGrade(rawGrade);
    const components: SalaryComponentItem[] = [
      { id: 'cmp_hra', name: 'HRA', type: 'EARNING', calcType: 'FIXED', value: parsed.hra },
      { id: 'cmp_allow', name: 'Other Allowances', type: 'EARNING', calcType: 'FIXED', value: parsed.allowances },
      { id: 'cmp_pf', name: 'Provident Fund', type: 'DEDUCTION', calcType: 'FIXED', value: parsed.pf },
      { id: 'cmp_tax', name: 'Professional Tax', type: 'DEDUCTION', calcType: 'FIXED', value: parsed.tax },
    ];
    const totals = computeCompensationTotals(parsed.basicPay, components);
    return {
      isConfigured: true,
      payType: 'MONTHLY' as const,
      templateId: null,
      templateName: rawStaff?.salaryTemplate || 'Custom Structure',
      effectiveFrom: rawStaff?.joiningDate || '',
      ...totals,
      history: Array.isArray(rawStaff?.salaryHistory) ? (rawStaff.salaryHistory as SalaryHistoryEntry[]) : [],
    };
  }
  return {
    isConfigured: false,
    payType: 'MONTHLY' as const,
    templateId: null,
    templateName: null,
    effectiveFrom: '',
    basicPay: 0,
    totalAllowances: 0,
    grossSalary: 0,
    totalDeductions: 0,
    netSalary: 0,
    components: [] as SalaryComponentItem[],
    history: [] as SalaryHistoryEntry[],
  };
}

export interface PayrollBreakdownItemDTO {
  label: string;
  amount: number;
}

export interface PayrollBreakdownDTO {
  monthLabel?: string;
  earnings?: PayrollBreakdownItemDTO[];
  deductions?: PayrollBreakdownItemDTO[];
  monthWorkingDays: number;
  calendarDays: number;
  holidayDays: number;
  weeklyOffDays: number;
  eligibleWorkingDays: number;
  paidDays: number;
  paidLeaveDays: number;
  unpaidLeaveDays: number;
  quotaExcessLopDays: number;
  absentDays: number;
  halfDays: number;
  lateMarks: number;
  latePenaltyDays: number;
  lopDays: number;
  fullMonthlyBasic: number;
  fullMonthlyAllowances: number;
  fullMonthlyGross: number;
  proratedBasic: number;
  proratedAllowances: number;
  fixedDeductions: number;
  lopDeduction: number;
  joiningDateProrated: boolean;
  leaveTemplateName?: string | null;
  payType?: string;
  autoGenerated?: boolean;
  generatedAt?: string;
}

export interface PayrollConfigDTO {
  autoGenerateEnabled: boolean;
  scheduleMode: 'MONTH_END' | 'FIXED_DAY';
  generationDay: number;
  generationTime: string;
  targetMonthMode: 'CURRENT_MONTH' | 'PREVIOUS_MONTH';
  deductHalfDay: boolean;
  lateMarksPerHalfDay: number;
  includeUnconfiguredDefault: boolean;
}

export interface LeaveTemplateQuotaDTO {
  type: 'CASUAL' | 'SICK' | 'EARNED' | 'MATERNITY' | 'UNPAID' | 'OTHER';
  label: string;
  daysPerYear: number;
  carryForward: boolean;
}

export interface LeaveTemplateDTO {
  id: string;
  name: string;
  description?: string;
  convertExcessToLop: boolean;
  quotas: LeaveTemplateQuotaDTO[];
  totalAnnualDays: number;
}

export interface StaffSettingsDTO {
  designations: string[];
  employeeTypes: string[];
  leaveTypes: Array<{
    id: string;
    name: string;
    daysPerYear: number;
    carryForward: boolean;
  }>;
  workingHours: {
    start: string;
    end: string;
    gracePeriodMins: number;
  };
  payrollConfig?: PayrollConfigDTO;
}

const API_ROUTES = {
  STAFF: '/api/staff',
  LEAVES: '/api/leaves',
} as const;

const EXTENDED_FIELDS = [
  'employeeType',
  'reportingManager',
  'workLocation',
  'experienceYears',
  'address',
  'emergencyContact',
  'bloodGroup',
  'aadharNumber',
  'panNumber',
  'bankName',
  'bankAccountNumber',
  'ifscCode',
  'esiNumber',
  'pfNumber',
  'uanNumber',
  'startTime',
  'endTime',
  'salaryTemplate',
  'salaryConfig',
  'leaveTemplate',
  'leaveTemplateId',
  'photoUrl',
  'signatureImage',
  'achievements',
  'notes',
] as const;

const NULLABLE_EXTENDED_FIELDS = new Set<string>([
  'employeeType',
  'reportingManager',
  'workLocation',
  'experienceYears',
  'address',
  'emergencyContact',
  'bloodGroup',
  'aadharNumber',
  'panNumber',
  'bankName',
  'bankAccountNumber',
  'ifscCode',
  'esiNumber',
  'pfNumber',
  'uanNumber',
  'startTime',
  'endTime',
  'salaryTemplate',
  'salaryConfig',
  'leaveTemplate',
  'leaveTemplateId',
  'photoUrl',
  'signatureImage',
  'notes',
]);

export function pickExtendedFields(
  source: Record<string, any>,
  options: { allowClear?: boolean } = {},
): Record<string, any> {
  const { allowClear = false } = options;
  const out: Record<string, any> = {};
  for (const key of EXTENDED_FIELDS) {
    const val = source[key];
    if (val === undefined) continue;
    if (val === '' || val === null) {
      if (allowClear && NULLABLE_EXTENDED_FIELDS.has(key)) {
        out[key] = null;
      }
      continue;
    }
    out[key] = val;
  }
  if (!out.photoUrl && typeof source.avatar === 'string' && source.avatar) {
    out.photoUrl = source.avatar;
  } else if (allowClear && out.photoUrl === undefined && (source.photoUrl === '' || source.avatar === '')) {
    out.photoUrl = null;
  }
  return out;
}

function splitName(fullName?: string, first?: string, last?: string) {
  if (first && last) return { firstName: first.trim(), lastName: last.trim() };
  const clean = String(fullName || 'Faculty Member').trim();
  const parts = clean.split(/\s+/);
  return {
    firstName: parts[0] || 'Faculty',
    lastName: parts.slice(1).join(' ') || 'Staff',
  };
}

function toIsoDate(val?: string, fallback = '1990-01-01'): string {
  if (!val) return fallback;
  const s = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const d = new Date(s);
  return isNaN(d.getTime()) ? fallback : d.toISOString().split('T')[0];
}

function normalizeStatusToUi(status?: string): 'Active' | 'On Leave' | 'Inactive' {
  const s = String(status || 'ACTIVE').toUpperCase();
  if (s === 'ON_LEAVE' || s === 'ON LEAVE') return 'On Leave';
  if (s === 'RESIGNED' || s === 'TERMINATED' || s === 'INACTIVE') return 'Inactive';
  return 'Active';
}

export function normalizeStaffStatusToApi(
  status?: string,
  previousRawStatus?: StaffLifecycleStatus | string,
): StaffLifecycleStatus | undefined {
  if (!status) return undefined;
  const s = String(status).trim().toUpperCase().replace(/\s+/g, '_');
  if (s === 'ACTIVE') return 'ACTIVE';
  if (s === 'ON_LEAVE' || s === 'LEAVE') return 'ON_LEAVE';
  if (s === 'RESIGNED') return 'RESIGNED';
  if (s === 'TERMINATED') return 'TERMINATED';
  if (s === 'INACTIVE') {
    const prev = String(previousRawStatus || '').trim().toUpperCase();
    if (prev === 'TERMINATED') return 'TERMINATED';
    if (prev === 'RESIGNED') return 'RESIGNED';
    return 'RESIGNED';
  }
  return undefined;
}

export function normalizeTeacher(raw: any, index = 0): TeacherDTO {
  const fullName = raw?.fullName || raw?.name || [raw?.firstName, raw?.lastName].filter(Boolean).join(' ') || 'Staff Member';
  const assignments: StaffAssignmentDTO[] = Array.isArray(raw?.assignments) ? raw.assignments : [];
  const designationLabel = raw?.designation || 'Faculty';

  const derivedClasses = assignments
    .map((a) => {
      if (a.className && a.sectionName) return `${a.className} - ${a.sectionName}`;
      if (a.className) return a.className;
      return a.classId;
    })
    .filter(Boolean);

  const derivedSubjects = Array.from(
    new Set(assignments.map((a) => a.subjectName).filter((s): s is string => Boolean(s))),
  );

  const rawStatus = String(raw?.status || 'ACTIVE').toUpperCase() as StaffLifecycleStatus;
  const rawExpYears = raw?.experienceYears;
  const parsedExpYears =
    rawExpYears !== undefined && rawExpYears !== null && rawExpYears !== '' && Number.isFinite(Number(rawExpYears))
      ? Number(rawExpYears)
      : null;
  const experienceDisplay =
    parsedExpYears !== null
      ? `${parsedExpYears} yrs`
      : typeof raw?.experience === 'string' && raw.experience.trim()
        ? raw.experience.trim()
        : '';

  return {
    ...raw,
    id: String(raw?.id || `stf_${index + 1}`),
    name: fullName,
    fullName,
    employeeCode: raw?.employeeCode || raw?.id || '',
    email: raw?.email || '',
    phone: raw?.phone || '',
    department: raw?.department || 'Academic',
    designation: designationLabel,
    subject: designationLabel,
    subjects:
      Array.isArray(raw?.subjects) && raw.subjects.length > 0
        ? raw.subjects
        : derivedSubjects,
    classes:
      Array.isArray(raw?.classes) && raw.classes.length > 0
        ? raw.classes
        : Array.from(new Set(derivedClasses)),
    assignments,
    experienceYears: parsedExpYears,
    experience: experienceDisplay,
    joiningDate: raw?.joiningDate || '',
    joinDate: raw?.joiningDate || '',
    salaryGrade: raw?.salaryGrade || null,
    status: normalizeStatusToUi(rawStatus),
    rawStatus,
    avatar: raw?.photoUrl || raw?.avatar || '',
  };
}

async function resolveDefaultRoleId(preferred?: string): Promise<string> {
  if (preferred) return preferred;
  try {
    const res = await httpClient.get<any>('/api/roles');
    const roles = res.data?.data?.items || res.data?.items || [];
    const teacherRole = roles.find((r: any) => String(r.key).toUpperCase() === 'TEACHER') || roles[0];
    if (teacherRole?.id) return teacherRole.id;
  } catch {
    // Fallback to default system teacher role ID.
  }
  return 'rol_sys_teacher';
}

export const teacherService = {
  async getTeachers(params: TeacherFilterParams & { page?: number; pageSize?: number } = {}): Promise<TeacherDTO[]> {
    const pageSize = params.pageSize ?? 200;
    const baseParams: Record<string, any> = { pageSize };
    if (params.search) baseParams.q = params.search;
    if (params.department && params.department !== 'all') baseParams.department = params.department;
    if (params.status && params.status !== 'all') {
      const apiStatus = normalizeStaffStatusToApi(params.status);
      baseParams.status = apiStatus || String(params.status).toUpperCase().replace(/\s+/g, '_');
    }

    if (params.page) {
      const response = await httpClient.get<any>(API_ROUTES.STAFF, {
        params: { ...baseParams, page: params.page },
      });
      const list = response.data?.data?.items || response.data?.items || response.data?.data || response.data || [];
      return Array.isArray(list) ? list.map(normalizeTeacher) : [];
    }

    const collected: any[] = [];
    let page = 1;
    let totalPages = 1;
    const maxPages = 50;
    while (page <= totalPages && page <= maxPages) {
      const response = await httpClient.get<any>(API_ROUTES.STAFF, {
        params: { ...baseParams, page },
      });
      const list = response.data?.data?.items || response.data?.items || response.data?.data || response.data || [];
      if (Array.isArray(list)) collected.push(...list);
      const meta = response.data?.meta || response.data?.data?.meta;
      const reportedTotalPages = Number(meta?.totalPages);
      if (Number.isFinite(reportedTotalPages) && reportedTotalPages >= 1) {
        totalPages = reportedTotalPages;
      } else {
        break;
      }
      if (!Array.isArray(list) || list.length === 0) break;
      page += 1;
    }
    return collected.map(normalizeTeacher);
  },

  async getTeacherById(id: string): Promise<any> {
    const response = await httpClient.get<any>(`${API_ROUTES.STAFF}/${id}`);
    const payload = response.data?.data || response.data;
    if (payload?.staff) {
      return {
        ...payload,
        staff: normalizeTeacher(payload.staff),
      };
    }
    return normalizeTeacher(payload);
  },

  async createTeacher(teacher: CreateTeacherPayload): Promise<TeacherDTO> {
    const { firstName, lastName } = splitName(teacher.name || teacher.employeeName, teacher.firstName, teacher.lastName);
    const roleId = await resolveDefaultRoleId(teacher.roleId);
    const rawGender = String(teacher.gender || 'MALE').toUpperCase();
    const gender = rawGender === 'FEMALE' ? 'FEMALE' : rawGender === 'OTHER' ? 'OTHER' : 'MALE';
    const rawPhone = String(teacher.phone || teacher.phoneNumber || teacher.loginMsisdn || '')
      .replace(/\D/g, '')
      .slice(-10);
    if (rawPhone.length < 5) {
      throw new Error('Valid phone number (at least 5 digits) is required.');
    }

    const cleanPin = typeof teacher.payrollPin === 'string' ? teacher.payrollPin.trim() : '';
    if (cleanPin && !/^\d{4}$/.test(cleanPin)) {
      throw new Error('Payroll PIN must be exactly 4 digits.');
    }

    const cleanEmail = teacher.email ? String(teacher.email).trim() : '';

    const payload: Record<string, any> = {
      employeeCode: teacher.employeeCode || 'AUTO',
      firstName,
      lastName,
      gender,
      dob: toIsoDate(teacher.dob || teacher.dateOfBirth, '1990-01-01'),
      email: cleanEmail && cleanEmail.includes('@') ? cleanEmail : undefined,
      phone: rawPhone,
      designation: teacher.designation || teacher.subject || 'Faculty Member',
      department: teacher.department || 'Academic',
      joiningDate: toIsoDate(teacher.joiningDate || teacher.dateOfJoining, new Date().toISOString().split('T')[0]),
      qualification: teacher.qualification || undefined,
      salaryGrade: teacher.salaryGrade ?? undefined,
      ...(normalizeStaffStatusToApi(teacher.status, teacher.rawStatus)
        ? { status: normalizeStaffStatusToApi(teacher.status, teacher.rawStatus) }
        : {}),
      roleId,
      ...(teacher.roleKey ? { roleKey: teacher.roleKey } : roleId === 'rol_sys_teacher' ? { roleKey: 'TEACHER' } : {}),
      ...(teacher.roleName ? { roleName: teacher.roleName } : {}),
      createLogin: teacher.createLogin !== undefined ? Boolean(teacher.createLogin) : true,
      ...(cleanPin ? { payrollPin: cleanPin } : {}),
      assignments: Array.isArray(teacher.assignments) ? teacher.assignments : [],
      ...pickExtendedFields(teacher, { allowClear: false }),
    };

    const response = await httpClient.post<any>(API_ROUTES.STAFF, payload);
    const created = response.data?.data || response.data;
    return normalizeTeacher(created);
  },

  async onboardTeacher(payload: CreateTeacherPayload): Promise<TeacherDTO> {
    return this.createTeacher(payload);
  },

  async updateTeacher(id: string, updates: Partial<CreateTeacherPayload | TeacherDTO>): Promise<TeacherDTO> {
    const payload: any = {
      ...pickExtendedFields(updates, { allowClear: true }),
    };

    if (updates.name || updates.employeeName || updates.firstName || updates.lastName) {
      const { firstName, lastName } = splitName(updates.name || updates.employeeName, updates.firstName, updates.lastName);
      payload.firstName = firstName;
      payload.lastName = lastName;
    }
    if (updates.designation || updates.subject) payload.designation = updates.designation || updates.subject;
    if (updates.department) payload.department = updates.department;
    if (updates.email !== undefined) {
      const trimmedEmail = String(updates.email || '').trim();
      if (trimmedEmail === '') payload.email = null;
      else if (trimmedEmail.includes('@')) payload.email = trimmedEmail;
    }
    if (updates.qualification !== undefined) payload.qualification = updates.qualification === '' ? null : updates.qualification;
    if (updates.dob || updates.dateOfBirth) payload.dob = toIsoDate(updates.dob || updates.dateOfBirth);
    if (updates.joiningDate || updates.dateOfJoining) payload.joiningDate = toIsoDate(updates.joiningDate || updates.dateOfJoining);
    if (updates.gender) {
      const rawGender = String(updates.gender).toUpperCase();
      payload.gender = rawGender === 'FEMALE' ? 'FEMALE' : rawGender === 'OTHER' ? 'OTHER' : 'MALE';
    }
    const mappedStatus = normalizeStaffStatusToApi(updates.status, (updates as any).rawStatus);
    if (mappedStatus) {
      payload.status = mappedStatus;
    }

    const rawPhone = String(updates.phone || updates.phoneNumber || updates.loginMsisdn || '').replace(/\D/g, '').slice(-10);
    if (rawPhone.length >= 5) payload.phone = rawPhone;
    if (updates.salaryGrade !== undefined) payload.salaryGrade = updates.salaryGrade;
    if (updates.roleId) payload.roleId = updates.roleId;
    if (updates.roleKey) payload.roleKey = updates.roleKey;
    if (updates.roleName) payload.roleName = updates.roleName;
    if (updates.leaveTemplateId !== undefined) payload.leaveTemplateId = updates.leaveTemplateId || null;
    if (Array.isArray(updates.assignments)) payload.assignments = updates.assignments;

    if ((updates as CreateTeacherPayload).clearPayrollPin) {
      payload.payrollPin = '';
    } else if (typeof updates.payrollPin === 'string' && updates.payrollPin.trim() !== '') {
      const trimmedPin = updates.payrollPin.trim();
      if (!/^\d{4}$/.test(trimmedPin)) {
        throw new Error('Payroll PIN must be exactly 4 digits.');
      }
      payload.payrollPin = trimmedPin;
    }

    const response = await httpClient.put<any>(`${API_ROUTES.STAFF}/${encodeURIComponent(id)}`, payload);
    const updated = response.data?.data || response.data;
    return normalizeTeacher(updated);
  },

  async updateTeacherStatus(
    id: string,
    status: StaffLifecycleStatus,
    options?: { reason?: string; effectiveDate?: string },
  ): Promise<TeacherDTO> {
    const response = await httpClient.patch<any>(`${API_ROUTES.STAFF}/${encodeURIComponent(id)}/status`, {
      status,
      ...(options?.reason ? { reason: options.reason } : {}),
      ...(options?.effectiveDate ? { effectiveDate: options.effectiveDate } : {}),
    });
    const updated = response.data?.data || response.data;
    return normalizeTeacher(updated);
  },

  async deleteTeacher(id: string): Promise<{ success: boolean }> {
    await httpClient.delete(`${API_ROUTES.STAFF}/${encodeURIComponent(id)}`);
    return { success: true };
  },

  async getLeaves(params: { status?: string; staffId?: string; page?: number; pageSize?: number } = {}): Promise<any[]> {
    const pageSize = params.pageSize ?? 100;
    const baseParams: Record<string, any> = {
      pageSize,
      ...(params.status ? { status: params.status } : {}),
      ...(params.staffId ? { staffId: params.staffId } : {}),
    };

    if (params.page) {
      const res = await httpClient.get<any>(API_ROUTES.LEAVES, {
        params: { ...baseParams, page: params.page },
      });
      return res.data?.data?.items || res.data?.items || [];
    }

    const collected: any[] = [];
    let page = 1;
    let totalPages = 1;
    const maxPages = 50;
    while (page <= totalPages && page <= maxPages) {
      const res = await httpClient.get<any>(API_ROUTES.LEAVES, {
        params: { ...baseParams, page },
      });
      const items = res.data?.data?.items || res.data?.items || [];
      if (Array.isArray(items)) collected.push(...items);
      const meta = res.data?.meta || res.data?.data?.meta;
      const reportedTotalPages = Number(meta?.totalPages);
      if (Number.isFinite(reportedTotalPages) && reportedTotalPages >= 1) {
        totalPages = reportedTotalPages;
      } else {
        break;
      }
      if (!Array.isArray(items) || items.length === 0) break;
      page += 1;
    }
    return collected;
  },

  async applyLeave(payload: { staffId?: string; type: string; fromDate: string; toDate: string; reason: string; halfDay?: boolean }): Promise<any> {
    const res = await httpClient.post<any>(API_ROUTES.LEAVES, payload);
    return res.data?.data || res.data;
  },

  async decideLeave(leaveId: string, decision: 'APPROVED' | 'REJECTED', note?: string): Promise<any> {
    const res = await httpClient.post<any>(`${API_ROUTES.LEAVES}/${leaveId}/decision`, { decision, note });
    return res.data?.data || res.data;
  },

  async cancelLeave(leaveId: string): Promise<void> {
    await httpClient.post<any>(`${API_ROUTES.LEAVES}/${leaveId}/cancel`);
  },

  async getPayrollRuns(params: { month?: string; staffId?: string; status?: string; page?: number; pageSize?: number } = {}): Promise<PayrollRunDTO[]> {
    const queryParams: Record<string, any> = {
      pageSize: params.pageSize ?? 200,
      ...(params.page ? { page: params.page } : {}),
      ...(params.month ? { month: params.month } : {}),
      ...(params.staffId ? { staffId: params.staffId } : {}),
      ...(params.status && params.status !== 'ALL' ? { status: params.status } : {}),
    };
    const res = await httpClient.get<any>(`${API_ROUTES.STAFF}/payroll`, { params: queryParams });
    return res.data?.data?.items || res.data?.items || [];
  },

  async getStaffAttendance(
    date: string,
    signal?: AbortSignal,
  ): Promise<StaffAttendanceSheetDTO> {
    return attendanceService.getStaffAttendance(date, signal);
  },

  async markStaffAttendance(
    payload: MarkStaffAttendancePayload,
  ): Promise<MarkStaffAttendanceResponseDTO> {
    return attendanceService.markStaffAttendance(payload);
  },

  async getStaffMonthlyAttendance(
    month: string,
    signal?: AbortSignal,
  ): Promise<StaffMonthlyAttendanceDTO> {
    return attendanceService.getStaffMonthly(month, signal);
  },

  async generatePayrollRun(payload: { month: string; staffId?: string; includeUnconfigured?: boolean; notes?: string }): Promise<{
    month: string;
    calendar?: { totalWorkingDays: number; holidayDays: number; weeklyOffDays: number };
    generatedCount: number;
    skippedUnconfiguredCount?: number;
    skippedStaff?: Array<{ staffId: string; staffName: string; reason: string }>;
    items: any[];
  }> {
    const res = await httpClient.post<any>(`${API_ROUTES.STAFF}/payroll/generate`, payload);
    return res.data?.data || res.data;
  },

  async getPayrollSchedule(): Promise<{
    payrollConfig: PayrollConfigDTO;
    nextRunDate: string;
    nextTargetMonth: string;
    lastAutoRun: { month: string; triggerDate: string; generatedCount: number; ranAt: string } | null;
  }> {
    const res = await httpClient.get<any>(`${API_ROUTES.STAFF}/payroll/schedule`);
    return res.data?.data || res.data;
  },

  async runDuePayrolls(): Promise<{ processedTenants: number; results: any[] }> {
    const res = await httpClient.post<any>(`${API_ROUTES.STAFF}/payroll/run-due`);
    return res.data?.data || res.data;
  },

  async getLeaveTemplates(): Promise<LeaveTemplateDTO[]> {
    const res = await httpClient.get<any>(`${API_ROUTES.STAFF}/leave-templates`);
    return res.data?.data?.items || res.data?.items || [];
  },

  async createLeaveTemplate(payload: Omit<LeaveTemplateDTO, 'id' | 'totalAnnualDays'>): Promise<LeaveTemplateDTO> {
    const res = await httpClient.post<any>(`${API_ROUTES.STAFF}/leave-templates`, payload);
    return res.data?.data || res.data;
  },

  async updateLeaveTemplate(templateId: string, payload: Omit<LeaveTemplateDTO, 'id' | 'totalAnnualDays'>): Promise<LeaveTemplateDTO> {
    const res = await httpClient.put<any>(`${API_ROUTES.STAFF}/leave-templates/${encodeURIComponent(templateId)}`, payload);
    return res.data?.data || res.data;
  },

  async deleteLeaveTemplate(templateId: string): Promise<void> {
    await httpClient.delete(`${API_ROUTES.STAFF}/leave-templates/${encodeURIComponent(templateId)}`);
  },

  async assignLeaveTemplate(templateId: string, payload: { staffIds: string[] }): Promise<{ templateId: string; templateName: string; updatedCount: number }> {
    const res = await httpClient.post<any>(`${API_ROUTES.STAFF}/leave-templates/${encodeURIComponent(templateId)}/assign`, payload);
    return res.data?.data || res.data;
  },

  async markPayrollPaid(payrollId: string): Promise<PayrollRunDTO> {
    const res = await httpClient.patch<any>(`${API_ROUTES.STAFF}/payroll/${encodeURIComponent(payrollId)}/pay`);
    return res.data?.data || res.data;
  },

  async getStaffSettings(): Promise<StaffSettingsDTO> {
    const res = await httpClient.get<any>(`${API_ROUTES.STAFF}/settings`);
    return res.data?.data || res.data;
  },

  async saveStaffSettings(settings: Partial<StaffSettingsDTO>): Promise<StaffSettingsDTO> {
    const res = await httpClient.put<any>(`${API_ROUTES.STAFF}/settings`, settings);
    return res.data?.data || res.data;
  },

  async getSalaryTemplates(): Promise<SalaryTemplateDTO[]> {
    const res = await httpClient.get<any>(`${API_ROUTES.STAFF}/salary-templates`);
    return res.data?.data?.items || res.data?.items || [];
  },

  async createSalaryTemplate(payload: Omit<SalaryTemplateDTO, 'id' | 'grossSalary' | 'totalDeductions' | 'netSalary'>): Promise<SalaryTemplateDTO> {
    const res = await httpClient.post<any>(`${API_ROUTES.STAFF}/salary-templates`, payload);
    return res.data?.data || res.data;
  },

  async updateSalaryTemplate(templateId: string, payload: Omit<SalaryTemplateDTO, 'id' | 'grossSalary' | 'totalDeductions' | 'netSalary'>): Promise<SalaryTemplateDTO> {
    const res = await httpClient.put<any>(`${API_ROUTES.STAFF}/salary-templates/${encodeURIComponent(templateId)}`, payload);
    return res.data?.data || res.data;
  },

  async deleteSalaryTemplate(templateId: string): Promise<void> {
    await httpClient.delete(`${API_ROUTES.STAFF}/salary-templates/${encodeURIComponent(templateId)}`);
  },

  async assignSalaryTemplate(templateId: string, payload: { staffIds: string[]; effectiveFrom?: string }): Promise<{ templateId: string; templateName: string; updatedCount: number }> {
    const res = await httpClient.post<any>(`${API_ROUTES.STAFF}/salary-templates/${encodeURIComponent(templateId)}/assign`, payload);
    return res.data?.data || res.data;
  },

  async resetStaffPassword(staffId: string): Promise<{
    reset: boolean;
    staffId: string;
    emailSent: boolean;
    targetEmail: string | null;
    temporaryPassword: string;
    message: string;
  }> {
    const res = await httpClient.post<any>(`${API_ROUTES.STAFF}/${encodeURIComponent(staffId)}/reset-password`);
    return res.data?.data || res.data;
  },
};

export default teacherService;
