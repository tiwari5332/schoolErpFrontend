export interface Student {
  id: string;
  admissionNo?: string;
  name: string;
  email: string;
  grade: string;
  class: string;
  classId?: string;
  section?: string;
  sectionId?: string;
  sessionId?: string;
  batchCode?: string;
  rollNo?: string;
  rollNumber?: string;
  fatherName?: string;
  motherName?: string;
  phone: string;
  address: string;
  status: string;
  admissionDate: string;
  guardian: string;
  avatar: string;
  feeStatus: 'Paid' | 'Pending' | 'Overdue';
  feeDue?: number;
  attendancePercent?: number;
  isPromoted?: boolean;
  isBlocked?: boolean;
  medical?: Record<string, any>;
  extendedProfile?: Record<string, any>;
  [key: string]: any;
}

export const GRADES = [
  'Grade 1', 'Grade 2', 'Grade 3', 'Grade 4', 'Grade 5',
  'Grade 6', 'Grade 7', 'Grade 8', 'Grade 9', 'Grade 10'
];

export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
export const GENDERS = ['Male', 'Female', 'Other'];
export const RELATIONS = ['Father', 'Mother', 'Guardian', 'Other'];
export const STATUSES = ['Active', 'Inactive', 'Suspended', 'Transferred', 'Alumni'];
export const FEE_STATUSES = ['Paid', 'Pending', 'Overdue'];

export const INITIAL_STUDENTS: Student[] = [];

export const ATTENDANCE_DATA: Array<{ month: string; percentage: number; present: number; absent: number; total: number }> = [];

export const TEST_RESULTS: Array<{
  subject: string;
  grade: number;
  color: string;
  tests: Array<{ name: string; score: number; maxScore: number; date: string }>;
}> = [];

export const RECENT_ACTIVITIES: Array<{ type: string; title: string; score?: string; time: string; status: string }> = [];

export const BEHAVIOR_DATA: Array<{ name: string; value: number; color: string }> = [];

export interface StudentDocument {
  id: string;
  studentId: string;
  name: string;
  type: string;
  uploadDate: string;
  size: string;
  status: 'Verified' | 'Pending' | 'Rejected';
}

export interface StudentIncident {
  id: string;
  studentId: string;
  date: string;
  type: 'Merit' | 'Demerit';
  category: string;
  description: string;
  reportedBy: string;
  points: number;
}

export const MOCK_STUDENT_DOCUMENTS: StudentDocument[] = [];

export const MOCK_STUDENT_INCIDENTS: StudentIncident[] = [];
