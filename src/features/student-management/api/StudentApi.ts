import ApiService from '../../../services/ApiService';
import { 
  Student,
  StudentDocument,
  StudentIncident
} from '../constant';

export const StudentApi = {
  getStudents: async (): Promise<Student[]> => {
    const res = await ApiService.get<any>('/students');
    if (Array.isArray(res)) return res;
    if (res && Array.isArray(res.data)) return res.data;
    if (res && Array.isArray(res.items)) return res.items;
    return [];
  },

  getStudentById: async (id: string): Promise<Student | undefined> => {
    return await ApiService.get<Student>(`/students/${id}`);
  },

  getAttendanceData: async () => {
    return await ApiService.get('/students/attendance');
  },

  getTestResults: async () => {
    return await ApiService.get('/students/test-results');
  },

  getRecentActivities: async () => {
    return await ApiService.get('/students/activities');
  },

  getBehaviorData: async () => {
    return await ApiService.get('/students/behavior');
  },

  getDocuments: async (studentId: string): Promise<StudentDocument[]> => {
    return await ApiService.get<StudentDocument[]>(`/students/${studentId}/documents`);
  },

  getIncidents: async (studentId: string): Promise<StudentIncident[]> => {
    return await ApiService.get<StudentIncident[]>(`/students/${studentId}/incidents`);
  },

  createStudent: async (studentData: Partial<Student>): Promise<Student> => {
    return await ApiService.post<Student>('/students', studentData);
  },

  updateStudent: async (id: string, studentData: Partial<Student>): Promise<Student> => {
    return await ApiService.put<Student>(`/students/${id}`, studentData);
  },

  deleteStudent: async (id: string): Promise<void> => {
    return await ApiService.delete(`/students/${id}`);
  }
};

export default StudentApi;
