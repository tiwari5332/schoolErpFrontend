import { useState, useEffect, useMemo } from 'react';
import { Teacher } from '../constants';
import {
  useTeachersList,
  useCreateTeacher,
  useUpdateTeacher,
  useDeleteTeacher
} from '../../../api/queries/useTeachersQuery';
import { usePermission } from '@/shared/hooks/usePermission';
import { toast } from '@/components/ui/Toast';

export function useTeacherList() {
  const { can } = usePermission();
  const canViewStaff = can('staff.view');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDepartment, setSelectedDepartment] = useState('all');
  const [selectedStatus, setSelectedStatus] = useState('all');
  const [activeTab, setActiveTab] = useState('employee-list');

  const { teachers, isLoading } = useTeachersList({}, { enabled: canViewStaff });

  const createTeacherMutation = useCreateTeacher();
  const updateTeacherMutation = useUpdateTeacher();
  const deleteTeacherMutation = useDeleteTeacher();

  const [isFormOpen, setIsFormOpen] = useState(() => {
    if (typeof window === "undefined") return false;
    return new URLSearchParams(window.location.search).get("action") === "add";
  });
  const [isDetailViewOpen, setIsDetailViewOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);

  const [selectedTeacher, setSelectedTeacher] = useState<Teacher | null>(null);
  const [editCandidate, setEditCandidate] = useState<Teacher | null>(null);
  const [deleteCandidate, setDeleteCandidate] = useState<Teacher | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("action") === "add") {
        // Initial open state handled lazily via useState initializer.
        const newUrl = window.location.pathname;
        window.history.replaceState({}, "", newUrl);
      }
    }
  }, []);

  const safeTeachers = useMemo(() => {
    return Array.isArray(teachers) ? (teachers as Teacher[]) : [];
  }, [teachers]);

  const filteredTeachers = useMemo(() => {
    const query = (searchQuery || '').trim().toLowerCase();
    return safeTeachers.filter(teacher => {
      if (!teacher) return false;
      const name = teacher.name || '';
      const id = teacher.id || '';
      const empCode = String((teacher as any).employeeCode || '');
      const email = teacher.email || '';
      const department = teacher.department || '';

      const matchesSearch =
        !query ||
        name.toLowerCase().includes(query) ||
        id.toLowerCase().includes(query) ||
        empCode.toLowerCase().includes(query) ||
        email.toLowerCase().includes(query);
      const matchesDepartment = selectedDepartment === 'all' || department === selectedDepartment;
      const statusNorm = String(teacher.status || 'Active').toLowerCase();
      const rawStatusNorm = String((teacher as any).rawStatus || '').toUpperCase();
      const matchesStatus =
        selectedStatus === 'all' ||
        (selectedStatus === 'active' && statusNorm === 'active') ||
        (selectedStatus === 'leave' && (statusNorm.includes('leave') || rawStatusNorm === 'ON_LEAVE')) ||
        (selectedStatus === 'inactive' &&
          (statusNorm === 'inactive' || rawStatusNorm === 'RESIGNED' || rawStatusNorm === 'TERMINATED'));
      return matchesSearch && matchesDepartment && matchesStatus;
    });
  }, [safeTeachers, searchQuery, selectedDepartment, selectedStatus]);

  const handleViewTeacher = (teacher: Teacher) => {
    setSelectedTeacher(teacher);
    setIsDetailViewOpen(true);
  };

  const handleCloseDetailView = () => {
    setIsDetailViewOpen(false);
    setSelectedTeacher(null);
  };

  const handleAddClick = () => {
    setEditCandidate(null);
    setIsFormOpen(true);
  };

  const handleEditClick = (teacher: Teacher) => {
    setEditCandidate({ ...teacher });
    setIsFormOpen(true);
  };

  const handleFormSave = async (teacherData: Teacher) => {
    try {
      if (editCandidate) {
        await updateTeacherMutation.mutateAsync({ id: teacherData.id, updates: teacherData as any });
        toast.success(`Updated ${teacherData.name} successfully.`);
      } else {
        await createTeacherMutation.mutateAsync(teacherData as any);
        toast.success(`Onboarded ${teacherData.name} successfully.`);
      }
      setIsFormOpen(false);
      setEditCandidate(null);
    } catch {
      // Error toast is emitted by mutation onError; keep form open so input is preserved.
    }
  };

  const handleDeleteClick = (teacher: Teacher) => {
    setDeleteCandidate(teacher);
    setIsDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!deleteCandidate) return;
    try {
      await deleteTeacherMutation.mutateAsync(deleteCandidate.id);
      toast.success(`Removed ${deleteCandidate.name} successfully.`);
      setIsDeleteDialogOpen(false);
      setDeleteCandidate(null);
    } catch {
      // Error toast is emitted by mutation onError; keep dialog open on failure.
    }
  };

  return {
    teachers: safeTeachers,
    filteredTeachers,
    isLoading,
    searchTerm: searchQuery,
    setSearchTerm: setSearchQuery,
    selectedDepartment,
    setSelectedDepartment,
    selectedStatus,
    setSelectedStatus,
    activeTab,
    setActiveTab,
    isFormOpen,
    setIsFormOpen,
    isDetailViewOpen,
    isDeleteDialogOpen,
    setIsDeleteDialogOpen,
    selectedTeacher,
    editCandidate,
    deleteCandidate,
    handleViewTeacher,
    handleCloseDetailView,
    handleAddClick,
    handleEditClick,
    handleFormSave,
    handleDeleteClick,
    handleDeleteConfirm,
  };
}
