import httpClient from '../httpClient';
import { Department, ClassGroup, SetupSubject, GradeScale, WorkingDaysConfig, BellPeriod, Classroom, SchoolHouse } from '../../features/academic-setup/Constants';

import { normalizeClasses } from '../../utils/classUtils';
import { normalizeDepartments } from '../../utils/departmentUtils';

export { normalizeDepartments, normalizeClasses };

export function normalizeSubjects(raw: any): SetupSubject[] {
  const list = Array.isArray(raw)
    ? raw
    : Array.isArray(raw?.items)
    ? raw.items
    : Array.isArray(raw?.data?.items)
    ? raw.data.items
    : Array.isArray(raw?.data)
    ? raw.data
    : [];

  return list.map((s: any, idx: number) => ({
    id: s.id || `sbj_${Date.now()}_${idx}`,
    name: s.name || '',
    code: (s.code || '').toUpperCase(),
    type: s.type || 'THEORY',
    isElective: Boolean(s.isElective || s.type === 'Elective'),
    departmentId: s.departmentId || null,
    maxMarks: Number(s.maxMarks) || 100,
    passingMarks: Number(s.passingMarks) || 35,
    periodsPerWeek: Number(s.periodsPerWeek) || 5,
    description: s.description || '',
  }));
}

/**
 * Department Request Payload Schema (aligns with POST/PUT backend API contracts)
 */
export interface DepartmentPayload {
  name: string;
  code?: string;
  category?: string;
  description?: string;
  hodTeacherId?: string | null;
  hodApprovalRequired?: boolean;
  teacherIds?: string[];
  status?: string;
}

/**
 * Section Request Payload Schemas (aligns with POST/PUT backend API contracts)
 */
export interface CreateSectionPayload {
  gradeId: string;
  academicYearId: string;
  name: string;
  capacity: number;
}

export interface UpdateSectionPayload {
  gradeId: string;
  academicYearId: string;
  name: string;
  classTeacherId?: string | null;
  capacity: number;
}

// Centralized API routes for Academic domain
const API_ROUTES = {
  DEPARTMENTS: '/api/v1/departments',
  DEPARTMENTS_ALT: '/api/academic/departments',
  CLASSES: '/api/academic/classes',
  SECTIONS: '/api/academic/sections',
  SUBJECTS: '/api/academic/subjects',
} as const;

export const academicService = {
  /**
   * GET /api/v1/departments or /api/academic/departments
   * Fetches all departments directly from backend API.
   */
  async getDepartments(): Promise<Department[]> {
    try {
      const response = await httpClient.get<any>(API_ROUTES.DEPARTMENTS);
      return normalizeDepartments(response.data);
    } catch (err: any) {
      if (err?.response?.status === 404 || err?.status === 404) {
        try {
          const fallbackRes = await httpClient.get<any>(API_ROUTES.DEPARTMENTS_ALT);
          return normalizeDepartments(fallbackRes.data);
        } catch (err2: any) {
          if (err2?.response?.status === 404 || err2?.status === 404) {
            const fallbackRes2 = await httpClient.get<any>('/departments');
            return normalizeDepartments(fallbackRes2.data);
          }
          throw err2;
        }
      }
      throw err;
    }
  },

  /**
   * POST /api/v1/departments
   * Creates a new department.
   */
  async createDepartment(payload: DepartmentPayload): Promise<Department> {
    try {
      const response = await httpClient.post<any>(API_ROUTES.DEPARTMENTS, payload);
      const data = response.data?.data || response.data?.department || response.data;
      const normalized = normalizeDepartments([data]);
      return normalized[0] || data;
    } catch (err: any) {
      if (err?.response?.status === 404 || err?.status === 404) {
        const fallbackRes = await httpClient.post<any>(API_ROUTES.DEPARTMENTS_ALT, payload);
        const data = fallbackRes.data?.data || fallbackRes.data?.department || fallbackRes.data;
        const normalized = normalizeDepartments([data]);
        return normalized[0] || data;
      }
      throw err;
    }
  },

  /**
   * PUT /api/v1/departments/:id
   * Updates an existing department.
   */
  async updateDepartment(id: string, payload: DepartmentPayload): Promise<Department> {
    try {
      const response = await httpClient.put<any>(`${API_ROUTES.DEPARTMENTS}/${id}`, payload);
      const data = response.data?.data || response.data?.department || response.data;
      const normalized = normalizeDepartments([data]);
      return normalized[0] || data;
    } catch (err: any) {
      if (err?.response?.status === 404 || err?.status === 404) {
        const fallbackRes = await httpClient.put<any>(`${API_ROUTES.DEPARTMENTS_ALT}/${id}`, payload);
        const data = fallbackRes.data?.data || fallbackRes.data?.department || fallbackRes.data;
        const normalized = normalizeDepartments([data]);
        return normalized[0] || data;
      }
      throw err;
    }
  },

  /**
   * DELETE /api/v1/departments/:id
   * Deletes a department by ID.
   */
  async deleteDepartment(id: string): Promise<void> {
    try {
      await httpClient.delete(`${API_ROUTES.DEPARTMENTS}/${id}`);
    } catch (err: any) {
      if (err?.response?.status === 404 || err?.status === 404) {
        await httpClient.delete(`${API_ROUTES.DEPARTMENTS_ALT}/${id}`);
        return;
      }
      throw err;
    }
  },

  /**
   * Helper method to save department (determines whether to invoke POST or PUT).
   */
  async saveDepartment(department: Partial<Department>): Promise<Department> {
    const payload: DepartmentPayload = {
      name: department.name || '',
      code: department.code || undefined,
      category: department.category || 'ACADEMIC',
      description: department.description || '',
      hodTeacherId: department.hodTeacherId || department.hodId || null,
      hodApprovalRequired: Boolean(department.hodApprovalRequired),
      teacherIds: Array.isArray(department.teacherIds) ? department.teacherIds : [],
      status: department.status ? (department.status.toUpperCase() === 'ACTIVE' || department.status === 'Active' ? 'ACTIVE' : 'INACTIVE') : 'ACTIVE',
    };

    if (department.id && !department.id.startsWith('temp_') && !department.id.startsWith('dep_temp_') && !department.id.startsWith('dept_')) {
      return this.updateDepartment(department.id, payload);
    }
    return this.createDepartment(payload);
  },

  /**
   * GET /api/v1/academic/classes or /api/academic/classes
   * Fetches all classes directly from backend API.
   */
  async getClasses(): Promise<ClassGroup[]> {
    try {
      const response = await httpClient.get<any>(API_ROUTES.CLASSES);
      return normalizeClasses(response.data);
    } catch (err: any) {
      if (err?.response?.status === 404 || err?.status === 404) {
        try {
          const fallbackRes = await httpClient.get<any>('/api/v1/academic/classes');
          return normalizeClasses(fallbackRes.data);
        } catch (err2: any) {
          if (err2?.response?.status === 404 || err2?.status === 404) {
            try {
              const fallbackRes2 = await httpClient.get<any>('/academic/classes');
              return normalizeClasses(fallbackRes2.data);
            } catch (err3: any) {
              if (err3?.response?.status === 404 || err3?.status === 404) {
                const fallbackRes3 = await httpClient.get<any>('/api/v1/classes');
                return normalizeClasses(fallbackRes3.data);
              }
              throw err3;
            }
          }
          throw err2;
        }
      }
      throw err;
    }
  },

  /**
   * POST /api/academic/classes
   * Creates a new grade/class.
   */
  async createClass(payload: { name?: string; grade?: string; displayOrder?: number; sequenceOrder?: number; stream?: string; sections?: any[] }): Promise<ClassGroup> {
    try {
      const response = await httpClient.post<any>(API_ROUTES.CLASSES, payload);
      const data = response.data?.data || response.data?.class || response.data;
      const normalized = normalizeClasses([data]);
      return normalized[0] || data;
    } catch (err: any) {
      if (err?.response?.status === 404 || err?.status === 404) {
        const fallbackRes = await httpClient.post<any>('/api/v1/academic/classes', payload);
        const data = fallbackRes.data?.data || fallbackRes.data?.class || fallbackRes.data;
        const normalized = normalizeClasses([data]);
        return normalized[0] || data;
      }
      throw err;
    }
  },

  /**
   * PUT /api/academic/classes/:id
   * Updates an existing grade/class.
   */
  async updateClass(id: string, payload: { name?: string; grade?: string; displayOrder?: number; sequenceOrder?: number; stream?: string; sections?: any[] }): Promise<ClassGroup> {
    try {
      const response = await httpClient.put<any>(`${API_ROUTES.CLASSES}/${id}`, payload);
      const data = response.data?.data || response.data?.class || response.data;
      const normalized = normalizeClasses([data]);
      return normalized[0] || data;
    } catch (err: any) {
      if (err?.response?.status === 404 || err?.status === 404) {
        const fallbackRes = await httpClient.put<any>(`/api/v1/academic/classes/${id}`, payload);
        const data = fallbackRes.data?.data || fallbackRes.data?.class || fallbackRes.data;
        const normalized = normalizeClasses([data]);
        return normalized[0] || data;
      }
      throw err;
    }
  },

  /**
   * DELETE /api/academic/classes/:id
   * Deletes a grade/class by ID.
   */
  async deleteClass(id: string): Promise<void> {
    await httpClient.delete(`${API_ROUTES.CLASSES}/${id}`);
  },

  /**
   * Helper method to save class (determines whether to invoke POST or PUT).
   */
  async saveClass(cls: Partial<ClassGroup>): Promise<ClassGroup> {
    const sanitizedSeq = Math.max(1, Number(cls.sequenceOrder) || 1);
    const formattedSections = Array.isArray(cls.sections)
      ? cls.sections.map((s: any) => ({
        ...(s.id && !s.id.startsWith('sec_temp_') ? { id: s.id } : {}),
        name: typeof s === 'string' ? s : s.name,
        capacity: Number(s.capacity) || 40,
        classTeacherId: s.classTeacherId || null,
      }))
      : [];

    const payload = {
      name: cls.name || '',
      grade: cls.name || '',
      departmentId: cls.departmentId || null,
      displayOrder: sanitizedSeq,
      sequenceOrder: sanitizedSeq,
      stream: cls.stream || 'General',
      sections: formattedSections,
    };

    if (cls.id && !cls.id.startsWith('temp_') && !cls.id.startsWith('class_')) {
      return this.updateClass(cls.id, payload);
    }
    return this.createClass(payload);
  },

  /**
   * POST /api/academic/sections
   * Creates new section(s) for a grade in an academic year.
   */
  async createSection(payload: CreateSectionPayload): Promise<any> {
    const response = await httpClient.post(API_ROUTES.SECTIONS, payload);
    return response.data;
  },

  /**
   * PUT /api/academic/sections/:sectionId
   * Updates an existing section.
   */
  async updateSection(sectionId: string, payload: UpdateSectionPayload): Promise<any> {
    const response = await httpClient.put(`${API_ROUTES.SECTIONS}/${sectionId}`, payload);
    return response.data;
  },

  /**
   * DELETE /api/academic/sections/:sectionId
   * Deletes a section by ID.
   */
  async deleteSection(sectionId: string): Promise<void> {
    await httpClient.delete(`${API_ROUTES.SECTIONS}/${sectionId}`);
  },

  /**
   * GET /api/academic/subjects
   * Fetches all subjects directly from backend API.
   */
  async getSubjects(): Promise<SetupSubject[]> {
    try {
      const response = await httpClient.get<any>(API_ROUTES.SUBJECTS);
      return normalizeSubjects(response.data);
    } catch (err: any) {
      if (err?.response?.status === 404 || err?.status === 404) {
        const fallback = await httpClient.get<any>('/api/v1/academic/subjects');
        return normalizeSubjects(fallback.data);
      }
      throw err;
    }
  },

  async createSubject(payload: Omit<SetupSubject, 'id'>): Promise<SetupSubject> {
    const response = await httpClient.post<any>(API_ROUTES.SUBJECTS, payload);
    const data = response.data?.data || response.data;
    return normalizeSubjects([data])[0] || (data as SetupSubject);
  },

  async updateSubject(id: string, payload: Partial<SetupSubject>): Promise<SetupSubject> {
    const response = await httpClient.put<any>(`${API_ROUTES.SUBJECTS}/${id}`, payload);
    const data = response.data?.data || response.data;
    return normalizeSubjects([data])[0] || (data as SetupSubject);
  },

  async deleteSubject(id: string): Promise<void> {
    await httpClient.delete(`${API_ROUTES.SUBJECTS}/${id}`);
  },

  async assignClassSubjects(classId: string, subjectIds: string[]): Promise<ClassGroup> {
    const response = await httpClient.put<any>(`${API_ROUTES.CLASSES}/${classId}/subjects`, { subjectIds });
    const data = response.data?.data || response.data;
    return normalizeClasses([data])[0] || (data as ClassGroup);
  },

  async getGradeScales(): Promise<GradeScale[]> {
    const normalizeList = (raw: any): GradeScale[] => {
      const list = Array.isArray(raw)
        ? raw
        : Array.isArray(raw?.items)
        ? raw.items
        : Array.isArray(raw?.data?.items)
        ? raw.data.items
        : Array.isArray(raw?.data)
        ? raw.data
        : [];
      return list.map((g: any, idx: number) => ({
        id: g.id || `grs_${Date.now()}_${idx}`,
        name: g.name || 'Grading Scale',
        description: g.description || '',
        type: g.type || 'GRADE_POINT',
        isDefault: Boolean(g.isDefault),
        applicableClassIds: Array.isArray(g.applicableClassIds) ? g.applicableClassIds : [],
        bands: Array.isArray(g.bands) ? g.bands : [],
      }));
    };

    try {
      const response = await httpClient.get<any>('/api/academic/grade-scales');
      return normalizeList(response.data);
    } catch (err: any) {
      if (err?.response?.status === 404 || err?.status === 404) {
        const fallback = await httpClient.get<any>('/api/v1/academic/grade-scales');
        return normalizeList(fallback.data);
      }
      throw err;
    }
  },

  async upsertGradeScale(gradeScaleId: string, payload: Omit<GradeScale, 'id'>): Promise<GradeScale> {
    const response = await httpClient.put<any>(`/api/academic/grade-scales/${gradeScaleId}`, payload);
    const data = response.data?.data || response.data;
    return {
      ...data,
      id: data?.id || gradeScaleId,
      name: data?.name || payload.name,
      type: data?.type || payload.type || 'GRADE_POINT',
      bands: Array.isArray(data?.bands) ? data.bands : payload.bands,
    };
  },

  async deleteGradeScale(gradeScaleId: string): Promise<void> {
    await httpClient.delete(`/api/academic/grade-scales/${gradeScaleId}`);
  },

  async getPeriods(): Promise<WorkingDaysConfig> {
    const response = await httpClient.get<any>('/api/timetable/periods');
    const raw = response.data?.data || response.data || {};
    const items = Array.isArray(raw.items) ? raw.items : [];
    const workingDaysNums: number[] = Array.isArray(raw.workingDays) ? raw.workingDays : [1, 2, 3, 4, 5, 6];
    const dayMap: Record<number, keyof WorkingDaysConfig['days']> = {
      1: 'Mon', 2: 'Tue', 3: 'Wed', 4: 'Thu', 5: 'Fri', 6: 'Sat', 7: 'Sun',
    };
    const days: WorkingDaysConfig['days'] = {
      Mon: false, Tue: false, Wed: false, Thu: false, Fri: false, Sat: false, Sun: false,
    };
    workingDaysNums.forEach((n) => {
      const k = dayMap[n];
      if (k) days[k] = true;
    });

    const periods: BellPeriod[] = items.map((p: any, idx: number) => ({
      id: p.id || `per_${idx + 1}`,
      order: Number(p.order) || idx + 1,
      label: p.name || p.label || `Period ${idx + 1}`,
      startTime: p.startTime || '08:30',
      endTime: p.endTime || '09:15',
      type: p.isBreak ? ((p.name || '').toLowerCase().includes('lunch') ? 'LUNCH' : 'BREAK') : 'CLASS',
    }));

    return { wingName: 'Default Schedule', days, periods };
  },

  async savePeriods(config: WorkingDaysConfig): Promise<WorkingDaysConfig> {
    const dayNumMap: Record<keyof WorkingDaysConfig['days'], number> = {
      Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7,
    };
    const workingDays = (Object.keys(config.days) as Array<keyof WorkingDaysConfig['days']>)
      .filter((d) => config.days[d])
      .map((d) => dayNumMap[d]);

    const periodsPayload = config.periods.map((p, idx) => ({
      id: p.id,
      name: p.label || `Period ${idx + 1}`,
      startTime: p.startTime,
      endTime: p.endTime,
      isBreak: p.type === 'BREAK' || p.type === 'LUNCH' || p.type === 'ASSEMBLY',
      order: idx + 1,
    }));

    await httpClient.put('/api/timetable/periods', {
      workingDays: workingDays.length > 0 ? workingDays : [1, 2, 3, 4, 5],
      periods: periodsPayload,
    });
    return config;
  },

  // ----------------------------------------------------
  // STUDENT SECTION MAPPING, ROLL NUMBERS & PROMOTION
  // ----------------------------------------------------

  async assignStudentsToSection(sectionId: string, studentIds: string[]): Promise<any> {
    const res = await httpClient.post(`/api/academic/sections/${sectionId}/students/assign`, { studentIds });
    return res.data;
  },

  async unassignStudentsFromSection(sectionId: string, studentIds: string[]): Promise<any> {
    const res = await httpClient.post(`/api/academic/sections/${sectionId}/students/unassign`, { studentIds });
    return res.data;
  },

  async generateRollNumbers(sectionId: string, sortBy: 'firstName' | 'lastName' | 'admissionNo' = 'firstName'): Promise<any> {
    const res = await httpClient.post(`/api/academic/sections/${sectionId}/roll-numbers/generate`, { sortBy });
    return res.data?.data || res.data;
  },

  async promoteStudents(payload: {
    fromSessionId?: string;
    toSessionId: string;
    fromClassId: string;
    fromSectionId?: string;
    toClassId: string;
    toSectionId?: string;
    studentIds: string[];
    action?: 'PROMOTE' | 'RETAIN' | 'GRADUATE';
    allotSameSection?: boolean;
    allotSameRoll?: boolean;
    carryForwardDues?: boolean;
  }): Promise<any> {
    const res = await httpClient.post('/api/students/promotions', {
      ...payload,
      action: payload.action || 'PROMOTE',
    });
    return res.data?.data || res.data;
  },

  // ----------------------------------------------------
  // SECTION SUBJECT-TEACHER MAPPINGS
  // ----------------------------------------------------

  async getSubjectMappings(): Promise<Record<string, Record<string, string>>> {
    const res = await httpClient.get<any>('/api/academic/subject-mappings');
    const raw = res.data?.data || res.data || {};
    return raw.map || {};
  },

  async upsertSubjectMapping(sectionId: string, subjectId: string, teacherId: string | null): Promise<any> {
    const res = await httpClient.put(`/api/academic/sections/${sectionId}/subject-mappings`, {
      subjectId,
      teacherId,
    });
    return res.data;
  },

  // ----------------------------------------------------
  // CLASSROOMS & HOUSES
  // ----------------------------------------------------

  async getRooms(): Promise<Classroom[]> {
    const res = await httpClient.get<any>('/api/academic/rooms');
    const raw = res.data?.data || res.data || {};
    return Array.isArray(raw.items) ? raw.items : Array.isArray(raw) ? raw : [];
  },

  async createRoom(payload: Omit<Classroom, 'id'>): Promise<Classroom> {
    const res = await httpClient.post<any>('/api/academic/rooms', payload);
    return res.data?.data || res.data;
  },

  async deleteRoom(roomId: string): Promise<void> {
    await httpClient.delete(`/api/academic/rooms/${roomId}`);
  },

  async getHouses(): Promise<SchoolHouse[]> {
    const res = await httpClient.get<any>('/api/academic/houses');
    const raw = res.data?.data || res.data || {};
    return Array.isArray(raw.items) ? raw.items : Array.isArray(raw) ? raw : [];
  },

  async createHouse(payload: Omit<SchoolHouse, 'id'>): Promise<SchoolHouse> {
    const res = await httpClient.post<any>('/api/academic/houses', payload);
    return res.data?.data || res.data;
  },

  async deleteHouse(houseId: string): Promise<void> {
    await httpClient.delete(`/api/academic/houses/${houseId}`);
  },
};

export default academicService;
