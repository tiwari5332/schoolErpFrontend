import httpClient, { cachedGet } from '@/api/httpClient';
import { CACHE_TTL } from '@/api/cachePolicy';
import { syncAfterMutation } from '@/api/crossModuleSync';
import { Exam, ExamPaper, StudentMarksRecord, StudentReportCard, calculateGrade } from './types';

function mapExamStatusToUi(status?: string, isPublished?: boolean): Exam['status'] {
  if (isPublished || String(status).toUpperCase() === 'PUBLISHED') return 'Published';
  if (String(status).toUpperCase() === 'MARKS_ENTRY') return 'Marks Entry';
  return 'Scheduled';
}

function mapTermToApiType(term?: string): 'TERM' | 'UNIT' | 'FINAL' | 'MID_TERM' | 'CLASS_TEST' {
  const t = String(term || '').toUpperCase();
  if (t.includes('UNIT')) return 'UNIT';
  if (t.includes('MID')) return 'MID_TERM';
  if (t.includes('ANNUAL') || t.includes('FINAL')) return 'FINAL';
  return 'TERM';
}

function normalizeExamFromApi(raw: any, papers: any[] = [], classesMap: Map<string, string> = new Map()): Exam {
  const classIds = Array.isArray(raw.classIds) ? raw.classIds : [];
  const classNames = classIds.map((cid: string) => classesMap.get(cid) || cid).join(', ');
  const normalizedPapers: ExamPaper[] = papers.map((p: any) => ({
    id: p.id,
    subjectId: p.subjectId,
    subjectName: p.subjectName || 'Subject',
    examDate: p.date || p.examDate || raw.startDate,
    startTime: p.startTime || '09:00',
    endTime: p.endTime || '12:00',
    maxMarks: Number(p.maxMarks || 100),
    passMarks: Number(p.passMarks || 33),
    classId: p.classId,
    isLocked: Boolean(p.isLocked),
  }));

  return {
    id: raw.id,
    title: raw.name || raw.title || 'Examination',
    session: raw.sessionId || 'current',
    classId: classIds[0] || '',
    className: classNames || 'Selected Classes',
    term: raw.type || 'TERM',
    startDate: raw.startDate || '',
    endDate: raw.endDate || '',
    status: mapExamStatusToUi(raw.status, raw.isPublished),
    totalStudents: raw.totalStudents || 0,
    marksEnteredCount: raw.marksEnteredCount || 0,
    papers: normalizedPapers,
  };
}

export const examService = {
  async getExams(): Promise<Exam[]> {
    const [examsRes, classesRes] = await Promise.all([
      cachedGet<any>('/api/exams', { params: { pageSize: 100 }, ttlMs: CACHE_TTL.VOLATILE_DATA }),
      cachedGet<any>('/api/academic/classes', { ttlMs: CACHE_TTL.REFERENCE_DATA }).catch(() => null),
    ]);

    const classItems = classesRes?.data?.data?.items || classesRes?.data?.items || [];
    const classesMap = new Map<string, string>(classItems.map((c: any) => [c.id, c.name]));

    const items = examsRes.data?.data?.items || examsRes.data?.items || [];
    if (!Array.isArray(items)) return [];

    // Hydrate paper details for each exam in parallel
    const hydrated = await Promise.all(
      items.map(async (raw: any) => {
        try {
          const detailRes = await cachedGet<any>(`/api/exams/${raw.id}`, { ttlMs: CACHE_TTL.VOLATILE_DATA });
          const detail = detailRes.data?.data || detailRes.data;
          const papers = Array.isArray(detail?.papers) ? detail.papers : [];
          return normalizeExamFromApi(detail?.exam || raw, papers, classesMap);
        } catch {
          return normalizeExamFromApi(raw, [], classesMap);
        }
      })
    );
    return hydrated;
  },

  async createExam(payload: {
    title: string;
    term: string;
    classId: string;
    startDate: string;
    endDate: string;
    papers: ExamPaper[];
  }): Promise<Exam> {
    const body = {
      name: payload.title,
      type: mapTermToApiType(payload.term),
      startDate: payload.startDate,
      endDate: payload.endDate,
      classIds: [payload.classId],
      papers: (payload.papers || []).map((p) => ({
        classId: payload.classId,
        subjectId: p.subjectId,
        date: p.examDate || payload.startDate,
        startTime: p.startTime || '09:00',
        endTime: p.endTime || '12:00',
        maxMarks: Number(p.maxMarks || 100),
        passMarks: Number(p.passMarks || 33),
      })),
    };

    const res = await httpClient.post<any>('/api/exams', body);
    const data = res.data?.data || res.data;
    syncAfterMutation('EXAM');
    return normalizeExamFromApi(data?.exam || data, data?.papers || []);
  },

  async deleteExam(examId: string): Promise<void> {
    await httpClient.delete(`/api/exams/${examId}`);
    syncAfterMutation('EXAM');
  },

  async getMarksForPaper(
    examId: string,
    classId: string,
    sectionId: string,
    subjectId: string,
    maxMarks = 100
  ): Promise<{ students: StudentMarksRecord[]; isLocked: boolean }> {
    const res = await httpClient.get<any>(`/api/exams/${examId}/marks`, {
      params: { classId, sectionId, subjectId },
    });
    const data = res.data?.data || res.data;
    const isLocked = Boolean(data?.paper?.isLocked);
    const rows = Array.isArray(data?.students) ? data.students : [];
    const mapped: StudentMarksRecord[] = rows.map((r: any) => {
      const mVal = r.marks !== null && r.marks !== undefined ? Number(r.marks) : 0;
      const gInfo = calculateGrade(mVal, maxMarks);
      return {
        studentId: r.studentId,
        rollNo: r.rollNo || '',
        studentName: r.name || 'Student',
        marksObtained: mVal,
        maxMarks,
        isAbsent: Boolean(r.isAbsent),
        grade: r.isAbsent ? 'AB' : (r.grade || gInfo.grade),
        remarks: r.remark || '',
      };
    });
    return { students: mapped, isLocked };
  },

  async saveMarksForPaper(
    examId: string,
    classId: string,
    sectionId: string,
    subjectId: string,
    records: StudentMarksRecord[]
  ): Promise<void> {
    await httpClient.put(`/api/exams/${examId}/marks`, {
      classId,
      sectionId,
      subjectId,
      rows: records.map((r) => ({
        studentId: r.studentId,
        marks: r.isAbsent ? null : Number(r.marksObtained),
        isAbsent: Boolean(r.isAbsent),
        remark: r.remarks || null,
      })),
    });
  },

  async lockMarksForPaper(examId: string, classId: string, sectionId: string, subjectId: string): Promise<void> {
    await httpClient.post(`/api/exams/${examId}/marks/lock`, {
      classId,
      sectionId,
      subjectId,
    });
  },

  async publishExam(examId: string): Promise<void> {
    await httpClient.post(`/api/exams/${examId}/publish`);
  },

  async fetchReportCard(studentId: string, examId: string): Promise<StudentReportCard> {
    const res = await httpClient.get<any>(`/api/students/${studentId}/report-card`, {
      params: { examId },
    });
    const d = res.data?.data || res.data;
    const subjects = Array.isArray(d?.subjects) ? d.subjects : [];
    const scholasticResults = subjects.map((s: any) => {
      const obtained = Number(s.marks || 0);
      const maxM = Number(s.maxMarks || 100);
      const gInfo = calculateGrade(obtained, maxM);
      return {
        subjectName: s.subjectName,
        maxMarks: maxM,
        marksObtained: s.isAbsent ? 0 : obtained,
        grade: s.isAbsent ? 'AB' : (s.grade || gInfo.grade),
        gradePoint: gInfo.gradePoint,
        remarks: s.isAbsent ? 'Absent' : 'Appeared',
      };
    });

    return {
      studentId: d?.student?.id || studentId,
      studentName: d?.student?.name || 'Student',
      admissionNo: d?.student?.admissionNo || '',
      rollNo: d?.student?.rollNo || '',
      className: d?.student?.className || '',
      section: d?.student?.sectionName || 'A',
      academicYear: 'Current Session',
      dob: '',
      fatherName: '',
      motherName: '',
      attendancePercentage: Number(d?.attendancePercent || 0),
      scholasticResults,
      totalMarks: Number(d?.totalMarks || 0),
      maxTotalMarks: Number(d?.maxTotal || 100),
      percentage: Number(d?.percentage || 0),
      overallGrade: d?.grade || '—',
      overallRemarks: d?.teacherRemark || 'Term Examination',
      resultStatus: d?.result === 'FAIL' ? 'FAILED' : 'PASSED',
    };
  },
};

export default examService;
