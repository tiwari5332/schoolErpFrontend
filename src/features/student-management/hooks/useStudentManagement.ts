import { useState, useEffect, useMemo } from 'react';
import { Student } from '../constant';
import {
  useStudentsList,
  useCreateStudent,
  useUpdateStudent,
  useDeleteStudent
} from '../../../api/queries/useStudentsQuery';
import { useUIFilters } from '../../../store';
import { toast } from '@/components/ui/Toast';

export function useStudentManagement() {
  const { searchQuery, setSearchQuery, selectedGrade, setSelectedGrade } = useUIFilters();
  const [activeTab, setActiveTab] = useState('student-list');

  // Always fetch the full roster so Dashboard KPIs and Promotions never get skewed by persisted table filters.
  const { students, isLoading } = useStudentsList({});

  const createStudentMutation = useCreateStudent();
  const updateStudentMutation = useUpdateStudent();
  const deleteStudentMutation = useDeleteStudent();

  const [isFormOpen, setIsFormOpen] = useState(() => {
    if (typeof window === "undefined") return false;
    return new URLSearchParams(window.location.search).get("action") === "add";
  });
  const [isDetailViewOpen, setIsDetailViewOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);

  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [editCandidate, setEditCandidate] = useState<Student | null>(null);
  const [deleteCandidate, setDeleteCandidate] = useState<Student | null>(null);
  const [isDeletePermanently, setIsDeletePermanently] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("action") === "add") {
        window.history.replaceState({}, "", window.location.pathname);
      }
    }
  }, []);

  const safeStudents = useMemo(() => {
    return Array.isArray(students) ? (students as Student[]) : [];
  }, [students]);

  const filteredStudents = useMemo(() => {
    return safeStudents.filter(student => {
      if (!student) return false;
      const name = student.name || '';
      const id = student.id || '';
      const email = student.email || '';
      const grade = student.grade || '';

      const query = (searchQuery || '').toLowerCase();
      const matchesSearch =
        name.toLowerCase().includes(query) ||
        id.toLowerCase().includes(query) ||
        String(student.admissionNo || '').toLowerCase().includes(query) ||
        email.toLowerCase().includes(query);
      const matchesGrade = selectedGrade === 'all' || grade === selectedGrade || student.classId === selectedGrade;
      return matchesSearch && matchesGrade;
    });
  }, [safeStudents, searchQuery, selectedGrade]);

  const handleViewStudent = (student: Student) => {
    setSelectedStudent(student);
    setIsDetailViewOpen(true);
  };

  const handleCloseDetailView = () => {
    setIsDetailViewOpen(false);
    setSelectedStudent(null);
  };

  const handleAddClick = () => {
    setEditCandidate(null);
    setIsFormOpen(true);
  };

  const handleEditClick = (student: Student) => {
    setEditCandidate({ ...student });
    setIsFormOpen(true);
  };

  const handleFormSave = async (studentData: Student) => {
    try {
      const saved = editCandidate
        ? await updateStudentMutation.mutateAsync({ id: studentData.id, updates: studentData as any })
        : await createStudentMutation.mutateAsync(studentData as any);

      setIsFormOpen(false);
      setEditCandidate(null);

      const prov = saved?.portalProvisioning;
      if (prov) {
        if (prov.warnings?.length > 0) {
          toast.warning(`Student saved with portal warning: ${prov.warnings.join('; ')}`);
        } else if (prov.guardianEmailSent) {
          toast.success('Student saved and parent portal credentials emailed.');
        } else if (prov.guardianAccountCreated || prov.studentAccountCreated) {
          toast.success('Student saved and portal account(s) provisioned.');
        } else {
          toast.success(editCandidate ? 'Student profile updated successfully.' : 'Student enrolled successfully.');
        }
      } else {
        toast.success(editCandidate ? 'Student profile updated successfully.' : 'Student enrolled successfully.');
      }
      return saved;
    } catch (err: any) {
      toast.error(err?.response?.data?.error?.message || err?.message || 'Failed to save student record.');
      return null;
    }
  };

  const handleDeleteClick = (student: Student) => {
    setDeleteCandidate(student);
    setIsDeletePermanently(false);
    setIsDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!deleteCandidate) return;
    try {
      await deleteStudentMutation.mutateAsync({ id: deleteCandidate.id, permanent: isDeletePermanently });
      toast.success(
        isDeletePermanently
          ? 'Student record permanently deleted.'
          : 'Student archived (marked Inactive).',
      );
      setIsDeleteDialogOpen(false);
      setDeleteCandidate(null);
    } catch (err: any) {
      toast.error(err?.response?.data?.error?.message || err?.message || 'Failed to remove student record.');
    }
  };

  return {
    students: safeStudents,
    filteredStudents,
    isLoading,
    searchTerm: searchQuery,
    setSearchTerm: setSearchQuery,
    selectedGrade,
    setSelectedGrade,
    activeTab,
    setActiveTab,
    isFormOpen,
    setIsFormOpen,
    isDetailViewOpen,
    isDeleteDialogOpen,
    setIsDeleteDialogOpen,
    selectedStudent,
    editCandidate,
    deleteCandidate,
    isDeletePermanently,
    setIsDeletePermanently,
    handleViewStudent,
    handleCloseDetailView,
    handleAddClick,
    handleEditClick,
    handleFormSave,
    handleDeleteClick,
    handleDeleteConfirm,
  };
}
