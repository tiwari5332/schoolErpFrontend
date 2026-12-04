import { useState, useEffect } from 'react';
import { ScheduleSession, TimeSlot, Teacher, Subject, ClassSection } from '../Constants';
import { ScheduleApi } from '../api/ScheduleApi';
import { toast } from '@/components/ui/Toast';

type EnrichedClassSection = ClassSection & { parentClassId: string; sectionId: string };

export function useScheduleManagement() {
  const [sessions, setSessions] = useState<ScheduleSession[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [classes, setClasses] = useState<EnrichedClassSection[]>([]);
  const [timeSlots, setTimeSlots] = useState<TimeSlot[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [viewMode, setViewMode] = useState<'class' | 'teacher'>('class');
  const [activeClassId, setActiveClassId] = useState<string>('');
  const [activeTeacherId, setActiveTeacherId] = useState<string>('');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalContext, setModalContext] = useState<{ day: string; slot: TimeSlot } | null>(null);
  const [hoveredSlot, setHoveredSlot] = useState<TimeSlot | null>(null);

  useEffect(() => {
    const fetchBaseData = async () => {
      try {
        setIsLoading(true);
        const [fetchedTeachers, fetchedSubjects, fetchedClasses, fetchedTimeSlots] = await Promise.all([
          ScheduleApi.getTeachers(),
          ScheduleApi.getSubjects(),
          ScheduleApi.getClasses(),
          ScheduleApi.getTimeSlots(),
        ]);

        setTeachers(fetchedTeachers);
        setSubjects(fetchedSubjects);
        setClasses(fetchedClasses);
        setTimeSlots(fetchedTimeSlots);

        if (fetchedClasses.length > 0) setActiveClassId(fetchedClasses[0].id);
        if (fetchedTeachers.length > 0) setActiveTeacherId(fetchedTeachers[0].id);
      } catch (error) {
        console.error('Failed to fetch schedule data', error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchBaseData();
  }, []);

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      try {
        if (viewMode === 'class' && activeClassId) {
          const cls = classes.find((c) => c.id === activeClassId);
          if (cls) {
            const rows = await ScheduleApi.getSessionsByClass(cls.parentClassId, cls.sectionId);
            if (!cancelled) setSessions(rows);
          }
        } else if (viewMode === 'teacher' && activeTeacherId) {
          const rows = await ScheduleApi.getSessionsByTeacher(activeTeacherId);
          if (!cancelled) setSessions(rows);
        }
      } catch {
        if (!cancelled) setSessions([]);
      }
    };
    run();
    return () => {
      cancelled = true;
    };
  }, [viewMode, activeClassId, activeTeacherId, classes]);

  const activeFilterId = viewMode === 'class' ? activeClassId : activeTeacherId;

  const handleSlotClick = (day: string, slot: TimeSlot) => {
    if (viewMode === 'class') {
      setModalContext({ day, slot });
      setIsModalOpen(true);
    } else {
      toast.info("Switch to 'Class View' to assign a period to this class timetable.");
    }
  };

  const handleSaveSession = async (newSessionData: Partial<ScheduleSession>) => {
    const cls = classes.find((c) => c.id === (newSessionData.classId || activeClassId));
    if (!cls || !modalContext) return;
    try {
      const saved = await ScheduleApi.saveSession({
        classId: cls.parentClassId,
        sectionId: cls.sectionId,
        dayOfWeek: newSessionData.dayOfWeek || modalContext.day,
        periodId: newSessionData.timeSlotId || modalContext.slot.id,
        subjectId: newSessionData.subjectId || '',
        teacherId: newSessionData.teacherId || '',
        room: newSessionData.room,
      });
      setSessions((prev) => {
        const filtered = prev.filter(
          (s) => !(s.dayOfWeek === saved.dayOfWeek && s.timeSlotId === saved.timeSlotId && s.classId === saved.classId)
        );
        return [...filtered, saved];
      });
      toast.success('Timetable period saved!');
      setIsModalOpen(false);
      setModalContext(null);
    } catch (e: any) {
      toast.error(e?.message || 'Failed to save period (check for teacher clash).');
    }
  };

  const handleDeleteSession = async (sessionId: string) => {
    try {
      await ScheduleApi.deleteSession(sessionId);
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
      toast.success('Timetable slot cleared.');
    } catch (e: any) {
      toast.error(e?.message || 'Failed to delete period.');
    }
  };

  return {
    sessions,
    teachers,
    subjects,
    classes,
    timeSlots,
    isLoading,
    viewMode,
    setViewMode,
    activeClassId,
    setActiveClassId,
    activeTeacherId,
    setActiveTeacherId,
    isModalOpen,
    setIsModalOpen,
    modalContext,
    setModalContext,
    hoveredSlot,
    setHoveredSlot,
    activeFilterId,
    handleSlotClick,
    handleSaveSession,
    handleDeleteSession,
  };
}
