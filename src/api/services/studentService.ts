import httpClient from '../httpClient';

export interface StudentDTO {
  id: string;
  name: string;
  firstName?: string;
  lastName?: string;
  admissionNo?: string;
  rollNo?: string;
  grade?: string;
  class?: string;
  classId?: string;
  section?: string;
  sectionId?: string;
  email?: string;
  phone?: string;
  status?: 'Active' | 'Inactive' | 'Pending' | string;
  gender?: string;
  dob?: string;
  admissionDate?: string;
  guardian?: string;
  guardianName?: string;
  guardianPhone?: string;
  guardians?: any[];
  feeDue?: number;
  feeStatus?: 'Paid' | 'Pending' | 'Partial' | 'Overdue';
  attendancePercent?: number;
  bloodGroup?: string;
  category?: string;
  address?: any;
  avatar?: string;
  [key: string]: any;
}

export interface StudentFilterParams {
  search?: string;
  q?: string;
  grade?: string;
  classId?: string;
  sectionId?: string;
  status?: string;
  page?: number;
  pageSize?: number;
  limit?: number;
}

function normalizeStatusToUi(status?: string): string {
  const up = String(status || 'ACTIVE').toUpperCase();
  if (up === 'ACTIVE') return 'Active';
  if (up === 'INACTIVE') return 'Inactive';
  if (up === 'TRANSFERRED') return 'Transferred';
  if (up === 'ALUMNI') return 'Alumni';
  if (up === 'SUSPENDED') return 'Suspended';
  return 'Active';
}

function normalizeStudentFromApi(raw: any): StudentDTO {
  const fullName = raw.fullName || raw.name || [raw.firstName, raw.lastName].filter(Boolean).join(' ') || 'Student';
  const guardians = Array.isArray(raw.guardians) ? raw.guardians : [];
  const primaryGuardian = guardians.find((g: any) => g.isPrimary) || guardians[0];
  const feeDue = Number(raw.feeDue || 0);
  const addr = typeof raw.address === 'object' && raw.address !== null
    ? [raw.address.line1, raw.address.city, raw.address.state, raw.address.pincode].filter(Boolean).join(', ')
    : String(raw.address || '');

  return {
    ...raw,
    id: String(raw.id),
    name: fullName,
    fullName,
    admissionNo: raw.admissionNo || raw.id,
    enrollmentId: raw.admissionNo || raw.id,
    rollNo: raw.rollNo || '',
    rollNumber: raw.rollNo || '',
    grade: raw.className || raw.grade || 'Unassigned',
    class: raw.sectionName || raw.class || 'A',
    section: raw.sectionName || 'A',
    classId: raw.classId || '',
    sectionId: raw.sectionId || '',
    email: raw.email || primaryGuardian?.email || '',
    phone: raw.phone || primaryGuardian?.phone || '',
    guardian: primaryGuardian?.name || raw.guardian || '',
    guardianName: primaryGuardian?.name || '',
    guardianPhone: primaryGuardian?.phone || '',
    status: normalizeStatusToUi(raw.status),
    feeDue,
    feeStatus: feeDue > 0 ? 'Pending' : 'Paid',
    attendancePercent: Number(raw.attendancePercent || 0),
    address: addr,
    dateOfBirth: raw.dob || '',
    avatar: raw.photoUrl || raw.avatar || '',
  };
}

function toIsoDate(val?: string, fallback = '2012-01-01'): string {
  if (!val) return fallback;
  const s = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const d = new Date(s);
  return isNaN(d.getTime()) ? fallback : d.toISOString().split('T')[0];
}

function splitName(full?: string, first?: string, last?: string) {
  if (first && last) return { firstName: first.trim(), lastName: last.trim() };
  const parts = String(full || 'Student User').trim().split(/\s+/);
  const firstName = parts[0] || 'Student';
  const lastName = parts.slice(1).join(' ') || '-';
  return { firstName, lastName };
}

async function resolveClassAndSectionIds(gradeOrClassId?: string, sectionOrSectionId?: string) {
  try {
    const res = await httpClient.get<any>('/api/academic/classes');
    const items = res.data?.data?.items || res.data?.items || res.data?.data || res.data || [];
    if (!Array.isArray(items) || items.length === 0) {
      return { classId: gradeOrClassId || 'cls_default', sectionId: sectionOrSectionId || 'sec_default' };
    }
    const targetCls =
      items.find((c: any) => c.id === gradeOrClassId || c.name?.toLowerCase() === String(gradeOrClassId || '').toLowerCase()) ||
      items[0];
    const sections = Array.isArray(targetCls?.sections) ? targetCls.sections : [];
    const targetSec =
      sections.find((s: any) => s.id === sectionOrSectionId || s.name?.toLowerCase() === String(sectionOrSectionId || '').toLowerCase()) ||
      sections[0];
    return {
      classId: targetCls?.id || gradeOrClassId || 'cls_default',
      sectionId: targetSec?.id || sectionOrSectionId || 'sec_default',
    };
  } catch {
    return { classId: gradeOrClassId || 'cls_default', sectionId: sectionOrSectionId || 'sec_default' };
  }
}

export const studentService = {
  async getStudents(params: StudentFilterParams = {}): Promise<StudentDTO[]> {
    try {
      const apiParams: any = {
        pageSize: params.pageSize || params.limit || 200,
        page: params.page || 1,
      };
      if (params.search || params.q) apiParams.q = params.search || params.q;
      if (params.classId) apiParams.classId = params.classId;
      if (params.sectionId) apiParams.sectionId = params.sectionId;
      if (params.status && params.status !== 'all') apiParams.status = String(params.status).toUpperCase();

      const response = await httpClient.get<any>('/api/students', { params: apiParams });
      const raw = response.data?.data?.items || response.data?.items || response.data?.data || response.data;
      return Array.isArray(raw) ? raw.map(normalizeStudentFromApi) : [];
    } catch (e) {
      console.error('[studentService.getStudents] API request failed.', e);
      return [];
    }
  },

  async getStudentById(id: string): Promise<any> {
    const response = await httpClient.get<any>(`/api/students/${id}`);
    const payload = response.data?.data || response.data;
    if (payload?.student) {
      return {
        ...payload,
        student: normalizeStudentFromApi(payload.student),
      };
    }
    return normalizeStudentFromApi(payload);
  },

  async createStudent(payload: Partial<StudentDTO>): Promise<StudentDTO> {
    const { firstName, lastName } = splitName(payload.name || payload.studentName, payload.firstName, payload.lastName);
    const { classId, sectionId } = await resolveClassAndSectionIds(
      payload.classId || payload.grade,
      payload.sectionId || payload.class || payload.section,
    );

    let admissionNo = payload.admissionNo;
    if (!admissionNo) {
      try {
        const nextRes = await httpClient.get<any>('/api/students/next-admission-no');
        admissionNo = nextRes.data?.data?.admissionNo || nextRes.data?.admissionNo;
      } catch {}
    }
    if (!admissionNo) {
      admissionNo = `ADM-${new Date().getFullYear()}-${String(Math.floor(1000 + (Date.now() % 9000)))}`;
    }

    const rawGender = String(payload.gender || 'MALE').toUpperCase();
    const gender = rawGender === 'FEMALE' ? 'FEMALE' : rawGender === 'OTHER' ? 'OTHER' : 'MALE';
    const guardianPhone = String(payload.guardianPhone || payload.phone || '9999999999').replace(/\D/g, '').slice(-10) || '9999999999';
    const guardianName = payload.guardian || payload.guardianName || payload.fatherName || 'Parent / Guardian';

    const apiPayload = {
      admissionNo,
      rollNo: payload.rollNo || payload.rollNumber || undefined,
      firstName,
      lastName,
      gender,
      dob: toIsoDate(payload.dob || payload.dateOfBirth, '2012-01-01'),
      bloodGroup: payload.bloodGroup || undefined,
      classId,
      sectionId,
      admissionDate: toIsoDate(payload.admissionDate, new Date().toISOString().split('T')[0]),
      category: String(payload.category || 'GENERAL').toUpperCase(),
      address: typeof payload.address === 'object' ? payload.address : { line1: String(payload.address || '') },
      guardians: Array.isArray(payload.guardians) && payload.guardians.length > 0
        ? payload.guardians
        : [{
            name: guardianName,
            relation: 'FATHER',
            phone: guardianPhone,
            email: payload.email && payload.email.includes('@') ? payload.email : undefined,
            isPrimary: true,
          }],
    };

    const response = await httpClient.post<any>('/api/students', apiPayload);
    const created = response.data?.data || response.data;
    return normalizeStudentFromApi(created);
  },

  async updateStudent(id: string, payload: Partial<StudentDTO>): Promise<StudentDTO> {
    const { firstName, lastName } = splitName(payload.name || payload.studentName, payload.firstName, payload.lastName);
    const { classId, sectionId } = await resolveClassAndSectionIds(
      payload.classId || payload.grade,
      payload.sectionId || payload.class || payload.section,
    );
    const rawGender = payload.gender ? String(payload.gender).toUpperCase() : undefined;
    const gender = rawGender === 'FEMALE' ? 'FEMALE' : rawGender === 'OTHER' ? 'OTHER' : rawGender ? 'MALE' : undefined;

    const apiPayload: any = {
      firstName,
      lastName,
      classId,
      sectionId,
      rollNo: payload.rollNo || payload.rollNumber || undefined,
      bloodGroup: payload.bloodGroup || undefined,
    };
    if (gender) apiPayload.gender = gender;
    if (payload.dob || payload.dateOfBirth) apiPayload.dob = toIsoDate(payload.dob || payload.dateOfBirth);
    if (payload.address !== undefined) {
      apiPayload.address = typeof payload.address === 'object' ? payload.address : { line1: String(payload.address || '') };
    }

    const response = await httpClient.put<any>(`/api/students/${id}`, apiPayload);
    const updated = response.data?.data || response.data;
    return normalizeStudentFromApi(updated);
  },

  async deleteStudent(id: string): Promise<void> {
    await httpClient.delete(`/api/students/${id}`);
  },

  async uploadDocument(studentId: string, name: string, type: string): Promise<any> {
    const res = await httpClient.post<any>(`/api/students/${studentId}/documents`, { name, type });
    return res.data?.data || res.data;
  },

  async deleteDocument(studentId: string, docId: string): Promise<void> {
    await httpClient.delete(`/api/students/${studentId}/documents/${docId}`);
  },

  async getIncidents(studentId: string): Promise<any[]> {
    const res = await httpClient.get<any>(`/api/students/${studentId}/incidents`);
    return res.data?.data?.items || res.data?.items || [];
  },

  async createIncident(studentId: string, payload: { title: string; description: string; type: 'Merit' | 'Demerit'; points: number }): Promise<any> {
    const res = await httpClient.post<any>(`/api/students/${studentId}/incidents`, payload);
    return res.data?.data || res.data;
  },

  async deleteIncident(studentId: string, incidentId: string): Promise<void> {
    await httpClient.delete(`/api/students/${studentId}/incidents/${incidentId}`);
  },
};

export default studentService;
