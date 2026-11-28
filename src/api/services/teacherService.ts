import httpClient from '../httpClient';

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
  qualification?: string;
  status: 'Active' | 'On Leave' | 'Inactive';
  joinDate?: string;
  joiningDate?: string;
  salaryGrade?: string | null;
  address?: string;
  avatar?: string;
  roleId?: string;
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
  createLogin?: boolean;
  assignments?: Array<{ classId: string; sectionId: string; subjectId: string; isClassTeacher?: boolean }>;
  [key: string]: any;
}

export type UpdateTeacherPayload = Partial<CreateTeacherPayload>;

export interface TeacherFilterParams {
  search?: string;
  department?: string;
  status?: string;
}

const API_ROUTES = {
  STAFF: '/api/staff',
  LEAVES: '/api/leaves',
} as const;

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

function normalizeTeacher(raw: any, index = 0): TeacherDTO {
  const fullName = raw?.fullName || raw?.name || [raw?.firstName, raw?.lastName].filter(Boolean).join(' ') || 'Staff Member';
  const assignments = Array.isArray(raw?.assignments) ? raw.assignments : [];
  const subjectLabel = raw?.designation || 'Faculty';

  return {
    ...raw,
    id: String(raw?.id || `stf_${index + 1}`),
    name: fullName,
    fullName,
    employeeCode: raw?.employeeCode || raw?.id || '',
    email: raw?.email || '',
    phone: raw?.phone || '',
    department: raw?.department || 'Academic',
    designation: subjectLabel,
    subject: subjectLabel,
    subjects: Array.isArray(raw?.subjects) && raw.subjects.length > 0 ? raw.subjects : [subjectLabel],
    classes: Array.isArray(raw?.classes) ? raw.classes : assignments.map((a: any) => a.classId).filter(Boolean),
    joiningDate: raw?.joiningDate || '',
    joinDate: raw?.joiningDate || '',
    salaryGrade: raw?.salaryGrade || null,
    status: normalizeStatusToUi(raw?.status),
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
  } catch {}
  return 'rol_sys_teacher';
}

export const teacherService = {
  async getTeachers(params: TeacherFilterParams = {}): Promise<TeacherDTO[]> {
    const apiParams: any = { pageSize: 200, page: 1 };
    if (params.search) apiParams.q = params.search;
    if (params.department && params.department !== 'all') apiParams.department = params.department;
    if (params.status && params.status !== 'all') apiParams.status = String(params.status).toUpperCase().replace(/\s+/g, '_');

    const response = await httpClient.get<any>(API_ROUTES.STAFF, { params: apiParams });
    const list = response.data?.data?.items || response.data?.items || response.data?.data || response.data || [];
    return Array.isArray(list) ? list.map(normalizeTeacher) : [];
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
    const rawPhone = String(teacher.phone || teacher.phoneNumber || teacher.loginMsisdn || '9999999999').replace(/\D/g, '').slice(-10) || '9999999999';

    const payload = {
      employeeCode: teacher.employeeCode || 'AUTO',
      firstName,
      lastName,
      gender,
      dob: toIsoDate(teacher.dob || teacher.dateOfBirth, '1990-01-01'),
      email: teacher.email && String(teacher.email).includes('@') ? teacher.email : undefined,
      phone: rawPhone,
      designation: teacher.designation || teacher.subject || 'Faculty Member',
      department: teacher.department || 'Academic',
      joiningDate: toIsoDate(teacher.joiningDate || teacher.dateOfJoining, new Date().toISOString().split('T')[0]),
      qualification: teacher.qualification || undefined,
      roleId,
      createLogin: Boolean(teacher.createLogin),
      assignments: Array.isArray(teacher.assignments) ? teacher.assignments : [],
    };

    const response = await httpClient.post<any>(API_ROUTES.STAFF, payload);
    const created = response.data?.data || response.data;
    return normalizeTeacher(created);
  },

  async onboardTeacher(payload: CreateTeacherPayload): Promise<TeacherDTO> {
    return this.createTeacher(payload);
  },

  async updateTeacher(id: string, updates: Partial<CreateTeacherPayload | TeacherDTO>): Promise<TeacherDTO> {
    const { firstName, lastName } = splitName(updates.name || updates.employeeName, updates.firstName, updates.lastName);
    const rawPhone = String(updates.phone || updates.phoneNumber || updates.loginMsisdn || '').replace(/\D/g, '').slice(-10);

    const payload: any = {
      firstName,
      lastName,
      designation: updates.designation || updates.subject,
      department: updates.department,
    };
    if (rawPhone.length >= 5) payload.phone = rawPhone;
    if (updates.salaryGrade !== undefined) payload.salaryGrade = updates.salaryGrade;
    if (updates.roleId) payload.roleId = updates.roleId;
    if (Array.isArray(updates.assignments)) payload.assignments = updates.assignments;

    const response = await httpClient.put<any>(`${API_ROUTES.STAFF}/${encodeURIComponent(id)}`, payload);
    const updated = response.data?.data || response.data;
    return normalizeTeacher(updated);
  },

  async updateTeacherStatus(id: string, status: 'ACTIVE' | 'ON_LEAVE' | 'RESIGNED' | 'TERMINATED'): Promise<TeacherDTO> {
    const response = await httpClient.patch<any>(`${API_ROUTES.STAFF}/${encodeURIComponent(id)}/status`, { status });
    const updated = response.data?.data || response.data;
    return normalizeTeacher(updated);
  },

  async deleteTeacher(id: string): Promise<{ success: boolean }> {
    await httpClient.delete(`${API_ROUTES.STAFF}/${encodeURIComponent(id)}`);
    return { success: true };
  },

  async getLeaves(params: { status?: string; staffId?: string } = {}): Promise<any[]> {
    const res = await httpClient.get<any>(API_ROUTES.LEAVES, { params });
    return res.data?.data?.items || res.data?.items || [];
  },

  async applyLeave(payload: { type: string; fromDate: string; toDate: string; reason: string; halfDay?: boolean }): Promise<any> {
    const res = await httpClient.post<any>(API_ROUTES.LEAVES, payload);
    return res.data?.data || res.data;
  },

  async decideLeave(leaveId: string, decision: 'APPROVED' | 'REJECTED', note?: string): Promise<any> {
    const res = await httpClient.post<any>(`${API_ROUTES.LEAVES}/${leaveId}/decision`, { decision, note });
    return res.data?.data || res.data;
  },
};

export default teacherService;
