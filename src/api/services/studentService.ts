import httpClient from '../httpClient';

export interface StudentMedicalProfile {
  heightCm?: number | string;
  weightKg?: number | string;
  allergies?: string;
  chronicConditions?: string;
  medications?: string;
  doctorName?: string;
  doctorPhone?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
}

export interface StudentPortalProvisioning {
  guardianAccountCreated: boolean;
  guardianEmailSent: boolean;
  studentAccountCreated: boolean;
  warnings: string[];
}

export interface StudentDTO {
  id: string;
  name: string;
  firstName?: string;
  lastName?: string;
  admissionNo?: string;
  rollNo?: string;
  rollNumber?: string;
  grade?: string;
  class?: string;
  classId?: string;
  section?: string;
  sectionId?: string;
  sessionId?: string;
  batchCode?: string;
  email?: string;
  guardianEmail?: string;
  altEmail?: string;
  phone?: string;
  smsContactNumber?: string;
  studentPhoneNumber?: string;
  status?: 'Active' | 'Inactive' | 'Suspended' | 'Transferred' | 'Alumni' | string;
  gender?: string;
  dob?: string;
  dateOfBirth?: string;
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
  city?: string;
  state?: string;
  pinCode?: string;
  avatar?: string;
  photoUrl?: string;
  signatureImage?: string;
  isPromoted?: boolean;
  isBlocked?: boolean;
  extendedProfile?: Record<string, any>;
  medical?: StudentMedicalProfile;
  documents?: any[];
  portalProvisioning?: StudentPortalProvisioning;
  [key: string]: any;
}

export interface StudentFilterParams {
  search?: string;
  q?: string;
  grade?: string;
  classId?: string;
  sectionId?: string;
  sessionId?: string;
  status?: string;
  isPromoted?: boolean;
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

export function normalizeStudentFromApi(raw: any): StudentDTO {
  const fullName = raw.fullName || raw.name || [raw.firstName, raw.lastName].filter(Boolean).join(' ') || 'Student';
  const guardians = Array.isArray(raw.guardians) ? raw.guardians : [];
  const primaryGuardian = guardians.find((g: any) => g.isPrimary) || guardians[0];
  const fatherGuardian = guardians.find((g: any) => String(g.relation || '').toUpperCase() === 'FATHER');
  const motherGuardian = guardians.find((g: any) => String(g.relation || '').toUpperCase() === 'MOTHER');
  const feeDue = Number(raw.feeDue || 0);
  const rawAddr = raw.address;
  const addrObj = typeof rawAddr === 'object' && rawAddr !== null ? rawAddr : { line1: String(rawAddr || '') };
  const addrString = [addrObj.line1, addrObj.city, addrObj.state, addrObj.pincode].filter(Boolean).join(', ');
  const ext = (raw.extendedProfile && typeof raw.extendedProfile === 'object') ? raw.extendedProfile : {};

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
    sessionId: raw.sessionId || '',
    batchCode: raw.sessionId || raw.batchCode || '',
    email: raw.email || '',
    guardianEmail: primaryGuardian?.email || '',
    altEmail: ext.altEmail || '',
    phone: ext.studentPhone || raw.phone || primaryGuardian?.phone || '',
    smsContactNumber: primaryGuardian?.phone || '',
    studentPhoneNumber: ext.studentPhone || '',
    guardian: primaryGuardian?.name || raw.guardian || '',
    guardianName: primaryGuardian?.name || '',
    guardianPhone: primaryGuardian?.phone || '',
    fatherName: ext.father?.name || fatherGuardian?.name || primaryGuardian?.name || '',
    fatherOccupation: ext.father?.occupation || fatherGuardian?.occupation || '',
    fatherPhone: ext.father?.phone || fatherGuardian?.phone || '',
    fatherEmail: ext.father?.email || fatherGuardian?.email || '',
    motherName: ext.mother?.name || motherGuardian?.name || '',
    motherOccupation: ext.mother?.occupation || motherGuardian?.occupation || '',
    motherPhone: ext.mother?.phone || motherGuardian?.phone || '',
    motherEmail: ext.mother?.email || motherGuardian?.email || '',
    primaryGuardian: primaryGuardian?.relation ? String(primaryGuardian.relation).charAt(0) + String(primaryGuardian.relation).slice(1).toLowerCase() : 'Father',
    status: normalizeStatusToUi(raw.status),
    isPromoted: Boolean(raw.isPromoted),
    isBlocked: String(raw.status || '').toUpperCase() === 'SUSPENDED',
    feeDue,
    feeStatus: feeDue > 0 ? 'Pending' : 'Paid',
    attendancePercent: Number(raw.attendancePercent || 0),
    address: addrObj.line1 || addrString,
    rawAddress: addrObj,
    city: addrObj.city || '',
    state: addrObj.state || '',
    pinCode: addrObj.pincode || '',
    permAddress: ext.permanentAddress?.line1 || '',
    permCity: ext.permanentAddress?.city || '',
    permState: ext.permanentAddress?.state || '',
    permPinCode: ext.permanentAddress?.pincode || '',
    secondLanguage: ext.secondLanguage || '',
    nationality: ext.nationality || 'Indian',
    religion: ext.religion || '',
    caste: ext.caste || '',
    aadharNumber: ext.aadhaarNumber || '',
    prevSchoolName: ext.previousSchool?.schoolName || '',
    lastClassPassed: ext.previousSchool?.lastClassPassed || '',
    tcNumber: ext.previousSchool?.tcNumber || '',
    admissionFormNumber: ext.admissionMeta?.formNumber || '',
    admissionRegNumber: ext.admissionMeta?.regNumber || '',
    tRegNo: ext.admissionMeta?.tRegNo || '',
    entranceRegNo: ext.admissionMeta?.entranceRegNo || '',
    signatureImage: ext.signatureUrl || '',
    medical: ext.medical || raw.medical || {},
    extendedProfile: ext,
    dateOfBirth: raw.dob || '',
    avatar: raw.photoUrl || raw.avatar || '',
    photoUrl: raw.photoUrl || raw.avatar || '',
    documents: Array.isArray(raw.documents) ? raw.documents : [],
    ...(raw.portalProvisioning ? { portalProvisioning: raw.portalProvisioning } : {}),
  };
}

function toIsoDate(val?: string, fallback = '2012-01-01'): string {
  if (!val) return fallback;
  const s = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const d = new Date(s);
  return isNaN(d.getTime()) ? fallback : d.toISOString().split('T')[0];
}

export function splitName(full?: string, first?: string, last?: string) {
  const fullTrimmed = full ? String(full).trim() : '';
  const combinedExisting = [first?.trim(), last?.trim()].filter(Boolean).join(' ');
  if (first && last !== undefined && (!fullTrimmed || fullTrimmed === combinedExisting)) {
    return { firstName: first.trim(), lastName: last.trim() };
  }
  const parts = (fullTrimmed || combinedExisting || 'Student User').split(/\s+/);
  const firstName = parts[0] || 'Student';
  const lastName = parts.slice(1).join(' ') || '-';
  return { firstName, lastName };
}

async function resolveClassAndSectionIds(
  explicitClassId?: string,
  gradeOrClass?: string,
  explicitSectionId?: string,
  sectionName?: string,
) {
  try {
    const res = await httpClient.get<any>('/api/academic/classes');
    const items = res.data?.data?.items || res.data?.items || res.data?.data || res.data || [];
    if (!Array.isArray(items) || items.length === 0) {
      return {
        classId: explicitClassId || gradeOrClass || 'cls_default',
        sectionId: explicitSectionId || sectionName || 'sec_default',
      };
    }
    const byGrade =
      gradeOrClass && gradeOrClass !== 'Unassigned'
        ? items.find(
            (c: any) =>
              c.id === gradeOrClass ||
              c.name?.toLowerCase() === String(gradeOrClass).toLowerCase() ||
              c.grade?.toLowerCase() === String(gradeOrClass).toLowerCase(),
          )
        : undefined;
    const byExplicit = explicitClassId ? items.find((c: any) => c.id === explicitClassId) : undefined;
    const targetCls = byGrade || byExplicit || items[0];
    const sections = Array.isArray(targetCls?.sections) ? targetCls.sections : [];
    const targetSec =
      (explicitSectionId && sections.find((s: any) => s.id === explicitSectionId)) ||
      sections.find(
        (s: any) =>
          s.id === sectionName ||
          s.name?.toLowerCase() === String(sectionName || '').toLowerCase(),
      ) ||
      sections[0];
    return {
      classId: targetCls?.id || explicitClassId || gradeOrClass || 'cls_default',
      sectionId: targetSec?.id || explicitSectionId || sectionName || 'sec_default',
    };
  } catch {
    return {
      classId: explicitClassId || gradeOrClass || 'cls_default',
      sectionId: explicitSectionId || sectionName || 'sec_default',
    };
  }
}

export function buildGuardiansArray(payload: Partial<StudentDTO>): any[] {
  const hasFlatGuardianEdits =
    payload.fatherName !== undefined ||
    payload.motherName !== undefined ||
    payload.guardian !== undefined ||
    payload.guardianName !== undefined ||
    payload.primaryGuardian !== undefined ||
    payload.fatherPhone !== undefined ||
    payload.motherPhone !== undefined;
  if (!hasFlatGuardianEdits && Array.isArray(payload.guardians) && payload.guardians.length > 0) {
    return payload.guardians;
  }
  const guardians: any[] = [];
  const primaryChoice = String(payload.primaryGuardian || 'Father').toUpperCase();
  const cleanPhone = (p?: string, fallback = '9999999999') => {
    const digits = String(p || '').replace(/\D/g, '');
    return digits.length >= 5 ? digits.slice(-10) : fallback;
  };
  const cleanEmail = (e?: string) => (e && e.includes('@') ? e.trim() : undefined);

  if (payload.fatherName?.trim()) {
    guardians.push({
      name: payload.fatherName.trim(),
      relation: 'FATHER',
      phone: cleanPhone(payload.fatherPhone || payload.smsContactNumber || payload.guardianPhone || payload.phone),
      email: cleanEmail(payload.fatherEmail || payload.guardianEmail),
      occupation: payload.fatherOccupation || undefined,
      isPrimary: primaryChoice === 'FATHER',
      createLogin: Boolean(payload.createGuardianLogin && primaryChoice === 'FATHER'),
    });
  }
  if (payload.motherName?.trim()) {
    guardians.push({
      name: payload.motherName.trim(),
      relation: 'MOTHER',
      phone: cleanPhone(payload.motherPhone || payload.smsContactNumber || payload.guardianPhone || payload.phone),
      email: cleanEmail(payload.motherEmail),
      occupation: payload.motherOccupation || undefined,
      isPrimary: primaryChoice === 'MOTHER' || guardians.length === 0,
      createLogin: Boolean(payload.createGuardianLogin && (primaryChoice === 'MOTHER' || guardians.length === 0)),
    });
  }
  if (guardians.length === 0) {
    guardians.push({
      name: payload.guardian || payload.guardianName || 'Parent / Guardian',
      relation: 'GUARDIAN',
      phone: cleanPhone(payload.guardianPhone || payload.smsContactNumber || payload.phone),
      email: cleanEmail(payload.guardianEmail || payload.fatherEmail),
      isPrimary: true,
      createLogin: Boolean(payload.createGuardianLogin),
    });
  }
  return guardians;
}

function buildExtendedProfile(payload: Partial<StudentDTO>): Record<string, any> {
  return {
    ...(payload.extendedProfile || {}),
    altEmail: payload.altEmail || undefined,
    studentPhone: payload.studentPhoneNumber || payload.phone || undefined,
    secondLanguage: payload.secondLanguage || undefined,
    nationality: payload.nationality || 'Indian',
    religion: payload.religion || undefined,
    caste: payload.caste || undefined,
    aadhaarNumber: payload.aadharNumber || undefined,
    signatureUrl: payload.signatureImage || undefined,
    permanentAddress: payload.isSameAddress
      ? undefined
      : {
          line1: payload.permAddress || undefined,
          city: payload.permCity || undefined,
          state: payload.permState || undefined,
          pincode: payload.permPinCode || undefined,
        },
    father: payload.fatherName
      ? {
          name: payload.fatherName,
          occupation: payload.fatherOccupation || undefined,
          phone: payload.fatherPhone || undefined,
          email: payload.fatherEmail || undefined,
        }
      : undefined,
    mother: payload.motherName
      ? {
          name: payload.motherName,
          occupation: payload.motherOccupation || undefined,
          phone: payload.motherPhone || undefined,
          email: payload.motherEmail || undefined,
        }
      : undefined,
    previousSchool:
      payload.prevSchoolName || payload.lastClassPassed || payload.tcNumber
        ? {
            schoolName: payload.prevSchoolName || undefined,
            lastClassPassed: payload.lastClassPassed || undefined,
            tcNumber: payload.tcNumber || undefined,
          }
        : undefined,
    admissionMeta:
      payload.admissionFormNumber || payload.admissionRegNumber || payload.tRegNo || payload.entranceRegNo
        ? {
            formNumber: payload.admissionFormNumber || undefined,
            regNumber: payload.admissionRegNumber || undefined,
            tRegNo: payload.tRegNo || undefined,
            entranceRegNo: payload.entranceRegNo || undefined,
          }
        : undefined,
    medical: payload.medical || undefined,
  };
}

export const studentService = {
  async getStudents(params: StudentFilterParams = {}): Promise<StudentDTO[]> {
    try {
      const apiParams: any = {
        pageSize: params.pageSize || params.limit || 200,
        page: params.page || 1,
      };
      if (params.search || params.q) apiParams.q = params.search || params.q;
      if (params.classId) {
        apiParams.classId = params.classId;
      } else if (params.grade && params.grade !== 'all') {
        const resolved = await resolveClassAndSectionIds(undefined, params.grade);
        if (resolved.classId && resolved.classId !== 'cls_default') {
          apiParams.classId = resolved.classId;
        }
      }
      if (params.sectionId) apiParams.sectionId = params.sectionId;
      if (params.sessionId && params.sessionId !== 'all') apiParams.sessionId = params.sessionId;
      if (params.status && params.status !== 'all') apiParams.status = String(params.status).toUpperCase();
      if (params.isPromoted !== undefined) apiParams.isPromoted = params.isPromoted;

      const response = await httpClient.get<any>('/api/students', { params: apiParams });
      const raw = response.data?.data?.items || response.data?.items || response.data?.data || response.data;
      const items: any[] = Array.isArray(raw) ? [...raw] : [];
      const meta = response.data?.data?.meta || response.data?.meta;
      const totalPages = Number(meta?.totalPages || 1);

      if (!params.page && totalPages > 1) {
        const maxPages = Math.min(totalPages, 25);
        for (let p = 2; p <= maxPages; p += 1) {
          const nextRes = await httpClient.get<any>('/api/students', { params: { ...apiParams, page: p } });
          const nextRaw = nextRes.data?.data?.items || nextRes.data?.items || nextRes.data?.data || [];
          if (Array.isArray(nextRaw)) items.push(...nextRaw);
        }
      }

      return items.map(normalizeStudentFromApi);
    } catch (e) {
      console.error('[studentService.getStudents] API request failed.', e);
      return [];
    }
  },

  async getStudentById(id: string): Promise<any> {
    const response = await httpClient.get<any>(`/api/students/${encodeURIComponent(id)}`);
    const payload = response.data?.data || response.data;
    if (payload?.student) {
      return {
        ...payload,
        student: normalizeStudentFromApi(payload.student),
      };
    }
    return normalizeStudentFromApi(payload);
  },

  async getNextAdmissionNo(): Promise<string> {
    const res = await httpClient.get<any>('/api/students/next-admission-no');
    return res.data?.data?.admissionNo || res.data?.admissionNo || '';
  },

  async createStudent(payload: Partial<StudentDTO>): Promise<StudentDTO> {
    const { firstName, lastName } = splitName(payload.name || payload.studentName, payload.firstName, payload.lastName);
    const { classId, sectionId } = await resolveClassAndSectionIds(
      payload.classId,
      payload.grade,
      payload.sectionId,
      payload.classSection || payload.class || payload.section,
    );

    let admissionNo = payload.admissionNo || payload.admissionNumber;
    if (!admissionNo || String(admissionNo).toUpperCase() === 'AUTO') {
      try {
        admissionNo = await this.getNextAdmissionNo();
      } catch {
        // Fallback to locally generated admission number below.
      }
    }
    if (!admissionNo) {
      admissionNo = `ADM-${new Date().getFullYear()}-${String(Math.floor(1000 + (Date.now() % 9000)))}`;
    }

    const rawGender = String(payload.gender || 'MALE').toUpperCase();
    const gender = rawGender === 'FEMALE' ? 'FEMALE' : rawGender === 'OTHER' ? 'OTHER' : 'MALE';

    const addrLine = payload.currentAddress || (typeof payload.address === 'string' ? payload.address : payload.address?.line1);
    const addressPayload = {
      line1: addrLine || undefined,
      city: payload.city || (typeof payload.address === 'object' ? payload.address?.city : undefined),
      state: payload.state || (typeof payload.address === 'object' ? payload.address?.state : undefined),
      pincode: payload.pinCode || (typeof payload.address === 'object' ? payload.address?.pincode : undefined),
    };

    const apiPayload: any = {
      admissionNo,
      rollNo: payload.rollNo || payload.rollNumber || undefined,
      firstName,
      lastName,
      email: payload.email && String(payload.email).includes('@') ? String(payload.email).trim() : undefined,
      gender,
      dob: toIsoDate(payload.dob || payload.dateOfBirth, '2012-01-01'),
      bloodGroup: payload.bloodGroup || undefined,
      classId,
      sectionId,
      sessionId: payload.sessionId || payload.academicYear || undefined,
      admissionDate: toIsoDate(payload.admissionDate || payload.dateOfAdmission, new Date().toISOString().split('T')[0]),
      category: String(payload.category || 'GENERAL').toUpperCase(),
      status: payload.status ? String(payload.status).toUpperCase() : 'ACTIVE',
      photoUrl: payload.photoUrl || payload.avatar || undefined,
      address: addressPayload,
      guardians: buildGuardiansArray(payload),
      extendedProfile: buildExtendedProfile(payload),
      initialDocuments: Array.isArray(payload.initialDocuments) ? payload.initialDocuments : undefined,
      createStudentLogin: Boolean(payload.createStudentLogin),
      createGuardianLogin: Boolean(payload.createGuardianLogin),
      autoAssignFees: Boolean(payload.autoAssignFees),
    };

    const response = await httpClient.post<any>('/api/students', apiPayload);
    const created = response.data?.data || response.data;
    return normalizeStudentFromApi(created);
  },

  async updateStudent(id: string, payload: Partial<StudentDTO>): Promise<StudentDTO> {
    const { firstName, lastName } = splitName(payload.name || payload.studentName, payload.firstName, payload.lastName);
    const { classId, sectionId } = await resolveClassAndSectionIds(
      payload.classId,
      payload.grade,
      payload.sectionId,
      payload.classSection || payload.class || payload.section,
    );
    const rawGender = payload.gender ? String(payload.gender).toUpperCase() : undefined;
    const gender = rawGender === 'FEMALE' ? 'FEMALE' : rawGender === 'OTHER' ? 'OTHER' : rawGender ? 'MALE' : undefined;

    const addrLine = payload.currentAddress || (typeof payload.address === 'string' ? payload.address : payload.address?.line1);
    const apiPayload: any = {
      admissionNo: payload.admissionNo || payload.admissionNumber || undefined,
      firstName,
      lastName,
      email: payload.email !== undefined ? String(payload.email || '').trim() : undefined,
      classId,
      sectionId,
      sessionId: payload.sessionId || payload.academicYear || undefined,
      rollNo: payload.rollNo || payload.rollNumber || undefined,
      bloodGroup: payload.bloodGroup || undefined,
      category: payload.category ? String(payload.category).toUpperCase() : undefined,
      admissionDate: payload.admissionDate || payload.dateOfAdmission ? toIsoDate(payload.admissionDate || payload.dateOfAdmission) : undefined,
      status: payload.status ? String(payload.status).toUpperCase() : undefined,
      photoUrl: payload.photoUrl ?? payload.avatar ?? undefined,
      guardians: buildGuardiansArray(payload),
      extendedProfile: buildExtendedProfile(payload),
      initialDocuments:
        Array.isArray(payload.initialDocuments) && payload.initialDocuments.length > 0
          ? payload.initialDocuments
          : undefined,
      createStudentLogin: typeof payload.createStudentLogin === 'boolean' ? payload.createStudentLogin : undefined,
      createGuardianLogin: typeof payload.createGuardianLogin === 'boolean' ? payload.createGuardianLogin : undefined,
    };
    if (gender) apiPayload.gender = gender;
    if (payload.dob || payload.dateOfBirth) apiPayload.dob = toIsoDate(payload.dob || payload.dateOfBirth);
    if (addrLine !== undefined || payload.city || payload.state || payload.pinCode) {
      apiPayload.address = {
        line1: addrLine || undefined,
        city: payload.city || undefined,
        state: payload.state || undefined,
        pincode: payload.pinCode || undefined,
      };
    }

    const response = await httpClient.put<any>(`/api/students/${encodeURIComponent(id)}`, apiPayload);
    const updated = response.data?.data || response.data;
    return normalizeStudentFromApi(updated);
  },

  async updateStatus(id: string, payload: { status: 'ACTIVE' | 'INACTIVE' | 'TRANSFERRED' | 'ALUMNI' | 'SUSPENDED'; reason?: string; effectiveDate?: string }): Promise<StudentDTO> {
    const res = await httpClient.patch<any>(`/api/students/${encodeURIComponent(id)}/status`, payload);
    const updated = res.data?.data || res.data;
    return normalizeStudentFromApi(updated);
  },

  async bulkUpdateStatus(payload: { studentIds: string[]; status: 'ACTIVE' | 'INACTIVE' | 'TRANSFERRED' | 'ALUMNI' | 'SUSPENDED'; reason?: string; effectiveDate?: string }) {
    const res = await httpClient.post<any>('/api/students/bulk-status', payload);
    return res.data?.data || res.data;
  },

  async autoAssignRollNumbers(payload: { classId: string; sectionId?: string; sortBy?: 'NAME' | 'ADMISSION_NO'; prefix?: string; startFrom?: number; padDigits?: number }) {
    const res = await httpClient.post<any>('/api/students/auto-roll-numbers', payload);
    return res.data?.data || res.data;
  },

  async downloadBatchIdCardsPdf(studentIds: string[]): Promise<void> {
    const res = await httpClient.post('/api/students/id-cards/pdf', { studentIds }, { responseType: 'blob' });
    const blob = new Blob([res.data], { type: 'application/pdf' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Student_ID_Cards_${studentIds.length}.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  },

  async deleteStudent(id: string, permanent = true): Promise<void> {
    await httpClient.delete(`/api/students/${encodeURIComponent(id)}`, {
      params: { permanent: String(permanent) },
    });
  },

  async uploadDocument(studentId: string, name: string, type: string, fileData?: string, sizeBytes?: number): Promise<any> {
    const res = await httpClient.post<any>(`/api/students/${encodeURIComponent(studentId)}/documents`, {
      name,
      type,
      mimeType: type,
      sizeBytes,
      fileData,
    });
    return res.data?.data || res.data;
  },

  async downloadDocument(studentId: string, docId: string, fileName = 'document'): Promise<void> {
    const res = await httpClient.get(`/api/students/${encodeURIComponent(studentId)}/documents/${encodeURIComponent(docId)}`, {
      responseType: 'blob',
    });
    const contentType = String(res.headers?.['content-type'] || 'application/octet-stream');
    const blob = new Blob([res.data], { type: contentType });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  },

  async deleteDocument(studentId: string, docId: string): Promise<void> {
    await httpClient.delete(`/api/students/${encodeURIComponent(studentId)}/documents/${encodeURIComponent(docId)}`);
  },

  async getIncidents(studentId: string): Promise<any[]> {
    const res = await httpClient.get<any>(`/api/students/${encodeURIComponent(studentId)}/incidents`);
    return res.data?.data?.items || res.data?.items || [];
  },

  async createIncident(studentId: string, payload: { title: string; description: string; type: 'Merit' | 'Demerit'; points: number }): Promise<any> {
    const res = await httpClient.post<any>(`/api/students/${encodeURIComponent(studentId)}/incidents`, payload);
    return res.data?.data || res.data;
  },

  async deleteIncident(studentId: string, incidentId: string): Promise<void> {
    await httpClient.delete(`/api/students/${encodeURIComponent(studentId)}/incidents/${encodeURIComponent(incidentId)}`);
  },

  async decideLeave(studentId: string, leaveId: string, payload: { status: 'APPROVED' | 'REJECTED'; decisionNote?: string }): Promise<any> {
    const res = await httpClient.patch<any>(`/api/students/${encodeURIComponent(studentId)}/leaves/${encodeURIComponent(leaveId)}`, payload);
    return res.data?.data || res.data;
  },
};

export default studentService;
