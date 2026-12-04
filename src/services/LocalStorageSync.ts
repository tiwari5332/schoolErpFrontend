// Centralized Local Storage utility service for School ERP data persistence.

export interface StudentRecord {
  id: string;
  name: string;
  email: string;
  grade: string;
  class: string;
  phone: string;
  address: string;
  status: string;
  admissionDate: string;
  guardian: string;
  avatar: string;
  feeStatus: "Paid" | "Pending" | "Overdue";
  enrollmentId: string;
  isMapped: boolean;
}

export interface TeacherRecord {
  id: string;
  name: string;
  email: string;
  phone: string;
  department: string;
  subjects: string[];
  classes: string[];
  experience: string;
  qualification: string;
  status: string;
  joinDate: string;
  address: string;
  avatar: string;
}

export interface DepartmentRecord {
  id: string;
  name: string;
  description: string;
  hodId: string | null;
  teacherIds: string[];
}

export interface SectionRecord {
  id: string;
  name: string;
  classTeacherId: string | null;
  studentIds: string[];
}

export interface ClassGroupRecord {
  id: string;
  grade: string;
  sections: SectionRecord[];
}

export interface SubjectRecord {
  id: string;
  name: string;
  code: string;
  type: "Core" | "Elective" | "Language" | "Extracurricular";
}

export const LocalStorageSync = {
  /**
   * Initializes storage and purges any legacy mock data keys so
   * only real backend responses are used across the ERP.
   */
  init: () => {
    if (typeof window === "undefined") return;

    const mockKeys = [
      "edu_trio_teachers",
      "edu_trio_students",
      "edu_trio_departments",
      "edu_trio_classes",
      "edu_trio_subjects",
      "edu_trio_class_subjects",
      "edu_trio_subject_mappings",
      "edu_trio_admins",
      "edu_trio_fees",
      "edu_trio_announcements",
      "edu_trio_meetings",
      "edu_trio_schedule_sessions",
      "edu_trio_exams",
      "edu_trio_attendance_records",
      "edu_trio_event_categories",
      "edu_trio_templates",
      "edu_trio_school_profile",
    ];

    mockKeys.forEach((key) => {
      try {
        localStorage.removeItem(key);
      } catch {
        // Ignore storage access errors (private browsing / quota restrictions).
      }
    });
  },

  // Generic Get/Set
  get: <T>(key: string): T | null => {
    if (typeof window === "undefined") return null;
    try {
      const item = localStorage.getItem(key);
      return item ? JSON.parse(item) : null;
    } catch {
      return null;
    }
  },

  set: <T>(key: string, value: T): void => {
    if (typeof window === "undefined") return;
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore storage write errors.
    }
  },

  remove: (key: string): void => {
    if (typeof window === "undefined") return;
    try {
      localStorage.removeItem(key);
    } catch {
      // Ignore storage removal errors.
    }
  }
};

export default LocalStorageSync;
