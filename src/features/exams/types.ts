export interface ExamPaper {
  id: string;
  subjectId: string;
  subjectName: string;
  examDate: string;
  startTime: string;
  endTime: string;
  maxMarks: number;
  passMarks: number;
  weightage?: number;
}

export interface Exam {
  id: string;
  title: string;
  session: string;
  classId: string;
  className: string;
  term: 'Term 1' | 'Term 2' | 'Mid-Term' | 'Annual' | 'Unit Test';
  startDate: string;
  endDate: string;
  status: 'Draft' | 'Scheduled' | 'Marks Entry' | 'Published';
  papers: ExamPaper[];
  totalStudents?: number;
  marksEnteredCount?: number;
}

export interface StudentMarksRecord {
  studentId: string;
  studentName: string;
  rollNo: string;
  marksObtained: number;
  maxMarks: number;
  isAbsent: boolean;
  grade: string;
  remarks: string;
}

export interface SubjectResult {
  subjectName: string;
  maxMarks: number;
  marksObtained: number;
  grade: string;
  gradePoint: number;
  remarks: string;
}

export interface StudentReportCard {
  studentId: string;
  studentName: string;
  admissionNo: string;
  rollNo: string;
  className: string;
  section: string;
  academicYear: string;
  dob: string;
  fatherName: string;
  motherName: string;
  attendancePercentage: number;
  scholasticResults: SubjectResult[];
  totalMarks: number;
  maxTotalMarks: number;
  percentage: number;
  overallGrade: string;
  overallRemarks: string;
  resultStatus: 'PASSED' | 'FAILED' | 'PROMOTED WITH GRACE' | 'DETAINED';
}

export function calculateGrade(marks: number, maxMarks: number = 100): { grade: string; gradePoint: number } {
  const pct = (marks / maxMarks) * 100;
  if (pct >= 91) return { grade: 'A1', gradePoint: 10.0 };
  if (pct >= 81) return { grade: 'A2', gradePoint: 9.0 };
  if (pct >= 71) return { grade: 'B1', gradePoint: 8.0 };
  if (pct >= 61) return { grade: 'B2', gradePoint: 7.0 };
  if (pct >= 51) return { grade: 'C1', gradePoint: 6.0 };
  if (pct >= 41) return { grade: 'C2', gradePoint: 5.0 };
  if (pct >= 33) return { grade: 'D', gradePoint: 4.0 };
  return { grade: 'E', gradePoint: 0.0 };
}

