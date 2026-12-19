import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Button } from "../../../components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "../../../components/ui/dialog";
import { Checkbox } from "../../../components/ui/checkbox";
import { Label } from "../../../components/ui/label";
import { Input } from "../../../components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../../components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "../../../components/ui/card";
import {
  Plus,
  AlertTriangle,
  Upload,
  FileSpreadsheet,
  Image,
  UserCheck,
  UserX,
  UserPlus,
  Users,
  TrendingUp,
  Calendar as CalendarIcon,
  ArrowRight,
  GraduationCap,
  Sparkles,
  ShieldCheck
} from "lucide-react";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';

import { GRADES, Student } from '../constant';
import { useStudentManagement } from '../hooks/useStudentManagement';
import { StudentForm } from './StudentForm';
import { StudentDetailView } from './StudentDetailView';
import { StudentTable } from './StudentTable';
import { StudentFilters } from './StudentFilters';
import { StudentAcademicRecords } from './StudentAcademicRecords';
import { StudentStats } from './StudentStats';
import { useClassesQuery, usePromoteStudentsMutation } from '@/api/queries/useAcademicQuery';
import { useAutoAssignRollNumbers, useBulkUpdateStudentStatus } from '@/api/queries/useStudentsQuery';
import { useSessions } from '@/features/academic-sessions/hooks/useSessions';
import { useNavigate } from 'react-router-dom';
import studentService from '@/api/services/studentService';
import { DataStateWrapper, TableSkeleton } from '@/components/Loaders';
import { toast } from '@/components/ui/Toast';
import { ROUTES } from '@/shared/constants/routes';
import { usePermission } from '@/shared/hooks/usePermission';

export function StudentManagement() {
  const { can, canAny } = usePermission();
  const canCreateStudent = can('students.create');
  const canUpdateStudent = can('students.update');
  const canDeleteStudent = can('students.delete');
  const canPromoteStudent = can('students.promote');
  const canBulkImport = can('students.import');
  const canExportStudents = canAny(['students.view', 'reports.view']);
  const {
    students,
    isLoading,
    searchTerm,
    setSearchTerm,
    selectedGrade,
    setSelectedGrade,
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
  } = useStudentManagement();

  const navigate = useNavigate();
  const { classes: liveClasses } = useClassesQuery();
  const { sessions: liveSessions } = useSessions();
  const promoteMutation = usePromoteStudentsMutation();
  const bulkStatusMutation = useBulkUpdateStudentStatus();
  const autoRollMutation = useAutoAssignRollNumbers();

  // Active top tab state: Dashboard | Students | View Report | Promotions
  const [activeTab, setActiveTab] = useState<'dashboard' | 'students' | 'view-report' | 'promotions'>('dashboard');

  // Bulk operations menu state
  const [isBulkOpen, setIsBulkOpen] = useState(false);
  const bulkRef = useRef<HTMLDivElement>(null);

  // Dashboard filter states
  const [dashboardSession, setDashboardSession] = useState<string>('all');
  const [dashboardClass, setDashboardClass] = useState<string>('all');
  const [dashboardSection, setDashboardSection] = useState<string>('all');

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (bulkRef.current && !bulkRef.current.contains(event.target as Node)) {
        setIsBulkOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Extended filter states for Students tab
  const [selectedSection, setSelectedSection] = useState<string>('all');
  const [selectedBatch, setSelectedBatch] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [feeDueOnly, setFeeDueOnly] = useState<boolean>(false);
  const [emailTerm, setEmailTerm] = useState<string>('');
  const [showPromotedOnly, setShowPromotedOnly] = useState<boolean>(false);
  const [showBlockedOnly, setShowBlockedOnly] = useState<boolean>(false);

  // Auto-roll modal state
  const [isAutoRollOpen, setIsAutoRollOpen] = useState(false);
  const [rawRollClassId, setRollClassId] = useState<string>('');
  const [rollSectionId, setRollSectionId] = useState<string>('all');
  const [rollSortBy, setRollSortBy] = useState<'NAME' | 'ADMISSION_NO'>('NAME');
  const [rollPrefix, setRollPrefix] = useState<string>('');

  // Promotions tab states
  const currentSessionObj = liveSessions.find((s) => s.isCurrent) || liveSessions[0];
  const [rawNextSession, setNextSession] = useState<string>('');
  const [rawCurrentClass, setCurrentClass] = useState<string>('');
  const [currentSectionFilter, setCurrentSectionFilter] = useState<string>('all');
  const [rawNextClass, setNextClass] = useState<string>('');
  const [promotionAction, setPromotionAction] = useState<'PROMOTE' | 'RETAIN' | 'GRADUATE'>('PROMOTE');
  const [allotSameSection, setAllotSameSection] = useState<boolean>(true);
  const [allotSameRoll, setAllotSameRoll] = useState<boolean>(true);
  const [carryForwardDues, setCarryForwardDues] = useState<boolean>(true);

  const nextSession = useMemo(() => {
    if (rawNextSession) return rawNextSession;
    const next = liveSessions.find((s) => !s.isCurrent) || liveSessions[0];
    return next?.id || '';
  }, [rawNextSession, liveSessions]);

  const currentClass = rawCurrentClass || liveClasses[0]?.id || '';
  const nextClass = rawNextClass || liveClasses[1]?.id || liveClasses[0]?.id || '';
  const rollClassId = rawRollClassId || liveClasses[0]?.id || '';

  const allSectionNames = useMemo(() => {
    const set = new Set<string>(['A', 'B', 'C', 'D']);
    liveClasses.forEach((c) => {
      (c.sections || []).forEach((s: any) => {
        if (s?.name) set.add(s.name);
      });
    });
    return Array.from(set).sort();
  }, [liveClasses]);

  const dashboardFilteredStudents = useMemo(() => {
    return students.filter((s) => {
      if (!s) return false;
      const matchesSes =
        dashboardSession === 'all' ||
        s.sessionId === dashboardSession ||
        s.batchCode === dashboardSession;
      const matchesCls =
        dashboardClass === 'all' ||
        s.classId === dashboardClass ||
        s.grade === dashboardClass;
      const secName = s.section || s.class || 'A';
      const matchesSec = dashboardSection === 'all' || secName === dashboardSection;
      return matchesSes && matchesCls && matchesSec;
    });
  }, [students, dashboardSession, dashboardClass, dashboardSection]);

  // Dashboard Student Lifecycle Statistics (Computed strictly from filtered live students)
  const dashboardStats = useMemo(() => {
    const scope = dashboardFilteredStudents;
    const total = scope.length;
    const transferredOrAlumni = scope.filter((s) =>
      ['transferred', 'alumni'].includes(String(s.status || '').toLowerCase()),
    ).length;
    const inactiveOrSuspended = scope.filter((s) =>
      ['inactive', 'suspended'].includes(String(s.status || '').toLowerCase()),
    ).length;
    const active = Math.max(0, total - transferredOrAlumni - inactiveOrSuspended);
    const inactive = transferredOrAlumni + inactiveOrSuspended;
    const currentMonth = new Date().toISOString().slice(0, 7);
    const newAdmissions = scope.filter(
      s => typeof s.admissionDate === 'string' && s.admissionDate.startsWith(currentMonth),
    ).length;
    const eligibleForPromotion = active;
    const verifiedGuardians = scope.filter(
      (s) => Boolean(s.guardianName || s.guardian) && Boolean(s.guardianPhone || s.phone),
    ).length;

    const activePct = total > 0 ? ((active / total) * 100).toFixed(1) : '0.0';
    const inactivePct = total > 0 ? ((inactive / total) * 100).toFixed(1) : '0.0';
    const promotionPct = total > 0 ? ((eligibleForPromotion / total) * 100).toFixed(1) : '0.0';

    return {
      total,
      active,
      inactive,
      inactiveOrSuspended,
      transferredOrAlumni,
      newAdmissions,
      eligibleForPromotion,
      verifiedGuardians,
      activePct,
      inactivePct,
      promotionPct,
      retentionRate: activePct
    };
  }, [dashboardFilteredStudents]);

  // Mutually exclusive Donut chart buckets so slices sum strictly to 100% of total roster
  const pieData = [
    { name: 'Active', value: dashboardStats.active, color: '#3b82f6' },
    { name: 'Inactive / Suspended', value: dashboardStats.inactiveOrSuspended, color: '#f59e0b' },
    { name: 'Transferred / Alumni', value: dashboardStats.transferredOrAlumni, color: '#8b5cf6' },
  ];

  // Comprehensive student filtering for Students tab
  const filteredStudents = useMemo(() => {
    return students.filter(student => {
      if (!student) return false;
      const name = (student.name || '').toLowerCase();
      const id = (student.id || '').toLowerCase();
      const admNo = (student.admissionNo || '').toLowerCase();
      const roll = (student.rollNo || '').toLowerCase();
      const email = (student.email || '').toLowerCase();
      const grade = student.grade || '';

      const query = (searchTerm || '').toLowerCase();
      const matchesSearch = name.includes(query) || id.includes(query) || admNo.includes(query) || roll.includes(query) || email.includes(query);
      const matchesGrade = selectedGrade === 'all' || grade === selectedGrade;

      const sectionDisplay = student.section || student.class || 'A';
      const matchesSection = selectedSection === 'all' || sectionDisplay === selectedSection;

      const batchDisplay = student.sessionId || student.batchCode || '';
      const matchesBatch = selectedBatch === 'all' || batchDisplay === selectedBatch;

      const matchesStatus = selectedStatus === 'all' || String(student.status || '').toLowerCase() === selectedStatus.toLowerCase();
      const matchesFeeDue = !feeDueOnly || Number(student.feeDue || 0) > 0;
      const matchesEmail = !emailTerm || email.includes(emailTerm.toLowerCase());
      const matchesPromoted = !showPromotedOnly || student.isPromoted === true;
      const matchesBlocked = !showBlockedOnly || student.isBlocked === true || String(student.status || '').toLowerCase() === 'suspended';

      return matchesSearch && matchesGrade && matchesSection && matchesBatch && matchesStatus && matchesFeeDue && matchesEmail && matchesPromoted && matchesBlocked;
    });
  }, [students, searchTerm, selectedGrade, selectedSection, selectedBatch, selectedStatus, feeDueOnly, emailTerm, showPromotedOnly, showBlockedOnly]);

  const handleClearFilters = () => {
    setSearchTerm('');
    setSelectedGrade('all');
    setSelectedSection('all');
    setSelectedBatch('all');
    setSelectedStatus('all');
    setFeeDueOnly(false);
    setEmailTerm('');
    setShowPromotedOnly(false);
    setShowBlockedOnly(false);
  };

  const handleBatchIdCards = async (studentIds: string[]) => {
    try {
      await studentService.downloadBatchIdCardsPdf(studentIds);
      toast.success(`Downloaded batch ID cards PDF for ${studentIds.length} student(s).`);
    } catch (e: any) {
      toast.error(e?.response?.data?.error?.message || e?.message || 'Batch ID cards download failed.');
    }
  };

  const handleBulkStatusChange = async (studentIds: string[], status: 'ACTIVE' | 'INACTIVE' | 'SUSPENDED' | 'ALUMNI') => {
    try {
      await bulkStatusMutation.mutateAsync({ studentIds, status });
      toast.success(`Updated status to ${status} for ${studentIds.length} student(s).`);
    } catch (e: any) {
      toast.error(e?.response?.data?.error?.message || 'Bulk status update failed.');
    }
  };

  const handleExportSelected = (rows: Student[]) => {
    const header = ['Student ID', 'Student Name', 'Class', 'Section', 'Status', 'Guardian', 'Phone', 'Email', 'Fee Due'];
    const csvLines = [
      header.join(','),
      ...rows.map((s) =>
        [
          s.admissionNo || s.id,
          s.name,
          s.grade,
          s.section || s.class,
          s.status,
          s.guardian || '',
          s.guardianPhone || s.phone || '',
          s.email || '',
          Number(s.feeDue || 0),
        ]
          .map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`)
          .join(','),
      ),
    ];
    const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Students_Roster_${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
    toast.success(`Exported ${rows.length} student record(s) to CSV.`);
  };

  const handleRunAutoRoll = async () => {
    if (!rollClassId) {
      toast.error('Select a class first.');
      return;
    }
    try {
      const res = await autoRollMutation.mutateAsync({
        classId: rollClassId,
        sectionId: rollSectionId !== 'all' ? rollSectionId : undefined,
        sortBy: rollSortBy,
        prefix: rollPrefix.trim(),
      });
      setIsAutoRollOpen(false);
      toast.success(`Assigned sequential roll numbers to ${res?.updatedCount || 0} active student(s).`);
    } catch (e: any) {
      toast.error(e?.response?.data?.error?.message || 'Roll number assignment failed.');
    }
  };

  const promotionSourceClass = liveClasses.find(
    (c) => c.id === currentClass || c.grade === currentClass || c.name === currentClass,
  );
  const promotionMatchingStudents = useMemo(() => {
    if (!promotionSourceClass) return [];
    return students.filter((s) => {
      const clsMatch = (s as any).classId === promotionSourceClass.id || s.grade === promotionSourceClass.name;
      const secMatch = currentSectionFilter === 'all' || s.sectionId === currentSectionFilter || s.section === currentSectionFilter;
      return clsMatch && secMatch && String(s.status || '').toLowerCase() === 'active';
    });
  }, [students, promotionSourceClass, currentSectionFilter]);

  const handlePromoteStudents = async () => {
    if (!promotionSourceClass) {
      toast.error('Select a valid source class from Academic Setup.');
      return;
    }
    if (promotionMatchingStudents.length === 0) {
      toast.error(`No active students found in ${promotionSourceClass.name}.`);
      return;
    }
    const targetClassObj = liveClasses.find(
      (c) => c.id === nextClass || c.grade === nextClass || c.name === nextClass,
    );
    const nextSessionObj = liveSessions.find((s) => s.id === nextSession || s.name === nextSession) || liveSessions[0];
    const effectiveAction = nextClass === 'GRADUATED' ? 'GRADUATE' : promotionAction;

    if (effectiveAction === 'PROMOTE' && !targetClassObj) {
      toast.error('Select a target class to promote into.');
      return;
    }

    try {
      const result = await promoteMutation.mutateAsync({
        fromSessionId: currentSessionObj?.id || currentSessionObj?.name,
        toSessionId: nextSessionObj?.id || nextSession || 'NEXT',
        fromClassId: promotionSourceClass.id,
        fromSectionId: currentSectionFilter !== 'all' ? currentSectionFilter : undefined,
        toClassId: effectiveAction === 'GRADUATE' ? 'GRADUATED' : targetClassObj!.id,
        toSectionId: !allotSameSection && targetClassObj?.sections?.[0]?.id ? targetClassObj.sections[0].id : undefined,
        studentIds: promotionMatchingStudents.map((s) => s.id),
        action: effectiveAction,
        allotSameSection,
        allotSameRoll,
        carryForwardDues,
      });
      toast.success(
        effectiveAction === 'GRADUATE'
          ? `Marked ${result?.succeeded || promotionMatchingStudents.length} student(s) as Alumni.`
          : effectiveAction === 'RETAIN'
            ? `Retained ${result?.succeeded || promotionMatchingStudents.length} student(s) in ${promotionSourceClass.name}.`
            : `Promoted ${result?.succeeded || promotionMatchingStudents.length} student(s) to ${targetClassObj?.name || nextClass}.`,
      );
    } catch (e: any) {
      toast.error(e?.response?.data?.error?.message || e?.message || 'Student promotion failed.');
    }
  };

  if (isFormOpen) {
    return <StudentForm student={editCandidate || undefined} onClose={() => setIsFormOpen(false)} onSave={handleFormSave} />;
  }

  if (isDetailViewOpen && selectedStudent) {
    return (
      <div className="space-y-6">
        <StudentDetailView student={selectedStudent} onClose={handleCloseDetailView} />
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-12">
      {/* Header & Subtitle */}
      <div className="flex flex-col sm:flex-row gap-4 justify-between items-start sm:items-center">
        <div>
          <h2 className="text-2xl font-bold bg-gradient-to-r from-indigo-600 via-purple-600 to-cyan-600 bg-clip-text text-transparent">
            Student Management
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Efficiently manage students, reports, promotions, and bulk operations
          </p>
        </div>

        {/* Top Right Actions (+ Add Student & Bulk Upload) */}
        <div className="flex items-center gap-2">
          {canCreateStudent && (
            <Button
              onClick={handleAddClick}
              className="gap-2 gradient-indigo text-white shadow-colored-indigo hover:scale-[1.02] transition-all duration-200 h-10 px-4 rounded-xl text-xs font-semibold"
            >
              <Plus className="h-4 w-4" />
              Add Student
            </Button>
          )}

          {/* Bulk Operations Dropdown */}
          {canBulkImport && (
            <div className="relative" ref={bulkRef}>
              <Button
                variant="outline"
                onClick={() => setIsBulkOpen(!isBulkOpen)}
                className="h-10 w-10 p-0 rounded-xl border-slate-200 hover:bg-slate-50 hover:border-indigo-300 text-slate-700 transition-all"
                title="Bulk Operations"
              >
                <Upload className="h-4 w-4 text-slate-600" />
              </Button>

              {isBulkOpen && (
                <div className="absolute right-0 mt-2 w-48 p-1.5 rounded-2xl bg-white shadow-xl border border-slate-100 space-y-1 z-50 animate-in fade-in zoom-in-95">
                  <button
                    onClick={() => { setIsBulkOpen(false); navigate(`${ROUTES.BULK_UPLOAD}?entity=students`); }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-indigo-50 hover:text-indigo-600 rounded-xl transition-colors"
                  >
                    <Upload className="h-3.5 w-3.5 text-indigo-500" />
                    Bulk Upload
                  </button>
                  <button
                    onClick={() => { setIsBulkOpen(false); navigate(`${ROUTES.BULK_UPLOAD}?entity=students&mode=update`); }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-cyan-50 hover:text-cyan-600 rounded-xl transition-colors"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5 text-cyan-500" />
                    Bulk Update
                  </button>
                  <button
                    onClick={() => { setIsBulkOpen(false); navigate(`${ROUTES.BULK_UPLOAD}?entity=students&mode=photos`); }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-purple-50 hover:text-purple-600 rounded-xl transition-colors"
                  >
                    <Image className="h-3.5 w-3.5 text-purple-500" />
                    Bulk Photo Upload
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Top Navigation Tabs: Dashboard | Students | View Report | Promotions */}
      <div className="flex border-b border-slate-200 gap-8">
        <button
          onClick={() => setActiveTab('dashboard')}
          className={`pb-3 text-xs font-bold transition-all relative ${activeTab === 'dashboard'
              ? 'text-indigo-600 border-b-2 border-indigo-600'
              : 'text-slate-500 hover:text-slate-800'
            }`}
        >
          Dashboard
        </button>
        <button
          onClick={() => setActiveTab('students')}
          className={`pb-3 text-xs font-bold transition-all relative ${activeTab === 'students'
              ? 'text-indigo-600 border-b-2 border-indigo-600'
              : 'text-slate-500 hover:text-slate-800'
            }`}
        >
          Students
        </button>
        <button
          onClick={() => setActiveTab('view-report')}
          className={`pb-3 text-xs font-bold transition-all relative ${activeTab === 'view-report'
              ? 'text-indigo-600 border-b-2 border-indigo-600'
              : 'text-slate-500 hover:text-slate-800'
            }`}
        >
          View Report
        </button>
        {canPromoteStudent && (
          <button
            onClick={() => setActiveTab('promotions')}
            className={`pb-3 text-xs font-bold transition-all relative ${activeTab === 'promotions'
                ? 'text-indigo-600 border-b-2 border-indigo-600'
                : 'text-slate-500 hover:text-slate-800'
              }`}
          >
            Promotions
          </button>
        )}
      </div>

      {/* ════════════════════════════════════════════════════════ */}
      {/* TAB 1: DASHBOARD (SAME ATTENDANCE UX, BUT STUDENT CONTENT) */}
      {/* ════════════════════════════════════════════════════════ */}
      {activeTab === 'dashboard' && (
        <div className="space-y-6">
          {/* Hero Banner with Attendance UX */}
          <div className="relative overflow-hidden rounded-2xl p-6 text-white shadow-lg bg-gradient-to-r from-indigo-600 via-purple-600 to-cyan-500 transition-all">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-white/90">
                  <TrendingUp className="h-5 w-5" />
                  <span className="font-semibold text-lg">
                    Student Overview & Demographics Analytics
                  </span>
                </div>
                <div className="flex items-center gap-2 text-xs text-white/80 mt-2">
                  <CalendarIcon className="h-3.5 w-3.5" />
                  <span>Academic Session {liveSessions.find((s) => s.isCurrent)?.name || `${new Date().getFullYear()}-${String(new Date().getFullYear() + 1).slice(-2)}`}</span>
                </div>
              </div>
              <Button
                onClick={() => setActiveTab('students')}
                className="bg-white font-medium text-sm text-indigo-700 hover:bg-slate-100 shadow-md transition-all self-start sm:self-auto gap-2 rounded-xl px-5 py-2"
              >
                View Student Roster <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* Filter Bar */}
          <Card className="border border-slate-200/80 shadow-sm bg-white rounded-2xl">
            <CardContent className="p-4 grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-600 flex items-center gap-1.5">
                  <CalendarIcon className="h-3.5 w-3.5 text-slate-400" /> Academic Session
                </label>
                <Select value={dashboardSession} onValueChange={setDashboardSession}>
                  <SelectTrigger className="rounded-xl border-slate-200 h-10 text-sm">
                    <SelectValue placeholder="All Sessions" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Sessions</SelectItem>
                    {liveSessions.length > 0 ? (
                      liveSessions.map((ses) => (
                        <SelectItem key={ses.id} value={ses.id}>
                          {ses.name} {ses.isCurrent ? '(Active)' : ''}
                        </SelectItem>
                      ))
                    ) : (
                      <>
                        <SelectItem value="2024-2025">2024 - 2025</SelectItem>
                        <SelectItem value="2025-2026">2025 - 2026</SelectItem>
                      </>
                    )}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-600">Class</label>
                <Select value={dashboardClass} onValueChange={setDashboardClass}>
                  <SelectTrigger className="rounded-xl border-slate-200 h-10 text-sm">
                    <SelectValue placeholder="Select class" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Classes</SelectItem>
                    {(liveClasses.length > 0 ? liveClasses.map((c) => ({ id: c.id, label: c.name })) : GRADES.map((g) => ({ id: g, label: g }))).map(c => (
                      <SelectItem key={c.id} value={c.id}>{c.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-600">Section</label>
                <Select value={dashboardSection} onValueChange={setDashboardSection}>
                  <SelectTrigger className="rounded-xl border-slate-200 h-10 text-sm">
                    <SelectValue placeholder="Select section" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Sections</SelectItem>
                    {allSectionNames.map((sec) => (
                      <SelectItem key={sec} value={sec}>Section {sec}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>

          {/* 4 Status Gradient Cards (Strictly Student Lifecycle Metrics) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {/* Total Enrolled Students */}
            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-indigo-700 to-purple-900 p-5 text-white shadow-md">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-indigo-200">Total Enrolled</span>
                <div className="h-9 w-9 rounded-xl bg-white/10 flex items-center justify-center">
                  <Users className="h-5 w-5 text-white" />
                </div>
              </div>
              <div className="mt-4 text-3xl font-bold">{dashboardStats.total}</div>
              <div className="mt-3 h-1.5 w-full bg-white/20 rounded-full overflow-hidden">
                <div className="h-full bg-indigo-400 rounded-full" style={{ width: `100%` }} />
              </div>
              <div className="mt-2 text-[11px] text-indigo-200 flex justify-between">
                <span>100% Capacity</span>
                <span>Active Roster</span>
              </div>
            </div>

            {/* Active Students */}
            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-800 p-5 text-white shadow-md">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-emerald-100">Active Students</span>
                <div className="h-9 w-9 rounded-xl bg-white/10 flex items-center justify-center">
                  <UserCheck className="h-5 w-5 text-white" />
                </div>
              </div>
              <div className="mt-4 text-3xl font-bold">{dashboardStats.active}</div>
              <div className="mt-3 h-1.5 w-full bg-white/20 rounded-full overflow-hidden">
                <div className="h-full bg-emerald-300 rounded-full" style={{ width: `${dashboardStats.activePct}%` }} />
              </div>
              <div className="mt-2 text-[11px] text-emerald-100 flex justify-between">
                <span>{dashboardStats.activePct}% Active</span>
                <span>Regular Status</span>
              </div>
            </div>

            {/* New Admissions */}
            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-sky-500 to-blue-700 p-5 text-white shadow-md">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-sky-100">New Admissions</span>
                <div className="h-9 w-9 rounded-xl bg-white/10 flex items-center justify-center">
                  <UserPlus className="h-5 w-5 text-white" />
                </div>
              </div>
              <div className="mt-4 text-3xl font-bold">{dashboardStats.newAdmissions}</div>
              <div className="mt-3 h-1.5 w-full bg-white/20 rounded-full overflow-hidden">
                <div className="h-full bg-sky-200 rounded-full" style={{ width: `65%` }} />
              </div>
              <div className="mt-2 text-[11px] text-sky-100 flex justify-between">
                <span>This Session</span>
                <span>Fresh Enrollments</span>
              </div>
            </div>

            {/* Eligible for Promotion */}
            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-purple-600 to-fuchsia-700 p-5 text-white shadow-md">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-purple-100">Eligible for Promotion</span>
                <div className="h-9 w-9 rounded-xl bg-white/10 flex items-center justify-center">
                  <GraduationCap className="h-5 w-5 text-white" />
                </div>
              </div>
              <div className="mt-4 text-3xl font-bold">{dashboardStats.eligibleForPromotion}</div>
              <div className="mt-3 h-1.5 w-full bg-white/20 rounded-full overflow-hidden">
                <div className="h-full bg-fuchsia-300 rounded-full" style={{ width: `${dashboardStats.promotionPct}%` }} />
              </div>
              <div className="mt-2 text-[11px] text-purple-100 flex justify-between">
                <span>{dashboardStats.promotionPct}% Ready</span>
                <span>Next Session</span>
              </div>
            </div>
          </div>

          {/* Student Status Breakdown Chart & Detail Metrics */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Donut Chart Side */}
            <Card className="lg:col-span-2 border border-slate-200/80 shadow-sm rounded-2xl bg-white">
              <CardHeader className="pb-2">
                <CardTitle className="text-center text-lg font-semibold text-slate-800">
                  Student Status & Lifecycle Breakdown
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col items-center justify-center py-6">
                <div className="h-64 w-full flex justify-center items-center">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={pieData}
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={90}
                        paddingAngle={4}
                        dataKey="value"
                      >
                        {pieData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                {/* Custom Legend */}
                <div className="flex flex-wrap justify-center gap-6 mt-4 text-xs font-medium text-slate-600">
                  <div className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded-full bg-blue-600 inline-block" />
                    <span>Active ({dashboardStats.active})</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded-full bg-amber-500 inline-block" />
                    <span>Inactive / Suspended ({dashboardStats.inactiveOrSuspended})</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded-full bg-purple-600 inline-block" />
                    <span>Transferred / Alumni ({dashboardStats.transferredOrAlumni})</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Detail Metric Cards Grid */}
            <div className="grid grid-cols-2 gap-4">
              <Card className="border border-slate-100 shadow-sm rounded-2xl p-4 bg-white flex flex-col justify-between">
                <div className="h-9 w-9 rounded-full bg-emerald-50 flex items-center justify-center">
                  <UserCheck className="h-5 w-5 text-emerald-600" />
                </div>
                <div className="mt-4">
                  <div className="text-xs text-slate-500">Active Students</div>
                  <div className="text-2xl font-bold text-slate-800">{dashboardStats.active}</div>
                </div>
              </Card>

              <Card className="border border-slate-100 shadow-sm rounded-2xl p-4 bg-white flex flex-col justify-between">
                <div className="h-9 w-9 rounded-full bg-amber-50 flex items-center justify-center">
                  <UserX className="h-5 w-5 text-amber-600" />
                </div>
                <div className="mt-4">
                  <div className="text-xs text-slate-500">Inactive / Pending</div>
                  <div className="text-2xl font-bold text-slate-800">{dashboardStats.inactive}</div>
                </div>
              </Card>

              <Card className="border border-slate-100 shadow-sm rounded-2xl p-4 bg-white flex flex-col justify-between">
                <div className="h-9 w-9 rounded-full bg-purple-50 flex items-center justify-center">
                  <GraduationCap className="h-5 w-5 text-purple-600" />
                </div>
                <div className="mt-4">
                  <div className="text-xs text-slate-500">Classes Configured</div>
                  <div className="text-2xl font-bold text-slate-800">{liveClasses.length || GRADES.length}</div>
                </div>
              </Card>

              <Card className="border border-slate-100 shadow-sm rounded-2xl p-4 bg-white flex flex-col justify-between">
                <div className="h-9 w-9 rounded-full bg-sky-50 flex items-center justify-center">
                  <ShieldCheck className="h-5 w-5 text-sky-600" />
                </div>
                <div className="mt-4">
                  <div className="text-xs text-slate-500">Verified Guardians</div>
                  <div className="text-2xl font-bold text-slate-800">{dashboardStats.verifiedGuardians}</div>
                </div>
              </Card>

              <Card className="border border-slate-100 shadow-sm rounded-2xl p-4 bg-white flex flex-col justify-between">
                <div className="h-9 w-9 rounded-full bg-indigo-50 flex items-center justify-center">
                  <Users className="h-5 w-5 text-indigo-600" />
                </div>
                <div className="mt-4">
                  <div className="text-xs text-slate-500">Total Enrolled</div>
                  <div className="text-2xl font-bold text-slate-800">{dashboardStats.total}</div>
                </div>
              </Card>

              <Card className="border border-emerald-100 shadow-sm rounded-2xl p-4 bg-gradient-to-br from-emerald-500 to-teal-700 text-white flex flex-col justify-between">
                <div className="h-9 w-9 rounded-full bg-white/20 flex items-center justify-center">
                  <Sparkles className="h-5 w-5 text-white" />
                </div>
                <div className="mt-4">
                  <div className="text-xs text-emerald-100">Student Retention Rate</div>
                  <div className="text-2xl font-bold text-white">{dashboardStats.retentionRate}%</div>
                </div>
              </Card>
            </div>
          </div>
        </div>
      )}

      {/* ════════════════════════════════════════════════════════ */}
      {/* TAB 2: STUDENTS (Filter Bar & Table matching screenshot) */}
      {/* ════════════════════════════════════════════════════════ */}
      {activeTab === 'students' && (
        <div className="space-y-4">
          <StudentFilters
            searchTerm={searchTerm}
            onSearchChange={setSearchTerm}
            selectedGrade={selectedGrade}
            onGradeChange={setSelectedGrade}
            selectedSection={selectedSection}
            onSectionChange={setSelectedSection}
            selectedBatch={selectedBatch}
            onBatchChange={setSelectedBatch}
            selectedStatus={selectedStatus}
            onStatusChange={setSelectedStatus}
            feeDueOnly={feeDueOnly}
            onFeeDueChange={setFeeDueOnly}
            emailTerm={emailTerm}
            onEmailChange={setEmailTerm}
            onClearFilters={handleClearFilters}
            showPromotedOnly={showPromotedOnly}
            onTogglePromoted={setShowPromotedOnly}
            showBlockedOnly={showBlockedOnly}
            onToggleBlocked={setShowBlockedOnly}
            classOptions={liveClasses.map((c) => ({ id: c.id, name: c.name }))}
            sectionOptions={allSectionNames}
            sessionOptions={liveSessions.map((s) => ({ id: s.id, name: s.name }))}
          />

          <DataStateWrapper
            isLoading={Boolean(isLoading && students.length === 0)}
            skeleton={<TableSkeleton rows={6} columns={7} />}
          >
            <StudentTable
              students={filteredStudents}
              onViewStudent={handleViewStudent}
              onEditStudent={handleEditClick}
              onDeleteStudent={handleDeleteClick}
              onBatchIdCards={handleBatchIdCards}
              onBulkStatusChange={canUpdateStudent ? handleBulkStatusChange : undefined}
              onExportSelected={canExportStudents ? handleExportSelected : undefined}
              onOpenAutoRoll={canUpdateStudent ? () => setIsAutoRollOpen(true) : undefined}
            />
          </DataStateWrapper>
        </div>
      )}

      {/* ════════════════════════════════════════════════════════ */}
      {/* TAB 3: VIEW REPORT (Overview Stats & Academic Records) */}
      {/* ════════════════════════════════════════════════════════ */}
      {activeTab === 'view-report' && (
        <div className="space-y-6">
          <StudentStats students={students} gradesCount={liveClasses.length || GRADES.length} />

          <StudentAcademicRecords students={students} />
        </div>
      )}

      {/* ════════════════════════════════════════════════════════ */}
      {/* TAB 4: PROMOTIONS (Session & Class Promotion Workflow) */}
      {/* ════════════════════════════════════════════════════════ */}
      {activeTab === 'promotions' && (
        <div className="bg-white p-6 rounded-2xl border border-indigo-100/70 shadow-md space-y-6">
          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Academic Year Promotion &amp; Graduation</h3>
              <p className="text-xs text-slate-500 mt-0.5">Promote active students to the next class/session, retain, or graduate them as Alumni</p>
            </div>
            <div className="px-3 py-1.5 rounded-xl bg-indigo-50 border border-indigo-100 text-xs font-semibold text-indigo-700">
              {promotionMatchingStudents.length} eligible active student(s) matched
            </div>
          </div>

          {/* Session Block */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Session</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-700">Current Session</Label>
                <Input
                  value={currentSessionObj?.name || 'Current Session'}
                  className="h-10 text-xs rounded-xl bg-slate-50 border-slate-200"
                  readOnly
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-700">Select Target Session</Label>
                <Select value={nextSession} onValueChange={setNextSession}>
                  <SelectTrigger className="h-10 text-xs rounded-xl border-slate-200">
                    <SelectValue placeholder="Select Next Session" />
                  </SelectTrigger>
                  <SelectContent>
                    {liveSessions.length > 0 ? (
                      liveSessions.map((ses) => (
                        <SelectItem key={ses.id} value={ses.id}>
                          {ses.name} {ses.isCurrent ? '(Active)' : ''}
                        </SelectItem>
                      ))
                    ) : (
                      <>
                        <SelectItem value="2026-27">2026-27</SelectItem>
                        <SelectItem value="2027-28">2027-28</SelectItem>
                      </>
                    )}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          {/* Promote Class Block */}
          <div className="space-y-3 pt-2">
            <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Class &amp; Action</h4>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-700">Source Class</Label>
                <Select value={currentClass} onValueChange={(v) => { setCurrentClass(v); setCurrentSectionFilter('all'); }}>
                  <SelectTrigger className="h-10 text-xs rounded-xl border-slate-200">
                    <SelectValue placeholder="Select Current Class" />
                  </SelectTrigger>
                  <SelectContent>
                    {(liveClasses.length > 0 ? liveClasses.map((c) => ({ id: c.id, label: c.name })) : GRADES.map((g) => ({ id: g, label: g }))).map((c) => (
                      <SelectItem key={c.id} value={c.id}>{c.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-700">Source Section</Label>
                <Select value={currentSectionFilter} onValueChange={setCurrentSectionFilter}>
                  <SelectTrigger className="h-10 text-xs rounded-xl border-slate-200">
                    <SelectValue placeholder="All Sections" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Sections</SelectItem>
                    {(promotionSourceClass?.sections || []).map((sec: any) => (
                      <SelectItem key={sec.id} value={sec.id}>Section {sec.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-700">Action</Label>
                <Select value={promotionAction} onValueChange={(v) => setPromotionAction(v as any)}>
                  <SelectTrigger className="h-10 text-xs rounded-xl border-slate-200">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="PROMOTE">Promote to Next Class</SelectItem>
                    <SelectItem value="RETAIN">Retain in Current Class</SelectItem>
                    <SelectItem value="GRADUATE">Graduate (Mark Alumni)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-700">Target Class</Label>
                <Select
                  value={promotionAction === 'GRADUATE' ? 'GRADUATED' : nextClass}
                  onValueChange={setNextClass}
                  disabled={promotionAction === 'RETAIN' || promotionAction === 'GRADUATE'}
                >
                  <SelectTrigger className="h-10 text-xs rounded-xl border-slate-200">
                    <SelectValue placeholder="Select Next Class" />
                  </SelectTrigger>
                  <SelectContent>
                    {(liveClasses.length > 0 ? liveClasses.map((c) => ({ id: c.id, label: c.name })) : GRADES.map((g) => ({ id: g, label: g }))).map((c) => (
                      <SelectItem key={c.id} value={c.id}>{c.label}</SelectItem>
                    ))}
                    <SelectItem value="GRADUATED">Graduated / Passed Out (Alumni)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          {/* Options */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-700 block">Allot Same Section Name?</Label>
              <div className="flex items-center gap-4">
                <label className="flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
                  <input type="checkbox" checked={allotSameSection} onChange={(e) => setAllotSameSection(e.target.checked)} className="rounded text-indigo-600 focus:ring-indigo-500" />
                  Yes
                </label>
                <label className="flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
                  <input type="checkbox" checked={!allotSameSection} onChange={(e) => setAllotSameSection(!e.target.checked)} className="rounded text-indigo-600 focus:ring-indigo-500" />
                  No (First section)
                </label>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-700 block">Roll Number Behavior</Label>
              <div className="flex items-center gap-4">
                <label className="flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
                  <input type="checkbox" checked={allotSameRoll} onChange={(e) => setAllotSameRoll(e.target.checked)} className="rounded text-indigo-600 focus:ring-indigo-500" />
                  Keep Same
                </label>
                <label className="flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
                  <input type="checkbox" checked={!allotSameRoll} onChange={(e) => setAllotSameRoll(!e.target.checked)} className="rounded text-indigo-600 focus:ring-indigo-500" />
                  Re-Number Sequential
                </label>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-700 block">Fee Dues Handling</Label>
              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer pt-0.5">
                <input type="checkbox" checked={carryForwardDues} onChange={(e) => setCarryForwardDues(e.target.checked)} className="rounded text-indigo-600 focus:ring-indigo-500" />
                Carry forward unpaid balances
              </label>
            </div>
          </div>

          {/* Action Button */}
          <div className="pt-4">
            <Button
              disabled={promoteMutation.isPending || !canPromoteStudent}
              onClick={handlePromoteStudents}
              className="gradient-indigo text-white font-semibold rounded-xl h-10 px-6 text-xs transition-all shadow-colored-indigo hover:scale-[1.02]"
            >
              {promoteMutation.isPending ? 'Processing...' : `Execute ${promotionAction === 'GRADUATE' ? 'Graduation' : promotionAction === 'RETAIN' ? 'Retention' : 'Promotion'} (${promotionMatchingStudents.length})`}
            </Button>
          </div>
        </div>
      )}

      {/* Auto-Assign Roll Numbers Dialog */}
      <Dialog open={isAutoRollOpen} onOpenChange={setIsAutoRollOpen}>
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-slate-900 text-base font-bold">Auto-Assign Sequential Roll Numbers</DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Automatically number active students in a class &amp; section alphabetically or by admission number.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Class</Label>
              <Select value={rollClassId} onValueChange={(v) => { setRollClassId(v); setRollSectionId('all'); }}>
                <SelectTrigger className="h-9 text-xs rounded-xl">
                  <SelectValue placeholder="Select Class" />
                </SelectTrigger>
                <SelectContent>
                  {liveClasses.map((c) => (
                    <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Section</Label>
              <Select value={rollSectionId} onValueChange={setRollSectionId}>
                <SelectTrigger className="h-9 text-xs rounded-xl">
                  <SelectValue placeholder="All Sections" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Sections in Class</SelectItem>
                  {(liveClasses.find((c) => c.id === rollClassId)?.sections || []).map((s: any) => (
                    <SelectItem key={s.id} value={s.id}>Section {s.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs font-semibold">Order By</Label>
                <Select value={rollSortBy} onValueChange={(v) => setRollSortBy(v as any)}>
                  <SelectTrigger className="h-9 text-xs rounded-xl">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="NAME">Alphabetical (Name)</SelectItem>
                    <SelectItem value="ADMISSION_NO">Student ID</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-semibold">Optional Prefix</Label>
                <Input value={rollPrefix} onChange={(e) => setRollPrefix(e.target.value)} placeholder="e.g. 10A-" className="h-9 text-xs rounded-xl" />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsAutoRollOpen(false)} className="rounded-xl h-9 text-xs">Cancel</Button>
            <Button disabled={autoRollMutation.isPending} onClick={handleRunAutoRoll} className="rounded-xl h-9 text-xs gradient-indigo text-white">
              {autoRollMutation.isPending ? 'Assigning...' : 'Assign Roll Numbers'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-rose-600">
              <AlertTriangle className="h-5 w-5" />
              Confirm Deletion
            </DialogTitle>
            <DialogDescription className="text-slate-600 pt-2 text-xs">
              Are you sure you want to delete <span className="font-semibold text-slate-900">{deleteCandidate?.name}</span>?
            </DialogDescription>
          </DialogHeader>

          <div className="flex items-center space-x-2 py-4">
            <Checkbox
              id="permanent-delete"
              checked={isDeletePermanently}
              onCheckedChange={(checked) => setIsDeletePermanently(checked as boolean)}
            />
            <label htmlFor="permanent-delete" className="text-xs text-slate-600 cursor-pointer">
              Delete permanently from database
            </label>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setIsDeleteDialogOpen(false)} className="rounded-xl h-9 text-xs">
              Cancel
            </Button>
            <Button variant="destructive" disabled={!canDeleteStudent} onClick={handleDeleteConfirm} className="rounded-xl h-9 text-xs">
              Delete Student
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default StudentManagement;
