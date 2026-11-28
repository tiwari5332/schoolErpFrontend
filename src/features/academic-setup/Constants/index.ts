import { Teacher } from '../../teacher-management/constants';
import { Student } from '../../student-management/constant';

export interface AcademicYear {
  id: string;
  name: string; // e.g. '2024-25', '2025-26'
  status: 'Current' | 'Draft' | 'Archived';
  isCurrent?: boolean;
}

export interface SetupTeacher extends Partial<Teacher> {
  id: string;
  name: string;
  subjectSpecialty: string;
}

export interface SetupStudent extends Partial<Student> {
  id: string;
  name: string;
  enrollmentId: string;
  isMapped: boolean;
  academicYearId?: string;
}

export type DepartmentCategory = 'ACADEMIC' | 'CO_CURRICULAR' | 'ADMINISTRATIVE';

export interface Department {
  id: string;
  name: string;
  code?: string;
  category?: DepartmentCategory;
  description?: string;
  hodId?: string | null;
  hodName?: string | null;
  hodTeacherId?: string | null;
  hodApprovalRequired?: boolean;
  teacherIds?: string[];
  status?: 'Active' | 'Inactive' | 'ACTIVE' | 'INACTIVE';
  rawStatus?: string;
  color?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Section {
  id: string;
  name: string; // e.g., 'A', 'B', 'Alpha'
  classTeacherId: string | null;
  classTeacherName?: string | null;
  studentIds: string[];
  studentCount?: number;
  capacity?: number;
}

export interface ClassGroup {
  id: string;
  name?: string;
  grade?: string;
  departmentId?: string | null;
  displayOrder?: number;
  sequenceOrder?: number;
  stream?: 'Science' | 'Commerce' | 'Arts' | 'General';
  sections: Section[];
  subjectIds?: string[];
}

export type SubjectCategory = 'Core' | 'Elective' | 'Language' | 'Extracurricular' | 'THEORY' | 'PRACTICAL' | 'BOTH' | 'CO_SCHOLASTIC';

export interface SetupSubject {
  id: string;
  name: string;
  code: string;
  type: SubjectCategory;
  isElective?: boolean;
  departmentId?: string | null;
  maxMarks?: number;
  passingMarks?: number;
  periodsPerWeek?: number;
  description?: string;
}

export interface GradeBand {
  grade: string;
  minPercent: number;
  maxPercent: number;
  gradePoint: number;
  remark?: string;
}

export interface GradeScale {
  id: string;
  name: string;
  description?: string;
  type: 'GRADE_POINT' | 'PERCENTAGE' | 'CO_SCHOLASTIC';
  isDefault?: boolean;
  applicableClassIds?: string[];
  bands: GradeBand[];
}

export interface BellPeriod {
  id: string;
  order: number;
  label: string;
  startTime: string;
  endTime: string;
  type: 'CLASS' | 'BREAK' | 'ASSEMBLY' | 'LUNCH';
}

export interface WorkingDaysConfig {
  days: Record<'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat' | 'Sun', boolean>;
  wingName: string;
  periods: BellPeriod[];
}

export interface Classroom {
  id: string;
  name: string;
  code: string;
  type: 'CLASSROOM' | 'LAB' | 'AUDITORIUM' | 'LIBRARY';
  capacity: number;
  assignedClassId?: string | null;
  assignedSectionId?: string | null;
  floor?: string;
}

export interface SchoolWing {
  id: string;
  name: string;
  code: string;
  headName?: string;
  classIds: string[];
}

export interface SchoolHouse {
  id: string;
  name: string;
  color: string;
  motto?: string;
  captainName?: string;
}

export const DEFAULT_GRADE_SCALES: GradeScale[] = [
  {
    id: 'grs_cbse_9pt',
    name: 'CBSE 9-Point Grading Scale',
    description: 'Standard CBSE scholastic grading scheme (A1 to E)',
    type: 'GRADE_POINT',
    isDefault: true,
    applicableClassIds: [],
    bands: [
      { grade: 'A1', minPercent: 91, maxPercent: 100, gradePoint: 10, remark: 'Outstanding' },
      { grade: 'A2', minPercent: 81, maxPercent: 90, gradePoint: 9, remark: 'Excellent' },
      { grade: 'B1', minPercent: 71, maxPercent: 80, gradePoint: 8, remark: 'Very Good' },
      { grade: 'B2', minPercent: 61, maxPercent: 70, gradePoint: 7, remark: 'Good' },
      { grade: 'C1', minPercent: 51, maxPercent: 60, gradePoint: 6, remark: 'Above Average' },
      { grade: 'C2', minPercent: 41, maxPercent: 50, gradePoint: 5, remark: 'Average' },
      { grade: 'D', minPercent: 33, maxPercent: 40, gradePoint: 4, remark: 'Pass' },
      { grade: 'E', minPercent: 0, maxPercent: 32, gradePoint: 0, remark: 'Needs Improvement' },
    ],
  },
  {
    id: 'grs_coscholastic',
    name: 'Co-Scholastic 3-Point Scale',
    description: 'Used for Art, Work Education, Health & Discipline',
    type: 'CO_SCHOLASTIC',
    isDefault: false,
    applicableClassIds: [],
    bands: [
      { grade: 'A', minPercent: 75, maxPercent: 100, gradePoint: 5, remark: 'Outstanding' },
      { grade: 'B', minPercent: 50, maxPercent: 74, gradePoint: 4, remark: 'Very Good' },
      { grade: 'C', minPercent: 0, maxPercent: 49, gradePoint: 3, remark: 'Fair' },
    ],
  },
];

export const DEFAULT_WORKING_DAYS: WorkingDaysConfig = {
  wingName: 'All Wings (Default)',
  days: { Mon: true, Tue: true, Wed: true, Thu: true, Fri: true, Sat: true, Sun: false },
  periods: [
    { id: 'per_asm', order: 0, label: 'Morning Assembly', startTime: '08:00', endTime: '08:20', type: 'ASSEMBLY' },
    { id: 'per_1', order: 1, label: 'Period 1', startTime: '08:20', endTime: '09:00', type: 'CLASS' },
    { id: 'per_2', order: 2, label: 'Period 2', startTime: '09:00', endTime: '09:40', type: 'CLASS' },
    { id: 'per_3', order: 3, label: 'Period 3', startTime: '09:40', endTime: '10:20', type: 'CLASS' },
    { id: 'per_brk', order: 4, label: 'Short Break', startTime: '10:20', endTime: '10:35', type: 'BREAK' },
    { id: 'per_4', order: 5, label: 'Period 4', startTime: '10:35', endTime: '11:15', type: 'CLASS' },
    { id: 'per_5', order: 6, label: 'Period 5', startTime: '11:15', endTime: '11:55', type: 'CLASS' },
    { id: 'per_lun', order: 7, label: 'Lunch Break', startTime: '11:55', endTime: '12:25', type: 'LUNCH' },
    { id: 'per_6', order: 8, label: 'Period 6', startTime: '12:25', endTime: '13:05', type: 'CLASS' },
    { id: 'per_7', order: 9, label: 'Period 7', startTime: '13:05', endTime: '13:45', type: 'CLASS' },
  ],
};

export const DEFAULT_CLASSROOMS: Classroom[] = [];

export const DEFAULT_WINGS: SchoolWing[] = [];

export const DEFAULT_HOUSES: SchoolHouse[] = [];

export const MOCK_ACADEMIC_YEARS: AcademicYear[] = [];

export const MOCK_SETUP_TEACHERS: SetupTeacher[] = [];

export const MOCK_SETUP_STUDENTS: SetupStudent[] = [];

export const MOCK_DEPARTMENTS: Department[] = [];

export const MOCK_CLASSES: ClassGroup[] = [];

export const MOCK_SUBJECTS: SetupSubject[] = [];

export const DEFAULT_CLASS_SUBJECTS: Record<string, string[]> = {};

export const DEFAULT_SUBJECT_MAPPINGS: Record<string, Record<string, string>> = {};
