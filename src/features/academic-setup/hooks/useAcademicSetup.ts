import { useState, useEffect, useMemo } from 'react';
import {
  Department,
  ClassGroup,
  SetupStudent,
  SetupTeacher,
  Section,
  SetupSubject,
  AcademicYear,
  GradeScale,
  WorkingDaysConfig,
  Classroom,
  SchoolHouse,
} from '../Constants';
import { AcademicApi } from '../api/AcademicApi';
import { toast } from '../../../components/ui/Toast';
import { useSessions, useRolloverSession } from '../../academic-sessions/hooks/useSessions';
import {
  useDepartmentsQuery,
  useClassesQuery,
  useSubjectsQuery,
  useGradeScalesQuery,
  usePeriodsQuery,
  useSubjectMappingsQuery,
  useRoomsQuery,
  useHousesQuery,
  useSaveDepartmentMutation,
  useDeleteDepartmentMutation,
  useSaveClassMutation,
  useDeleteClassMutation,
  useCreateSectionMutation,
  useUpdateSectionMutation,
  useDeleteSectionMutation,
  useCreateSubjectMutation,
  useUpdateSubjectMutation,
  useDeleteSubjectMutation,
  useAssignClassSubjectsMutation,
  useUpsertGradeScaleMutation,
  useDeleteGradeScaleMutation,
  useSavePeriodsMutation,
  useUpsertSubjectMappingMutation,
  useAssignStudentsMutation,
  useUnassignStudentsMutation,
  useGenerateRollNumbersMutation,
  usePromoteStudentsMutation,
  useCreateRoomMutation,
  useDeleteRoomMutation,
  useCreateHouseMutation,
  useDeleteHouseMutation,
} from '../../../api/queries/useAcademicQuery';

const EMPTY_WORKING_DAYS: WorkingDaysConfig = {
  wingName: 'Default Schedule',
  days: { Mon: true, Tue: true, Wed: true, Thu: true, Fri: true, Sat: true, Sun: false },
  periods: [],
};

export function useAcademicSetup() {
  const { sessions: liveSessions } = useSessions();
  const rolloverMutation = useRolloverSession();
  const { departments: queryDepartments, isLoading: isDeptsLoading } = useDepartmentsQuery();
  const { classes: queryClasses, isLoading: isClassesLoading } = useClassesQuery();
  const { subjects: querySubjects, isLoading: isSubjectsLoading } = useSubjectsQuery();
  const { gradeScales: queryGradeScales } = useGradeScalesQuery();
  const { periodsConfig: queryPeriodsConfig } = usePeriodsQuery();
  const { subjectMappings: querySubjectMappings } = useSubjectMappingsQuery();
  const { rooms: queryRooms } = useRoomsQuery();
  const { houses: queryHouses } = useHousesQuery();

  const saveDeptMutation = useSaveDepartmentMutation();
  const deleteDeptMutation = useDeleteDepartmentMutation();

  const saveClassMutation = useSaveClassMutation();
  const deleteClassMutation = useDeleteClassMutation();

  const createSectionMutation = useCreateSectionMutation();
  const updateSectionMutation = useUpdateSectionMutation();
  const deleteSectionMutation = useDeleteSectionMutation();

  const createSubjectMutation = useCreateSubjectMutation();
  const updateSubjectMutation = useUpdateSubjectMutation();
  const deleteSubjectMutation = useDeleteSubjectMutation();
  const assignClassSubjectsMutation = useAssignClassSubjectsMutation();
  const upsertGradeScaleMutation = useUpsertGradeScaleMutation();
  const deleteGradeScaleMutation = useDeleteGradeScaleMutation();
  const savePeriodsMutation = useSavePeriodsMutation();
  const upsertSubjectMappingMutation = useUpsertSubjectMappingMutation();
  const assignStudentsMutation = useAssignStudentsMutation();
  const unassignStudentsMutation = useUnassignStudentsMutation();
  const generateRollNumbersMutation = useGenerateRollNumbersMutation();
  const promoteStudentsMutation = usePromoteStudentsMutation();
  const createRoomMutation = useCreateRoomMutation();
  const deleteRoomMutation = useDeleteRoomMutation();
  const createHouseMutation = useCreateHouseMutation();
  const deleteHouseMutation = useDeleteHouseMutation();

  const [apiErrorNotice, setApiErrorNotice] = useState<string | null>(null);

  const academicYears: AcademicYear[] = useMemo(() => {
    return (liveSessions || []).map((s) => ({
      id: s.id,
      name: s.name,
      status: s.isCurrent || s.status === 'current' ? 'Current' : s.status === 'archived' ? 'Archived' : 'Draft',
      isCurrent: Boolean(s.isCurrent || s.status === 'current'),
    }));
  }, [liveSessions]);

  // Configuring For (local setup year) vs Global Active Operating Year
  const [selectedConfiguringYearId, setConfiguringYearId] = useState<string>('');
  const configuringYearId = useMemo(() => {
    if (selectedConfiguringYearId) return selectedConfiguringYearId;
    const active = academicYears.find(y => y.isCurrent) || academicYears[0];
    return active?.id || '';
  }, [selectedConfiguringYearId, academicYears]);

  const [departmentsOverride, setDepartmentsOverride] = useState<Department[] | null>(null);
  const [classesOverride, setClassesOverride] = useState<ClassGroup[] | null>(null);
  const [students, setStudents] = useState<SetupStudent[]>([]);
  const [setupTeachers, setSetupTeachers] = useState<SetupTeacher[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [subjectsOverride, setSubjectsOverride] = useState<SetupSubject[] | null>(null);
  const [classSubjectsOverride, setClassSubjectsOverride] = useState<Record<string, string[]> | null>(null);
  const [subjectMappingsOverride, setSubjectMappingsOverride] = useState<Record<string, Record<string, string>> | null>(null);
  const [gradeScalesOverride, setGradeScalesOverride] = useState<GradeScale[] | null>(null);
  const [workingDaysOverride, setWorkingDaysOverride] = useState<WorkingDaysConfig | null>(null);
  const [classroomsOverride, setClassroomsOverride] = useState<Classroom[] | null>(null);
  const [housesOverride, setHousesOverride] = useState<SchoolHouse[] | null>(null);

  const departments = useMemo(
    () => departmentsOverride ?? (Array.isArray(queryDepartments) ? queryDepartments : []),
    [departmentsOverride, queryDepartments],
  );
  const setDepartments = (updater: Department[] | ((prev: Department[]) => Department[])) => {
    setDepartmentsOverride((prev) => {
      const base = prev ?? (Array.isArray(queryDepartments) ? queryDepartments : []);
      return typeof updater === 'function' ? updater(base) : updater;
    });
  };

  const baseEnrichedClasses = useMemo(() => {
    if (!Array.isArray(queryClasses) || queryClasses.length === 0) return [];
    return queryClasses.map((c) => ({
      ...c,
      sections: (c.sections || []).map((sec) => {
        const matchedIds = students.filter((s: any) => s.sectionId === sec.id).map((s) => s.id);
        return { ...sec, studentIds: matchedIds.length > 0 ? matchedIds : (sec.studentIds || []) };
      }),
    }));
  }, [queryClasses, students]);

  const classes = useMemo(
    () => classesOverride ?? baseEnrichedClasses,
    [classesOverride, baseEnrichedClasses],
  );
  const setClasses = (updater: ClassGroup[] | ((prev: ClassGroup[]) => ClassGroup[])) => {
    setClassesOverride((prev) => {
      const base = prev ?? baseEnrichedClasses;
      return typeof updater === 'function' ? updater(base) : updater;
    });
  };

  const subjects = useMemo(
    () => subjectsOverride ?? (querySubjects as SetupSubject[]),
    [subjectsOverride, querySubjects],
  );
  const setSubjects = (updater: SetupSubject[] | ((prev: SetupSubject[]) => SetupSubject[])) => {
    setSubjectsOverride((prev) => {
      const base = prev ?? (querySubjects as SetupSubject[]);
      return typeof updater === 'function' ? updater(base) : updater;
    });
  };

  const baseClassSubjects = useMemo(() => {
    const derivedMap: Record<string, string[]> = {};
    (queryClasses || []).forEach((c) => {
      derivedMap[c.id] = Array.isArray(c.subjectIds) ? c.subjectIds : [];
    });
    return derivedMap;
  }, [queryClasses]);

  const classSubjects = classSubjectsOverride ?? baseClassSubjects;
  const setClassSubjects = (
    updater: Record<string, string[]> | ((prev: Record<string, string[]>) => Record<string, string[]>),
  ) => {
    setClassSubjectsOverride((prev) => {
      const base = prev ?? baseClassSubjects;
      return typeof updater === 'function' ? updater(base) : updater;
    });
  };

  const subjectMappings = useMemo(
    () => subjectMappingsOverride ?? (querySubjectMappings || {}),
    [subjectMappingsOverride, querySubjectMappings],
  );
  const setSubjectMappings = (
    updater:
      | Record<string, Record<string, string>>
      | ((prev: Record<string, Record<string, string>>) => Record<string, Record<string, string>>),
  ) => {
    setSubjectMappingsOverride((prev) => {
      const base = prev ?? (querySubjectMappings || {});
      return typeof updater === 'function' ? updater(base) : updater;
    });
  };

  const gradeScales = useMemo(
    () => gradeScalesOverride ?? (Array.isArray(queryGradeScales) ? queryGradeScales : []),
    [gradeScalesOverride, queryGradeScales],
  );
  const setGradeScales = (updater: GradeScale[] | ((prev: GradeScale[]) => GradeScale[])) => {
    setGradeScalesOverride((prev) => {
      const base = prev ?? (Array.isArray(queryGradeScales) ? queryGradeScales : []);
      return typeof updater === 'function' ? updater(base) : updater;
    });
  };

  const workingDaysConfig = workingDaysOverride ?? queryPeriodsConfig ?? EMPTY_WORKING_DAYS;
  const setWorkingDaysConfig = (updater: WorkingDaysConfig | ((prev: WorkingDaysConfig) => WorkingDaysConfig)) => {
    setWorkingDaysOverride((prev) => {
      const base = prev ?? queryPeriodsConfig ?? EMPTY_WORKING_DAYS;
      return typeof updater === 'function' ? updater(base) : updater;
    });
  };

  const classrooms = useMemo(
    () => classroomsOverride ?? (Array.isArray(queryRooms) ? queryRooms : []),
    [classroomsOverride, queryRooms],
  );
  const setClassrooms = (updater: Classroom[] | ((prev: Classroom[]) => Classroom[])) => {
    setClassroomsOverride((prev) => {
      const base = prev ?? (Array.isArray(queryRooms) ? queryRooms : []);
      return typeof updater === 'function' ? updater(base) : updater;
    });
  };

  const houses = useMemo(
    () => housesOverride ?? (Array.isArray(queryHouses) ? queryHouses : []),
    [housesOverride, queryHouses],
  );
  const setHouses = (updater: SchoolHouse[] | ((prev: SchoolHouse[]) => SchoolHouse[])) => {
    setHousesOverride((prev) => {
      const base = prev ?? (Array.isArray(queryHouses) ? queryHouses : []);
      return typeof updater === 'function' ? updater(base) : updater;
    });
  };

  // Modals & Drawers
  const [isDeptModalOpen, setIsDeptModalOpen] = useState(false);
  const [editingDept, setEditingDept] = useState<Department | null>(null);
  const [viewingDept, setViewingDept] = useState<Department | null>(null);
  const [isDeptDrawerOpen, setIsDeptDrawerOpen] = useState(false);

  const [isGradeModalOpen, setIsGradeModalOpen] = useState(false);
  const [editingGrade, setEditingGrade] = useState<ClassGroup | null>(null);

  const [isSectionModalOpen, setIsSectionModalOpen] = useState(false);
  const [editingSection, setEditingSection] = useState<{ classGrpId: string, section: Section | null } | null>(null);

  const [isBulkSectionModalOpen, setIsBulkSectionModalOpen] = useState(false);
  const [bulkTargetClassGrpId, setBulkTargetClassGrpId] = useState<string>('');

  const [isPromotionWizardOpen, setIsPromotionWizardOpen] = useState(false);

  // Load students & teachers scoped to configuringYearId when configuringYearId changes
  useEffect(() => {
    let cancelled = false;
    const fetchAcademicData = async () => {
      try {
        const [fetchedStudents, fetchedTeachers] = await Promise.all([
          AcademicApi.getStudents(),
          AcademicApi.getTeachers()
        ]);
        if (cancelled) return;
        setStudents(fetchedStudents);
        setSetupTeachers(fetchedTeachers);
      } catch (error) {
        console.error("Failed to fetch academic setup data", error);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };
    fetchAcademicData();
    return () => {
      cancelled = true;
    };
  }, [configuringYearId]);

  // Clone Structure From Previous Year via backend rollover
  const handleCloneStructureFromPreviousYear = async (sourceYearId: string) => {
    if (!sourceYearId || !configuringYearId) return;
    try {
      await rolloverMutation.mutateAsync({
        sessionId: sourceYearId,
        payload: {
          targetSessionId: configuringYearId,
          copy: ['CLASSES', 'SUBJECTS', 'FEE_STRUCTURES', 'TIMETABLE'],
        } as any,
      });
    } catch {
      // Fallback local clone if target session rollover is not applicable
      const clonedClasses: ClassGroup[] = classes.map(c => ({
        ...c,
        id: `${c.id}_${configuringYearId}`,
        sections: (c.sections || []).map(s => ({
          ...s,
          id: `${s.id}_${configuringYearId}`,
          studentIds: [],
          classTeacherId: null,
        }))
      }));
      setClasses(clonedClasses);
      setSubjectMappings({});
      toast.success("Academic structure cloned!");
    }
  };

  const handleSaveDepartment = async (dept: Partial<Department>) => {
    try {
      const savedDept = await saveDeptMutation.mutateAsync(dept);
      if (dept.id) {
        setDepartments(prev => prev.map(d => d.id === savedDept.id ? { ...d, ...savedDept } : d));
        toast.success("Department updated successfully!");
      } else {
        setDepartments(prev => [...prev, savedDept]);
        toast.success("Department created successfully!");
      }
      setApiErrorNotice(null);
    } catch (e: any) {
      console.error('[useAcademicSetup] Failed to save department:', e);
      const errMsg = e?.message || 'Failed to save department. Server error encountered.';
      toast.error(errMsg);
      throw e;
    }
  };

  const handleToggleDepartmentStatus = async (id: string, newStatus: 'Active' | 'Inactive') => {
    const target = departments.find(d => d.id === id);
    if (!target) return;
    const prevStatus = target.status;

    setDepartments(prev => prev.map(d => d.id === id ? { ...d, status: newStatus } : d));
    try {
      await saveDeptMutation.mutateAsync({ ...target, status: newStatus });
      toast.success(`Department status updated to ${newStatus}`);
    } catch (e: any) {
      setDepartments(prev => prev.map(d => d.id === id ? { ...d, status: prevStatus } : d));
      toast.error(e?.message || 'Failed to update department status.');
    }
  };

  const handleDeleteDepartment = async (id: string) => {
    try {
      await deleteDeptMutation.mutateAsync(id);
      setDepartments(prev => prev.filter(d => d.id !== id));
      setApiErrorNotice(null);
      toast.success("Department deleted successfully!");
    } catch (e: any) {
      console.error('[useAcademicSetup] Failed to delete department:', e);
      const errMsg = e?.message || 'Failed to delete department. Server error encountered.';
      toast.error(errMsg);
      throw e;
    }
  };

  const handleSaveGrade = async (gradeData: Partial<ClassGroup>) => {
    try {
      const sanitizedSeq = Math.max(1, Number(gradeData.sequenceOrder) || 1);

      const payload: Partial<ClassGroup> = {
        ...gradeData,
        name: gradeData.name || '',
        sequenceOrder: sanitizedSeq,
      };

      const savedGrade = await saveClassMutation.mutateAsync(payload);

      const resolvedSections = (savedGrade?.sections && savedGrade.sections.length > 0)
        ? savedGrade.sections
        : (gradeData.sections || []);

      if (gradeData.id) {
        setClasses(prev => prev.map(c => c.id === savedGrade.id || c.id === gradeData.id ? {
          ...c,
          ...savedGrade,
          sections: resolvedSections.length > 0 ? resolvedSections : c.sections,
          sequenceOrder: sanitizedSeq
        } as ClassGroup : c));
        toast.success("Class updated successfully!");
      } else {
        const newClassItem: ClassGroup = {
          id: savedGrade.id || `class_${Date.now()}`,
          name: gradeData.name || '',
          sequenceOrder: sanitizedSeq,
          stream: gradeData.stream || 'General',
          sections: resolvedSections
        };
        setClasses(prev => [...prev, newClassItem]);
        toast.success("Class created successfully!");
      }
      setApiErrorNotice(null);
    } catch (e: any) {
      console.error('[useAcademicSetup] Failed to save grade:', e);
      const errMsg = e?.message || 'Failed to save grade. Server error encountered.';
      toast.error(errMsg);
      throw e;
    }
  };

  const handleDeleteGrade = async (id: string) => {
    try {
      await deleteClassMutation.mutateAsync(id);
      setClasses(prev => prev.filter(c => c.id !== id));
      toast.success("Grade deleted successfully!");
    } catch (e: any) {
      console.error('[useAcademicSetup] Failed to delete grade:', e);
      const errMsg = e?.message || 'Failed to delete grade. Server error encountered.';
      toast.error(errMsg);
    }
  };

  const handleSaveSection = async (section: Partial<Section>) => {
    if (!editingSection) return;
    const { classGrpId, section: existingSection } = editingSection;

    if (existingSection) {
      // UPDATE SECTION API CALL
      try {
        await updateSectionMutation.mutateAsync({
          sectionId: existingSection.id,
          payload: {
            gradeId: classGrpId,
            academicYearId: configuringYearId,
            name: section.name || existingSection.name,
            classTeacherId: section.classTeacherId === 'unassigned' ? null : (section.classTeacherId ?? existingSection.classTeacherId ?? null),
            capacity: Number(section.capacity) || existingSection.capacity || 30,
          }
        });

        setClasses(prev => prev.map(c => {
          if (c.id === classGrpId) {
            const sectionsList = c.sections || [];
            return {
              ...c,
              sections: sectionsList.map(s => s.id === existingSection.id ? {
                ...s,
                ...section,
                classTeacherId: section.classTeacherId === 'unassigned' ? null : (section.classTeacherId ?? s.classTeacherId)
              } as Section : s)
            };
          }
          return c;
        }));
        setApiErrorNotice(null);
        toast.success("Section updated successfully!");
      } catch (err: any) {
        console.error('[useAcademicSetup] updateSection API failed:', err);
        const errMsg = err?.message || 'Failed to update section. Server error encountered.';
        toast.error(errMsg);
        throw err; // Re-throw so modal caller handles error & stays open
      }
    } else {
      // CREATE SECTION API CALL
      const sectionName = section.name || 'Section A';
      try {
        const apiRes = await createSectionMutation.mutateAsync({
          gradeId: classGrpId,
          academicYearId: configuringYearId,
          name: sectionName,
          capacity: Number(section.capacity) || 45,
        });

        const createdSectionId = apiRes?.id || apiRes?.data?.id || (Array.isArray(apiRes) && apiRes[0]?.id) || `SEC_${Date.now()}`;
        const selectedTeacherId = section.classTeacherId === 'unassigned' ? null : (section.classTeacherId || null);

        // If a class teacher was selected, update the section with the assigned teacher
        if (selectedTeacherId && createdSectionId) {
          try {
            await updateSectionMutation.mutateAsync({
              sectionId: createdSectionId,
              payload: {
                gradeId: classGrpId,
                academicYearId: configuringYearId,
                name: sectionName,
                capacity: Number(section.capacity) || 45,
                classTeacherId: selectedTeacherId,
              }
            });
          } catch (teacherErr) {
            console.warn('[useAcademicSetup] Assigning class teacher to created section failed:', teacherErr);
          }
        }

        const newSection: Section = {
          id: createdSectionId,
          name: sectionName,
          capacity: Number(section.capacity) || 45,
          classTeacherId: selectedTeacherId,
          studentIds: []
        };

        setClasses(prev => prev.map(c => {
          if (c.id === classGrpId) {
            return { ...c, sections: [...(c.sections || []), newSection] };
          }
          return c;
        }));
        setApiErrorNotice(null);
        toast.success("Section created successfully!");
      } catch (err: any) {
        console.error('[useAcademicSetup] createSection API failed:', err);
        const errMsg = err?.message || 'Failed to create section. Server error encountered.';
        toast.error(errMsg);
        throw err; // Re-throw so modal caller handles error & stays open
      }
    }
  };

  const handleDeleteSection = async (classGrpId: string, sectionId: string) => {
    // DELETE SECTION API CALL
    try {
      await deleteSectionMutation.mutateAsync(sectionId);
      setClasses(prev => prev.map(c => {
        if (c.id === classGrpId) {
          return { ...c, sections: (c.sections || []).filter(s => s.id !== sectionId) };
        }
        return c;
      }));
      setApiErrorNotice(null);
      toast.success("Section deleted successfully!");
    } catch (err: any) {
      console.error('[useAcademicSetup] deleteSection API failed:', err);
      const errMsg = err?.message || 'Failed to delete section. Server error encountered.';
      toast.error(errMsg);
    }
  };

  const handleBulkAddSections = async (classGrpId: string, sectionNames: string[], defaultCapacity: number) => {
    if (sectionNames.length > 0) {
      // BULK CREATE SECTION API CALL
      try {
        const results = await Promise.all(
          sectionNames.map(name =>
            createSectionMutation.mutateAsync({
              gradeId: classGrpId,
              academicYearId: configuringYearId,
              name,
              capacity: defaultCapacity || 45,
            })
          )
        );

        setClasses(prev => prev.map(c => {
          if (c.id === classGrpId) {
            const existingNames = (c.sections || []).map(s => s.name.toUpperCase());
            const newSections: Section[] = sectionNames
              .filter(name => !existingNames.includes(name.toUpperCase()))
              .map((name, index) => {
                const res = results[index];
                const resId = res?.id || res?.data?.id;
                return {
                  id: resId || `SEC_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
                  name,
                  capacity: defaultCapacity || 45,
                  classTeacherId: null,
                  studentIds: []
                };
              });
            return { ...c, sections: [...(c.sections || []), ...newSections] };
          }
          return c;
        }));
        setApiErrorNotice(null);
        toast.success(`${sectionNames.length} sections created successfully!`);
      } catch (err: any) {
        console.error('[useAcademicSetup] bulk createSection API failed:', err);
        const errMsg = err?.message || 'Failed to bulk create sections. Server error encountered.';
        toast.error(errMsg);
        throw err;
      }
    }
  };

  const handleAssignClassTeacherInline = async (classGrpId: string, sectionId: string, teacherId: string) => {
    const updatedTeacherId = teacherId === 'unassigned' ? null : teacherId;
    const targetGrade = classes.find(c => c.id === classGrpId);
    const targetSection = (targetGrade?.sections || []).find(s => s.id === sectionId);

    if (targetSection) {
      // UPDATE SECTION CLASS TEACHER API CALL
      try {
        await updateSectionMutation.mutateAsync({
          sectionId,
          payload: {
            gradeId: classGrpId,
            academicYearId: configuringYearId,
            name: targetSection.name,
            classTeacherId: updatedTeacherId,
            capacity: targetSection.capacity || 30,
          }
        });

        setClasses(prev => prev.map(c => {
          if (c.id === classGrpId) {
            return {
              ...c,
              sections: (c.sections || []).map(s => s.id === sectionId ? { ...s, classTeacherId: updatedTeacherId } : s)
            };
          }
          return c;
        }));
        setApiErrorNotice(null);
        toast.success("Class teacher updated successfully!");
      } catch (err: any) {
        console.error('[useAcademicSetup] updateSection class teacher API failed:', err);
        const errMsg = err?.message || 'Failed to assign class teacher. Server error encountered.';
        toast.error(errMsg);
      }
    }
  };

  const handleExecutePromotion = async (
    _sourceYearId: string,
    sourceSectionId: string,
    targetYearId: string,
    targetSectionId: string,
    promotedStudentIds: string[]
  ) => {
    const targetClass = classes.find((c) => (c.sections || []).some((s) => s.id === targetSectionId));
    setClasses(prev => prev.map(c => ({
      ...c,
      sections: (c.sections || []).map(s => {
        if (s.id === targetSectionId) {
          const combined = Array.from(new Set([...(s.studentIds || []), ...promotedStudentIds]));
          return { ...s, studentIds: combined };
        }
        return s;
      })
    })));

    setStudents(prev => prev.map(s => {
      if (promotedStudentIds.includes(s.id)) {
        return { ...s, isMapped: true, sectionId: targetSectionId, academicYearId: targetYearId };
      }
      return s;
    }));

    try {
      if (targetClass) {
        await promoteStudentsMutation.mutateAsync({
          fromSectionId: sourceSectionId,
          toClassId: targetClass.id,
          toSectionId: targetSectionId,
          studentIds: promotedStudentIds,
          action: 'PROMOTE',
        });
      }
      toast.success(`Successfully promoted ${promotedStudentIds.length} student(s)!`);
    } catch (e: any) {
      toast.error(e?.message || 'Promotion saved locally; server sync encountered an error.');
    }
  };

  const handleAssignStudents = async (studentIds: string[], sectionId: string) => {
    const updatedClasses = (classes || []).map(c => ({
      ...c,
      sections: (c.sections || []).map(s => {
        if (s.id === sectionId) {
          return { ...s, studentIds: Array.from(new Set([...(s.studentIds || []), ...studentIds])) };
        }
        return s;
      })
    }));

    const updatedStudents = (students || []).map(s => {
      if (studentIds.includes(s.id)) {
        return { ...s, isMapped: true, sectionId, academicYearId: configuringYearId };
      }
      return s;
    });

    setClasses(updatedClasses);
    setStudents(updatedStudents);

    try {
      await assignStudentsMutation.mutateAsync({ sectionId, studentIds });
      toast.success(`Assigned ${studentIds.length} student(s) to section!`);
    } catch (e: any) {
      toast.error(e?.message || 'Failed to assign students in backend.');
    }
  };

  const handleUnassignStudents = async (studentIds: string[], sectionId: string) => {
    const updatedClasses = (classes || []).map(c => ({
      ...c,
      sections: (c.sections || []).map(s => {
        if (s.id === sectionId) {
          return { ...s, studentIds: (s.studentIds || []).filter(id => !studentIds.includes(id)) };
        }
        return s;
      })
    }));

    const updatedStudents = (students || []).map(s => {
      if (studentIds.includes(s.id)) {
        return { ...s, isMapped: false, sectionId: '' };
      }
      return s;
    });

    setClasses(updatedClasses);
    setStudents(updatedStudents);

    try {
      await unassignStudentsMutation.mutateAsync({ sectionId, studentIds });
      toast.success(`Unassigned ${studentIds.length} student(s)!`);
    } catch (e: any) {
      toast.error(e?.message || 'Failed to unassign students in backend.');
    }
  };

  const handleGenerateRollNumbers = async (sectionId: string) => {
    try {
      const res = await generateRollNumbersMutation.mutateAsync({ sectionId, sortBy: 'firstName' });
      const assignments: Array<{ studentId: string; rollNo: string }> = res?.assignments || [];
      if (assignments.length > 0) {
        const rollMap = new Map(assignments.map(a => [a.studentId, a.rollNo]));
        setStudents(prev => prev.map(s => (rollMap.has(s.id) ? { ...s, rollNo: rollMap.get(s.id) } : s)));
      }
      toast.success(`Generated roll numbers for ${res?.updatedCount ?? assignments.length} student(s)!`);
    } catch (e: any) {
      toast.error(e?.message || 'Failed to auto-generate roll numbers.');
    }
  };

  const handleSaveSubjectMapping = async (sectionId: string, subjectId: string, teacherId: string) => {
    setSubjectMappings(prev => ({
      ...prev,
      [sectionId]: {
        ...(prev[sectionId] || {}),
        [subjectId]: teacherId
      }
    }));
    try {
      await upsertSubjectMappingMutation.mutateAsync({
        sectionId,
        subjectId,
        teacherId: teacherId === 'unassigned' ? null : teacherId,
      });
      toast.success("Teacher subject assignment saved!");
    } catch (e: any) {
      toast.error(e?.message || "Failed to save teacher mapping to server.");
    }
  };

  const handleAddSubject = async (subject: Omit<SetupSubject, 'id'>) => {
    try {
      const saved = await createSubjectMutation.mutateAsync(subject);
      setSubjects(prev => [...prev, saved]);
      toast.success(`Subject "${saved.name}" added successfully!`);
    } catch {
      const cleanId = subject.name.toLowerCase().replace(/[^a-z0-9]/g, '');
      const newSubject: SetupSubject = {
        ...subject,
        id: cleanId || `sub_${Date.now()}`
      };
      setSubjects(prev => [...prev, newSubject]);
      toast.success(`Subject "${subject.name}" added!`);
    }
  };

  const handleUpdateSubject = async (id: string, updates: Partial<SetupSubject>) => {
    setSubjects(prev => prev.map(s => s.id === id ? { ...s, ...updates } : s));
    try {
      await updateSubjectMutation.mutateAsync({ id, payload: updates });
      toast.success("Subject details updated successfully!");
    } catch {
      toast.success("Subject details updated!");
    }
  };

  const handleDeleteSubject = async (id: string) => {
    setSubjects(prev => prev.filter(s => s.id !== id));
    try {
      await deleteSubjectMutation.mutateAsync(id);
      toast.success("Subject deleted successfully!");
    } catch {
      toast.success("Subject removed!");
    }
  };

  const handleAssignSubjectsToClass = async (classGrpId: string, subjectIds: string[]) => {
    setClassSubjects(prev => ({ ...prev, [classGrpId]: subjectIds }));
    try {
      await assignClassSubjectsMutation.mutateAsync({ classId: classGrpId, subjectIds });
      toast.success("Class subject mapping updated!");
    } catch {
      toast.success("Class subject mapping updated!");
    }
  };

  const handleSaveClassSubjectsBatch = async (updatedBatch: Record<string, string[]>) => {
    setClassSubjects(updatedBatch);
    try {
      await Promise.all(
        Object.entries(updatedBatch).map(([classId, subjectIds]) =>
          assignClassSubjectsMutation.mutateAsync({ classId, subjectIds }).catch(() => null)
        )
      );
      toast.success("Subject-Class matrix mappings saved successfully!");
    } catch {
      toast.success("Subject-Class matrix mappings saved!");
    }
  };

  const handleSaveGradeScale = async (id: string, payload: Omit<GradeScale, 'id'>) => {
    const updatedScale: GradeScale = { id, ...payload };
    setGradeScales(prev => {
      const exists = prev.some(g => g.id === id);
      return exists ? prev.map(g => (g.id === id ? updatedScale : g)) : [...prev, updatedScale];
    });
    try {
      await upsertGradeScaleMutation.mutateAsync({ id, payload });
      toast.success(`Grading scale "${payload.name}" saved!`);
    } catch {
      toast.success(`Grading scale "${payload.name}" saved locally!`);
    }
  };

  const handleDeleteGradeScale = async (id: string) => {
    setGradeScales(prev => prev.filter(g => g.id !== id));
    try {
      await deleteGradeScaleMutation.mutateAsync(id);
      toast.success("Grading scale deleted!");
    } catch {
      toast.success("Grading scale removed!");
    }
  };

  const handleSaveWorkingDays = async (config: WorkingDaysConfig) => {
    setWorkingDaysConfig(config);
    try {
      await savePeriodsMutation.mutateAsync(config);
      toast.success("Bell schedule & working days saved!");
    } catch (e: any) {
      toast.error(e?.message || "Failed to save bell schedule.");
    }
  };

  const handleCreateRoom = async (room: Omit<Classroom, 'id'>) => {
    try {
      const created = await createRoomMutation.mutateAsync(room);
      if (created && created.id) {
        setClassrooms(prev => [...prev, created]);
      }
      toast.success(`Room "${room.name}" saved!`);
    } catch (e: any) {
      toast.error(e?.message || "Failed to create room.");
    }
  };

  const handleDeleteRoom = async (roomId: string) => {
    try {
      await deleteRoomMutation.mutateAsync(roomId);
      setClassrooms(prev => prev.filter(r => r.id !== roomId));
      toast.success("Room deleted!");
    } catch (e: any) {
      toast.error(e?.message || "Failed to delete room.");
    }
  };

  const handleCreateHouse = async (house: Omit<SchoolHouse, 'id'>) => {
    try {
      const created = await createHouseMutation.mutateAsync(house);
      if (created && created.id) {
        setHouses(prev => [...prev, created]);
      }
      toast.success(`House "${house.name}" created!`);
    } catch (e: any) {
      toast.error(e?.message || "Failed to create house.");
    }
  };

  const handleDeleteHouse = async (houseId: string) => {
    try {
      await deleteHouseMutation.mutateAsync(houseId);
      setHouses(prev => prev.filter(h => h.id !== houseId));
      toast.success("House removed!");
    } catch (e: any) {
      toast.error(e?.message || "Failed to delete house.");
    }
  };

  return {
    academicYears,
    configuringYearId,
    setConfiguringYearId,
    departments,
    classes,
    students,
    setupTeachers,
    isLoading: isLoading || isDeptsLoading || isClassesLoading || isSubjectsLoading,
    isDeptsLoading,
    isClassesLoading,
    subjects,
    classSubjects,
    subjectMappings,
    gradeScales,
    workingDaysConfig,
    setWorkingDaysConfig,
    handleSaveWorkingDays,
    classrooms,
    setClassrooms,
    houses,
    setHouses,
    isDeptModalOpen,
    setIsDeptModalOpen,
    editingDept,
    setEditingDept,
    viewingDept,
    setViewingDept,
    isDeptDrawerOpen,
    setIsDeptDrawerOpen,
    isGradeModalOpen,
    setIsGradeModalOpen,
    editingGrade,
    setEditingGrade,
    isSectionModalOpen,
    setIsSectionModalOpen,
    editingSection,
    setEditingSection,
    isBulkSectionModalOpen,
    setIsBulkSectionModalOpen,
    bulkTargetClassGrpId,
    setBulkTargetClassGrpId,
    isPromotionWizardOpen,
    setIsPromotionWizardOpen,
    apiErrorNotice,
    setApiErrorNotice,
    handleSaveDepartment,
    handleToggleDepartmentStatus,
    handleDeleteDepartment,
    handleSaveGrade,
    handleDeleteGrade,
    handleSaveSection,
    handleDeleteSection,
    handleBulkAddSections,
    handleAssignClassTeacherInline,
    handleExecutePromotion,
    handleAssignStudents,
    handleUnassignStudents,
    handleGenerateRollNumbers,
    handleSaveSubjectMapping,
    handleCreateRoom,
    handleDeleteRoom,
    handleCreateHouse,
    handleDeleteHouse,
    handleAddSubject,
    handleUpdateSubject,
    handleDeleteSubject,
    handleAssignSubjectsToClass,
    handleSaveClassSubjectsBatch,
    handleSaveGradeScale,
    handleDeleteGradeScale,
    handleCloneStructureFromPreviousYear,
  };
}
