export interface TimeSlot {
  id: string;
  startTime: string;
  endTime: string;
  periodNumber: number;
  isBreak: boolean;
  label?: string;
}

export interface Subject {
  id: string;
  name: string;
  colorCode: string;
}

export interface Teacher {
  id: string;
  name: string;
  subjectSpecialty: string;
}

export interface ClassSection {
  id: string;
  grade: string;
  section: string;
}

export interface ScheduleSession {
  id: string;
  dayOfWeek: string;
  timeSlotId: string;
  classId: string;
  subjectId: string;
  teacherId: string;
  room: string;
}

export const DAYS_OF_WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const DEFAULT_TIME_SLOTS: TimeSlot[] = [];

export const MOCK_SUBJECTS: Subject[] = [];

export const MOCK_TEACHERS: Teacher[] = [];

export const MOCK_CLASSES: ClassSection[] = [];

export const INITIAL_SCHEDULE_SESSIONS: ScheduleSession[] = [];
