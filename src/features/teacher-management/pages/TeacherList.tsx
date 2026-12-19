import React, { useEffect, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { 
  Download, 
  UserPlus, 
  AlertTriangle, 
  Trash2, 
  Users, 
  TrendingUp, 
  Calendar as CalendarIcon, 
  ArrowRight, 
  UserCheck, 
  GraduationCap,
  Sparkles,
  BookOpen,
  Briefcase,
  Clock,
  ExternalLink,
} from "lucide-react";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { TeacherDetailView } from "../components/TeacherDetailView";
import { TeacherForm } from '../components/TeacherForm';
import { TeacherFilters } from '../components/TeacherFilters';
import { TeacherTable } from '../components/TeacherTable';
import { DEPARTMENTS } from '../constants';
import { useTeacherList } from '../hooks/useTeacherList';
import { useSessionStore } from '@/store';
import { exportReport } from '@/core/export/exportService';
import { useDepartmentsQuery } from '@/api/queries/useAcademicQuery';
import { DataStateWrapper, TableSkeleton } from '@/components/Loaders';
import { toast } from '@/components/ui/Toast';
import { usePermission } from '@/shared/hooks/usePermission';
import { ROUTE_PERMISSIONS } from '@/shared/utils/permissions';
import { ROUTES } from '@/shared/constants/routes';

const LEGACY_HR_TAB_MAP: Record<string, string> = {
  'employee-attendance': 'attendance',
  'leaves': 'leaves',
  'salary-structure': 'salary',
  'payslip': 'payroll',
  'emp-settings': 'rules',
};

export function TeacherList() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { can, canAny } = usePermission();
  const canViewStaff = can('staff.view');
  const canCreateStaff = can('staff.create');
  const canUpdateStaff = can('staff.update');
  const canViewHrPayroll = canAny(ROUTE_PERMISSIONS.HR_PAYROLL);
  const canViewSchedule = canAny(['timetable.view', 'timetable.manage']);
  const canViewDepartments = canAny(['academic.view', 'staff.view', 'hr.settings.manage']);

  useEffect(() => {
    const legacyTab = searchParams.get('tab');
    if (legacyTab && LEGACY_HR_TAB_MAP[legacyTab] && canViewHrPayroll) {
      navigate(`${ROUTES.HR_PAYROLL}?tab=${LEGACY_HR_TAB_MAP[legacyTab]}`, { replace: true });
    }
  }, [searchParams, canViewHrPayroll, navigate]);
  const {
    teachers,
    filteredTeachers,
    isLoading,
    searchTerm,
    setSearchTerm,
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
  } = useTeacherList();

  const totalTeachers = filteredTeachers.length;
  const activeTeachersCount = filteredTeachers.filter(t => String(t.status || '').toLowerCase() === 'active').length;
  const onLeaveTeachersCount = filteredTeachers.filter(t => String(t.status || '').toLowerCase().includes('leave')).length;
  const inactiveTeachersCount = Math.max(0, totalTeachers - activeTeachersCount - onLeaveTeachersCount);
  const { selectedSession } = useSessionStore();
  const { departments: cachedDepartments } = useDepartmentsQuery({ enabled: canViewDepartments });
  const filterDepartments = useMemo(() => {
    const backendDeptNames = cachedDepartments.map((d: any) => d.name).filter(Boolean);
    return Array.from(
      new Set([
        ...backendDeptNames,
        ...teachers.map((t) => t.department).filter(Boolean),
        ...(backendDeptNames.length === 0 ? DEPARTMENTS : []),
      ]),
    );
  }, [cachedDepartments, teachers]);
  const departmentsCount = filterDepartments.length || DEPARTMENTS.length;
  const nowYear = new Date().getFullYear();
  const currentSessionLabel = selectedSession?.name || (selectedSession as any)?.label || `${nowYear}-${nowYear + 1}`;
  const newThisMonthCount = filteredTeachers.filter(
    t => typeof (t as any).joiningDate === 'string' && (t as any).joiningDate.startsWith(new Date().toISOString().slice(0, 7)),
  ).length;

  const activePct = totalTeachers > 0 ? ((activeTeachersCount / totalTeachers) * 100).toFixed(1) : '0.0';
  const onLeavePct = totalTeachers > 0 ? ((onLeaveTeachersCount / totalTeachers) * 100).toFixed(1) : '0.0';

  const pieData = [
    { name: 'Active', value: activeTeachersCount, color: '#10b981' },
    { name: 'On Leave', value: onLeaveTeachersCount, color: '#f59e0b' },
    { name: 'Inactive', value: inactiveTeachersCount, color: '#f43f5e' },
  ];

  const effectiveTab = !canViewStaff ? 'no-access' : activeTab;

  if (isDetailViewOpen && selectedTeacher) {
    return (
      <div className="space-y-6">
        <TeacherDetailView teacher={selectedTeacher as any} onClose={handleCloseDetailView} />
      </div>
    );
  }

  if (isFormOpen) {
    return (
      <div className="space-y-6">
        <TeacherForm
          teacher={editCandidate || undefined}
          onClose={() => setIsFormOpen(false)}
          onSave={handleFormSave}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-12">
      {/* Header & Subtitle matching Student Management UI */}
      <div className="flex flex-col sm:flex-row gap-4 justify-between items-start sm:items-center">
        <div>
          <h2 className="text-2xl font-bold bg-gradient-to-r from-indigo-600 via-purple-600 to-cyan-600 bg-clip-text text-transparent">
            Staff Management
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Efficiently manage teachers, attendance, salary structures, schedules, and settings
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canViewHrPayroll && (
            <Button
              variant="outline"
              onClick={() => navigate(ROUTES.HR_PAYROLL)}
              className="gap-2 h-10 px-4 rounded-xl text-xs font-semibold border-indigo-200 bg-indigo-50/50 hover:bg-indigo-50 text-indigo-700 transition-all"
            >
              <Briefcase className="h-4 w-4" />
              HR &amp; Payroll Portal
              <ExternalLink className="h-3 w-3 opacity-70" />
            </Button>
          )}
          {canViewSchedule && (
            <Button
              variant="outline"
              onClick={() => navigate(ROUTES.SCHEDULE)}
              className="gap-2 h-10 px-4 rounded-xl text-xs font-semibold border-slate-200 hover:bg-slate-50 text-slate-700 transition-all"
            >
              <Clock className="h-4 w-4 text-teal-600" />
              Timetable
            </Button>
          )}
          {canViewStaff && (
            <Button
              variant="outline"
              onClick={async () => {
                await exportReport({
                  format: 'xlsx',
                  title: 'Staff & Faculty Directory',
                  reportKey: 'staff_directory',
                  columns: [
                    { header: 'Staff ID', key: 'id', width: 16 },
                    { header: 'Employee Code', key: 'code', width: 16 },
                    { header: 'Full Name', key: 'name', width: 22 },
                    { header: 'Department', key: 'department', width: 16 },
                    { header: 'Designation', key: 'designation', width: 16 },
                    { header: 'Phone', key: 'phone', width: 15 },
                    { header: 'Email', key: 'email', width: 24 },
                    { header: 'Status', key: 'status', width: 12 },
                  ],
                  rows: filteredTeachers.map((t) => ({
                    id: t.id,
                    code: (t as any).employeeCode || t.id,
                    name: t.name,
                    department: t.department,
                    designation: (t as any).designation || 'Faculty',
                    phone: t.phone || '',
                    email: t.email || '',
                    status: t.status || 'Active',
                  })),
                });
                toast.success('Staff directory exported.');
              }}
              className="gap-2 h-10 px-4 rounded-xl text-xs font-semibold border-slate-200 hover:bg-slate-50 text-slate-700 transition-all"
            >
              <Download className="h-4 w-4 text-emerald-500" />
              Export Data
            </Button>
          )}
          {canCreateStaff && (
            <Button
              onClick={handleAddClick}
              className="gap-2 gradient-indigo text-white shadow-colored-indigo hover:scale-[1.02] transition-all duration-200 h-10 px-4 rounded-xl text-xs font-semibold"
            >
              <UserPlus className="h-4 w-4" />
              Add Teacher
            </Button>
          )}
        </div>
      </div>

      {/* Focused Academic Staff Directory Navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between border-b border-slate-200 gap-4">
        <div className="flex gap-8 overflow-x-auto scrollbar-hide">
          {canViewStaff && (
            <>
              <button
                type="button"
                onClick={() => setActiveTab('dashboard')}
                className={`pb-3 text-xs font-bold transition-all relative flex items-center gap-2 whitespace-nowrap ${
                  activeTab === 'dashboard'
                    ? 'text-indigo-600 border-b-2 border-indigo-600'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Overview
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('employee-list')}
                className={`pb-3 text-xs font-bold transition-all relative flex items-center gap-2 whitespace-nowrap ${
                  activeTab === 'employee-list'
                    ? 'text-indigo-600 border-b-2 border-indigo-600'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Staff Directory
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('assignments')}
                className={`pb-3 text-xs font-bold transition-all relative flex items-center gap-2 whitespace-nowrap ${
                  activeTab === 'assignments'
                    ? 'text-indigo-600 border-b-2 border-indigo-600'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <BookOpen className="h-3.5 w-3.5" />
                Academic Assignments
              </button>
            </>
          )}
        </div>

        {canViewHrPayroll && (
          <div className="hidden md:flex items-center gap-3 pb-2 text-[11px] text-slate-500">
            <span>Looking for Attendance, Leaves, or Payroll?</span>
            <button
              type="button"
              onClick={() => navigate(`${ROUTES.HR_PAYROLL}?tab=attendance`)}
              className="font-semibold text-indigo-600 hover:underline"
            >
              Staff Attendance
            </button>
            <span>•</span>
            <button
              type="button"
              onClick={() => navigate(`${ROUTES.HR_PAYROLL}?tab=leaves`)}
              className="font-semibold text-indigo-600 hover:underline"
            >
              Leaves
            </button>
            <span>•</span>
            <button
              type="button"
              onClick={() => navigate(`${ROUTES.HR_PAYROLL}?tab=payroll`)}
              className="font-semibold text-indigo-600 hover:underline"
            >
              Payroll
            </button>
          </div>
        )}
      </div>

      {/* Tab Content */}
      {isLoading ? (
        <div className="flex justify-center items-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
        </div>
      ) : (
        <ErrorBoundary title="Error loading tab contents">
          {effectiveTab === 'no-access' && (
            <Card className="border border-slate-200 p-8 text-center rounded-2xl bg-white">
              <p className="text-sm font-semibold text-slate-800">Staff Directory Requires View Permission</p>
              <p className="text-xs text-slate-500 mt-1">
                Your role lacks <code className="font-mono">staff.view</code> permission.
                {canCreateStaff ? ' You can still onboard new staff using the Add Teacher button above.' : ''}
              </p>
            </Card>
          )}

          {effectiveTab === 'dashboard' && (
            <div className="space-y-6">
              {/* Hero Banner matching Student Management UI */}
              <div className="relative overflow-hidden rounded-2xl p-6 text-white shadow-lg bg-gradient-to-r from-indigo-600 via-purple-600 to-cyan-500 transition-all">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 text-white/90">
                      <TrendingUp className="h-5 w-5" />
                      <span className="font-semibold text-lg">
                        Staff Overview & Demographics Analytics
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-white/80 mt-2">
                      <CalendarIcon className="h-3.5 w-3.5" />
                      <span>Academic Session {currentSessionLabel}</span>
                    </div>
                  </div>
                  <Button
                    onClick={() => setActiveTab('employee-list')}
                    className="bg-white font-medium text-sm text-indigo-700 hover:bg-slate-100 shadow-md transition-all self-start sm:self-auto gap-2 rounded-xl px-5 py-2"
                  >
                    View Staff Directory <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              {/* Filter Bar Card matching Student Management UI */}
              <Card className="border border-slate-200/80 shadow-sm bg-white rounded-2xl">
                <CardContent className="p-4 grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-slate-600 flex items-center gap-1.5">
                      <CalendarIcon className="h-3.5 w-3.5 text-slate-400" /> Academic Session
                    </label>
                    <Select value={currentSessionLabel} disabled>
                      <SelectTrigger className="rounded-xl border-slate-200 h-10 text-sm">
                        <SelectValue placeholder="Active Session" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={currentSessionLabel}>Session {currentSessionLabel}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-medium text-slate-600">Department</label>
                    <Select value={selectedDepartment} onValueChange={setSelectedDepartment}>
                      <SelectTrigger className="rounded-xl border-slate-200 h-10 text-sm">
                        <SelectValue placeholder="Select Department" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Departments</SelectItem>
                        {filterDepartments.map(d => (
                          <SelectItem key={d} value={d}>{d}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-medium text-slate-600">Status</label>
                    <Select value={selectedStatus} onValueChange={setSelectedStatus}>
                      <SelectTrigger className="rounded-xl border-slate-200 h-10 text-sm">
                        <SelectValue placeholder="Select Status" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Statuses</SelectItem>
                        <SelectItem value="active">Active Staff</SelectItem>
                        <SelectItem value="leave">On Leave</SelectItem>
                        <SelectItem value="inactive">Inactive / Resigned</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </CardContent>
              </Card>

              {/* 4 Solid Gradient Status Cards matching Student Management UX exactly */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {/* Card 1: Total Faculty */}
                <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-indigo-700 to-purple-900 p-5 text-white shadow-md">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-indigo-200">Total Enrolled</span>
                    <div className="h-9 w-9 rounded-xl bg-white/10 flex items-center justify-center">
                      <Users className="h-5 w-5 text-white" />
                    </div>
                  </div>
                  <div className="mt-4 text-3xl font-bold">{totalTeachers}</div>
                  <div className="mt-3 h-1.5 w-full bg-white/20 rounded-full overflow-hidden">
                    <div className="h-full bg-indigo-400 rounded-full" style={{ width: `100%` }} />
                  </div>
                  <div className="mt-2 text-[11px] text-indigo-200 flex justify-between">
                    <span>100% Capacity</span>
                    <span>Active Roster</span>
                  </div>
                </div>

                {/* Card 2: Active Teachers */}
                <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-800 p-5 text-white shadow-md">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-emerald-100">Active Staff</span>
                    <div className="h-9 w-9 rounded-xl bg-white/10 flex items-center justify-center">
                      <UserCheck className="h-5 w-5 text-white" />
                    </div>
                  </div>
                  <div className="mt-4 text-3xl font-bold">{activeTeachersCount}</div>
                  <div className="mt-3 h-1.5 w-full bg-white/20 rounded-full overflow-hidden">
                    <div className="h-full bg-emerald-300 rounded-full" style={{ width: `${activePct}%` }} />
                  </div>
                  <div className="mt-2 text-[11px] text-emerald-100 flex justify-between">
                    <span>{activePct}% Active</span>
                    <span>Regular Status</span>
                  </div>
                </div>

                {/* Card 3: On Leave */}
                <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-sky-500 to-blue-700 p-5 text-white shadow-md">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-sky-100">On Leave</span>
                    <div className="h-9 w-9 rounded-xl bg-white/10 flex items-center justify-center">
                      <CalendarIcon className="h-5 w-5 text-white" />
                    </div>
                  </div>
                  <div className="mt-4 text-3xl font-bold">{onLeaveTeachersCount}</div>
                  <div className="mt-3 h-1.5 w-full bg-white/20 rounded-full overflow-hidden">
                    <div className="h-full bg-sky-200 rounded-full" style={{ width: `${onLeavePct}%` }} />
                  </div>
                  <div className="mt-2 text-[11px] text-sky-100 flex justify-between">
                    <span>This Session</span>
                    <span>Approved Absences</span>
                  </div>
                </div>

                {/* Card 4: Departments Covered */}
                <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-purple-600 to-fuchsia-700 p-5 text-white shadow-md">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-purple-100">Departments Covered</span>
                    <div className="h-9 w-9 rounded-xl bg-white/10 flex items-center justify-center">
                      <GraduationCap className="h-5 w-5 text-white" />
                    </div>
                  </div>
                  <div className="mt-4 text-3xl font-bold">{departmentsCount}</div>
                  <div className="mt-3 h-1.5 w-full bg-white/20 rounded-full overflow-hidden">
                    <div className="h-full bg-fuchsia-300 rounded-full" style={{ width: `100%` }} />
                  </div>
                  <div className="mt-2 text-[11px] text-purple-100 flex justify-between">
                    <span>100% Covered</span>
                    <span>All Subjects</span>
                  </div>
                </div>
              </div>

              {/* Staff Status & Lifecycle Breakdown Chart Section */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Donut Chart */}
                <Card className="lg:col-span-2 border border-slate-200/80 shadow-sm rounded-2xl bg-white">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base font-bold text-slate-800 flex items-center justify-between">
                      <span>Staff Status & Lifecycle Breakdown</span>
                      <span className="text-xs font-semibold text-indigo-600 bg-indigo-50 px-2.5 py-1 rounded-full border border-indigo-100">
                        Live Roster Analytics
                      </span>
                    </CardTitle>
                    <CardDescription className="text-xs text-slate-500">
                      Mutually exclusive breakdown of staff across Active, On Leave, and Inactive lifecycle statuses
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="pt-2">
                    <div className="grid grid-cols-1 sm:grid-cols-2 items-center gap-4">
                      <div className="h-56 relative flex items-center justify-center">
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={pieData}
                              cx="50%"
                              cy="50%"
                              innerRadius={55}
                              outerRadius={80}
                              paddingAngle={4}
                              dataKey="value"
                            >
                              {pieData.map((entry, index) => (
                                <Cell key={`cell-${index}`} fill={entry.color} />
                              ))}
                            </Pie>
                            <Tooltip 
                              contentStyle={{ 
                                backgroundColor: '#fff', 
                                borderRadius: '12px', 
                                border: '1px solid #e2e8f0',
                                boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)'
                              }}
                            />
                          </PieChart>
                        </ResponsiveContainer>
                        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                          <span className="text-2xl font-bold text-slate-800">{totalTeachers}</span>
                          <span className="text-[10px] font-medium text-slate-500">Total Staff</span>
                        </div>
                      </div>

                      {/* Legend List */}
                      <div className="space-y-3">
                        {pieData.map((item, i) => (
                          <div key={i} className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                            <div className="flex items-center gap-2.5">
                              <span className="h-3 w-3 rounded-full" style={{ backgroundColor: item.color }} />
                              <span className="text-xs font-medium text-slate-700">{item.name}</span>
                            </div>
                            <span className="text-xs font-bold text-slate-900">{item.value}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Right Analytics Card */}
                <Card className="border border-slate-200/80 shadow-sm rounded-2xl bg-white p-5 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center gap-2 text-indigo-600 mb-2">
                      <Sparkles className="h-5 w-5" />
                      <span className="text-sm font-bold">Faculty Insights</span>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Currently <strong className="text-indigo-600">{activePct}%</strong> of registered staff are active across <strong className="text-indigo-600">{departmentsCount}</strong> department(s).
                    </p>
                  </div>

                  <div className="space-y-3 mt-6 pt-4 border-t border-slate-100">
                    <div className="flex justify-between items-center text-xs">
                      <span className="text-slate-500 font-medium">Active Staff Count</span>
                      <span className="font-bold text-slate-800">{activeTeachersCount} / {totalTeachers}</span>
                    </div>
                    <div className="flex justify-between items-center text-xs">
                      <span className="text-slate-500 font-medium">On Leave</span>
                      <span className="font-bold text-amber-600">{onLeaveTeachersCount} Staff</span>
                    </div>
                    <div className="flex justify-between items-center text-xs">
                      <span className="text-slate-500 font-medium">Joined This Month</span>
                      <span className="font-bold text-emerald-600">{newThisMonthCount} New</span>
                    </div>
                  </div>
                </Card>
              </div>
            </div>
          )}

          {effectiveTab === 'employee-list' && (
            <>
              <TeacherFilters
                searchTerm={searchTerm}
                onSearchChange={setSearchTerm}
                selectedDepartment={selectedDepartment}
                onDepartmentChange={setSelectedDepartment}
                selectedStatus={selectedStatus}
                onStatusChange={setSelectedStatus}
                departments={filterDepartments}
              />

              <DataStateWrapper
                isLoading={Boolean(isLoading && teachers.length === 0)}
                skeleton={<TableSkeleton rows={6} columns={6} />}
              >
                <TeacherTable
                  teachers={filteredTeachers}
                  onViewTeacher={handleViewTeacher}
                  onEditTeacher={handleEditClick}
                  onDeleteTeacher={handleDeleteClick}
                />
              </DataStateWrapper>
            </>
          )}

          {effectiveTab === 'assignments' && (
            <Card className="border-0 shadow-xl glass-card rounded-2xl overflow-hidden">
              <CardHeader className="pb-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <CardTitle className="text-lg font-semibold text-slate-800">
                    Academic Class &amp; Subject Assignments
                  </CardTitle>
                  <CardDescription className="text-xs text-slate-500">
                    Inspect mapped classes, sections, and subjects per faculty member or jump into their detail schedule
                  </CardDescription>
                </div>
                {canViewSchedule && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => navigate(ROUTES.SCHEDULE)}
                    className="gap-1.5 text-xs border-indigo-200 text-indigo-700 hover:bg-indigo-50"
                  >
                    <Clock className="h-3.5 w-3.5" />
                    Open Master Timetable
                  </Button>
                )}
              </CardHeader>
              <CardContent className="p-0">
                <div className="p-4 border-b border-slate-100 bg-slate-50/40">
                  <TeacherFilters
                    searchTerm={searchTerm}
                    onSearchChange={setSearchTerm}
                    selectedDepartment={selectedDepartment}
                    onDepartmentChange={setSelectedDepartment}
                    selectedStatus={selectedStatus}
                    onStatusChange={setSelectedStatus}
                    departments={filterDepartments}
                  />
                </div>
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader className="bg-slate-50">
                      <TableRow>
                        <TableHead className="pl-6 text-xs">Faculty Member</TableHead>
                        <TableHead className="text-xs">Department</TableHead>
                        <TableHead className="text-xs">Assigned Subjects</TableHead>
                        <TableHead className="text-xs">Assigned Classes / Sections</TableHead>
                        <TableHead className="text-xs text-right pr-6">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredTeachers.map((teacher) => {
                        const assignments = Array.isArray((teacher as any).assignments)
                          ? (teacher as any).assignments
                          : [];
                        const subjectList = Array.isArray(teacher.subjects) ? teacher.subjects : [];
                        const classList = Array.isArray(teacher.classes) ? teacher.classes : [];
                        return (
                          <TableRow key={teacher.id}>
                            <TableCell className="pl-6">
                              <div className="font-semibold text-xs text-slate-900">{teacher.name}</div>
                              <div className="text-[11px] text-slate-500">
                                {(teacher as any).employeeCode || teacher.id}
                              </div>
                            </TableCell>
                            <TableCell className="text-xs text-slate-700">
                              {teacher.department || 'General'}
                            </TableCell>
                            <TableCell className="text-xs">
                              {subjectList.length > 0 ? (
                                <div className="flex flex-wrap gap-1">
                                  {subjectList.map((s, idx) => (
                                    <Badge key={idx} variant="outline" className="text-[10px] bg-indigo-50 text-indigo-700 border-indigo-200">
                                      {s}
                                    </Badge>
                                  ))}
                                </div>
                              ) : (
                                <span className="text-slate-400">No subjects mapped</span>
                              )}
                            </TableCell>
                            <TableCell className="text-xs">
                              {assignments.length > 0 ? (
                                <div className="flex flex-wrap gap-1">
                                  {assignments.map((a: any, idx: number) => (
                                    <Badge key={idx} variant="outline" className="text-[10px] bg-teal-50 text-teal-800 border-teal-200">
                                      {a.className || a.classId}
                                      {a.sectionName || a.sectionId ? ` - ${a.sectionName || a.sectionId}` : ''}
                                      {a.subjectName ? ` (${a.subjectName})` : ''}
                                    </Badge>
                                  ))}
                                </div>
                              ) : classList.length > 0 ? (
                                <div className="flex flex-wrap gap-1">
                                  {classList.map((c, idx) => (
                                    <Badge key={idx} variant="outline" className="text-[10px] bg-slate-50 text-slate-700">
                                      {c}
                                    </Badge>
                                  ))}
                                </div>
                              ) : (
                                <span className="text-slate-400">No classes mapped</span>
                              )}
                            </TableCell>
                            <TableCell className="text-right pr-6 space-x-1">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleViewTeacher(teacher)}
                                className="h-7 text-xs border-slate-200"
                              >
                                Profile &amp; Schedule
                              </Button>
                              {canUpdateStaff && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleEditClick(teacher)}
                                  className="h-7 text-xs border-indigo-200 text-indigo-700 hover:bg-indigo-50"
                                >
                                  Edit Mapping
                                </Button>
                              )}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          )}
        </ErrorBoundary>
      )}

      {/* Delete Confirmation Dialog */}
      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent className="max-w-md glass-card">
          <DialogHeader>
            <div className="flex items-center gap-3 mb-2">
              <div className="h-12 w-12 rounded-full bg-rose-100 flex items-center justify-center">
                <AlertTriangle className="h-6 w-6 text-rose-600" />
              </div>
              <div>
                <DialogTitle className="text-xl font-semibold text-slate-900">
                  Delete Teacher
                </DialogTitle>
              </div>
            </div>
            <DialogDescription className="text-slate-600">
              Are you sure you want to delete this teacher record? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          {deleteCandidate && (
            <div className="py-4">
              <Card className="border-2 border-rose-100 bg-rose-50/50">
                <CardContent className="p-4">
                  <div className="flex items-center gap-3">
                    <Avatar className="h-12 w-12 ring-2 ring-rose-200">
                      <AvatarImage src={deleteCandidate.avatar} />
                      <AvatarFallback className="bg-rose-200 text-rose-700 font-medium">
                        {(deleteCandidate.name || 'Staff')
                          .split(' ')
                          .filter(Boolean)
                          .map(n => n[0])
                          .join('')
                          .toUpperCase()
                          .slice(0, 2) || 'T'}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <div className="font-medium text-slate-900">{deleteCandidate.name}</div>
                      <div className="text-sm text-slate-600">{deleteCandidate.id} • {deleteCandidate.department}</div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}
          <DialogFooter className="gap-3">
            <Button variant="outline" onClick={() => setIsDeleteDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleDeleteConfirm}
              className="bg-rose-600 hover:bg-rose-700 text-white"
            >
              <Trash2 className="h-4 w-4 mr-2" />
              Delete Teacher
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default TeacherList;