import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  AlertTriangle,
  Briefcase,
  CalendarCheck2,
  CalendarClock,
  CalendarDays,
  CreditCard,
  Download,
  FileText,
  Settings2,
  Trash2,
  Upload,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { usePermission } from '@/shared/hooks/usePermission';
import { ROUTES } from '@/shared/constants/routes';
import { useTeacherList } from '@/features/teacher-management/hooks/useTeacherList';
import { DEPARTMENTS } from '@/features/teacher-management/constants';
import { TeacherFilters } from '@/features/teacher-management/components/TeacherFilters';
import { TeacherTable } from '@/features/teacher-management/components/TeacherTable';
import { TeacherDetailView } from '@/features/teacher-management/components/TeacherDetailView';
import { TeacherForm } from '@/features/teacher-management/components/TeacherForm';
import { TeacherAttendanceTable } from '@/features/teacher-management/components/TeacherAttendanceTable';
import { StaffLeaveManagement } from '@/features/teacher-management/components/StaffLeaveManagement';
import { SalaryStructureTable } from '@/features/teacher-management/components/SalaryStructureTable';
import { PayslipManagement } from '@/features/teacher-management/components/PayslipManagement';
import { EmployeeSettingsPanel } from '@/features/teacher-management/components/EmployeeSettingsPanel';
import { DepartmentManagementPanel } from './components/DepartmentManagementPanel';
import { useDepartmentsQuery } from '@/api/queries/useAcademicQuery';
import teacherService from '@/api/services/teacherService';
import { DataStateWrapper, TableSkeleton } from '@/components/Loaders';
import { exportReport } from '@/core/export/exportService';
import { toast } from '@/components/ui/Toast';

export type HrTabKey = 'staff-hr' | 'attendance' | 'leaves' | 'salary' | 'payroll' | 'rules';

function normalizeHrTabParam(raw?: string | null): HrTabKey | null {
  if (!raw) return null;
  const v = raw.trim().toLowerCase();
  if (v === 'staff-hr' || v === 'staff' || v === 'employee-list') return 'staff-hr';
  if (v === 'attendance' || v === 'employee-attendance' || v === 'monthly-register') return 'attendance';
  if (v === 'leaves' || v === 'leave-templates') return 'leaves';
  if (v === 'salary' || v === 'salary-structure' || v === 'salary-templates') return 'salary';
  if (v === 'payroll' || v === 'payslip' || v === 'payslips') return 'payroll';
  if (v === 'rules' || v === 'settings' || v === 'emp-settings' || v === 'departments') return 'rules';
  return null;
}

export function HrPayrollFeature() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { can, canAny } = usePermission();

  const canViewStaff = can('staff.view');
  const canCreateStaff = can('staff.create');
  const canBulkImportStaff = canAny(['staff.import', 'students.import']);
  const canViewDepartments = canAny(['academic.view', 'staff.view', 'hr.settings.manage']);
  const canFetchLeavesSummary = canAny(['leave.apply', 'leave.approve']);
  const canFetchPayrollSummary = canAny(['payroll.view', 'hr.settings.manage']);

  const tabs = useMemo(
    () =>
      [
        {
          id: 'staff-hr' as const,
          label: 'Staff HR & Onboarding',
          icon: Users,
          allowed: canAny(['staff.view', 'staff.create', 'staff.update', 'staff.delete', 'users.manage']),
        },
        {
          id: 'attendance' as const,
          label: 'Staff Attendance & Register',
          icon: CalendarCheck2,
          allowed: canAny(['attendance.staff.view', 'attendance.staff.mark']),
        },
        {
          id: 'leaves' as const,
          label: 'Leaves, Approvals & Policies',
          icon: CalendarDays,
          allowed: canAny(['leave.apply', 'leave.approve', 'hr.settings.manage']),
        },
        {
          id: 'salary' as const,
          label: 'Salary Structures & Grades',
          icon: CreditCard,
          allowed: canAny(['payroll.view', 'hr.settings.manage']) || (can('staff.view') && can('staff.update')),
        },
        {
          id: 'payroll' as const,
          label: 'Monthly Payroll & Payslips',
          icon: FileText,
          allowed: canAny(['payroll.view', 'payroll.generate', 'payroll.pay']),
        },
        {
          id: 'rules' as const,
          label: 'HR & Payroll Rules',
          icon: Settings2,
          allowed: canAny(['hr.settings.manage', 'payroll.view', 'academic.manage']),
        },
      ].filter((t) => t.allowed),
    [can, canAny],
  );

  const requestedTab = normalizeHrTabParam(searchParams.get('tab'));
  const activeTab: HrTabKey =
    tabs.find((t) => t.id === requestedTab)?.id || tabs[0]?.id || 'staff-hr';

  const handleSelectTab = (tabId: HrTabKey) => {
    const next = new URLSearchParams(searchParams);
    next.set('tab', tabId);
    setSearchParams(next, { replace: true });
  };

  const {
    teachers,
    filteredTeachers,
    isLoading,
    searchTerm,
    setSearchTerm,
    selectedDepartment,
    setSelectedDepartment,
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

  const { departments: cachedDepartments } = useDepartmentsQuery({ enabled: canViewDepartments });

  const filterDepartments = useMemo(() => {
    const backendNames = cachedDepartments.map((d: any) => d.name).filter(Boolean);
    return Array.from(
      new Set([
        ...backendNames,
        ...teachers.map((t) => t.department).filter(Boolean),
        ...(backendNames.length === 0 ? DEPARTMENTS : []),
      ]),
    );
  }, [cachedDepartments, teachers]);

  // Lightweight KPI stats fetched strictly with permission guards
  const [pendingLeaveCount, setPendingLeaveCount] = useState<number | null>(null);
  const [nextRunLabel, setNextRunLabel] = useState<string | null>(null);

  const refreshPendingLeaveCount = useCallback(async () => {
    if (!canFetchLeavesSummary) return;
    try {
      const list = await teacherService.getLeaves({ status: 'PENDING', pageSize: 100 });
      setPendingLeaveCount(Array.isArray(list) ? list.length : 0);
    } catch {
      setPendingLeaveCount(null);
    }
  }, [canFetchLeavesSummary]);

  useEffect(() => {
    let cancelled = false;
    if (canFetchLeavesSummary) {
      teacherService
        .getLeaves({ status: 'PENDING', pageSize: 100 })
        .then((list) => {
          if (!cancelled) setPendingLeaveCount(Array.isArray(list) ? list.length : 0);
        })
        .catch(() => {
          if (!cancelled) setPendingLeaveCount(null);
        });
    }
    if (canFetchPayrollSummary) {
      teacherService
        .getPayrollSchedule()
        .then((sched) => {
          if (!cancelled && sched) {
            setNextRunLabel(
              sched.payrollConfig?.autoGenerateEnabled
                ? `${sched.nextRunDate} (${sched.nextTargetMonth})`
                : 'Manual Cycle',
            );
          }
        })
        .catch(() => {
          if (!cancelled) setNextRunLabel(null);
        });
    }
    return () => {
      cancelled = true;
    };
  }, [canFetchLeavesSummary, canFetchPayrollSummary]);

  const activeStaffCount = useMemo(
    () => teachers.filter((t) => String(t.status || '').toLowerCase() === 'active').length,
    [teachers],
  );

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
      {/* Header */}
      <div className="flex flex-col sm:flex-row gap-4 justify-between items-start sm:items-center">
        <div>
          <h2 className="text-2xl font-bold bg-gradient-to-r from-indigo-600 via-teal-600 to-emerald-600 bg-clip-text text-transparent flex items-center gap-2.5">
            <Briefcase className="h-6 w-6 text-indigo-600 shrink-0" />
            HR &amp; Payroll Operations
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Unified people operations, staff attendance register, leave governance, pay structures, and monthly payroll cycles
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canBulkImportStaff && (
            <Button
              variant="outline"
              onClick={() => navigate(`${ROUTES.BULK_UPLOAD}?entity=staff`)}
              className="gap-1.5 h-9 px-3.5 rounded-xl text-xs font-semibold border-indigo-200 text-indigo-700 hover:bg-indigo-50"
            >
              <Upload className="h-3.5 w-3.5" />
              Bulk Import Staff
            </Button>
          )}
          {canViewStaff && (
            <Button
              variant="outline"
              onClick={async () => {
                await exportReport({
                  format: 'xlsx',
                  title: 'HR Staff Master Register',
                  reportKey: 'hr_staff_register',
                  columns: [
                    { header: 'Employee Code', key: 'code', width: 16 },
                    { header: 'Full Name', key: 'name', width: 22 },
                    { header: 'Department', key: 'department', width: 16 },
                    { header: 'Designation', key: 'designation', width: 16 },
                    { header: 'Phone', key: 'phone', width: 15 },
                    { header: 'Email', key: 'email', width: 24 },
                    { header: 'Status', key: 'status', width: 12 },
                  ],
                  rows: teachers.map((t) => ({
                    code: (t as any).employeeCode || t.id,
                    name: t.name,
                    department: t.department,
                    designation: (t as any).designation || 'Faculty',
                    phone: t.phone || '',
                    email: t.email || '',
                    status: t.status || 'Active',
                  })),
                });
                toast.success('HR staff roster exported.');
              }}
              className="gap-1.5 h-9 px-3.5 rounded-xl text-xs font-semibold border-slate-200 hover:bg-slate-50 text-slate-700"
            >
              <Download className="h-3.5 w-3.5 text-emerald-500" />
              Export Roster
            </Button>
          )}
          {canCreateStaff && (
            <Button
              onClick={handleAddClick}
              className="gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm h-9 px-4 rounded-xl text-xs font-semibold"
            >
              <UserPlus className="h-3.5 w-3.5" />
              Onboard Staff
            </Button>
          )}
        </div>
      </div>

      {/* Permission-Aware KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border border-slate-200/80 shadow-sm rounded-2xl bg-white">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Total Staff Roster</p>
              <p className="text-2xl font-bold text-slate-900 mt-1">
                {canViewStaff ? teachers.length : '—'}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {canViewStaff ? `${activeStaffCount} active personnel` : 'Requires staff.view'}
              </p>
            </div>
            <div className="h-10 w-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Users className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border border-slate-200/80 shadow-sm rounded-2xl bg-white">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Pending Leave Queue</p>
              <p className="text-2xl font-bold text-amber-700 mt-1">
                {canFetchLeavesSummary ? (pendingLeaveCount ?? 0) : '—'}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {canFetchLeavesSummary ? 'Awaiting HR / Principal action' : 'Requires leave permission'}
              </p>
            </div>
            <div className="h-10 w-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <CalendarDays className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border border-slate-200/80 shadow-sm rounded-2xl bg-white">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Departments</p>
              <p className="text-2xl font-bold text-teal-700 mt-1">
                {canViewDepartments ? filterDepartments.length : '—'}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Active academic &amp; admin units
              </p>
            </div>
            <div className="h-10 w-10 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center">
              <UserCheck className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border border-slate-200/80 shadow-sm rounded-2xl bg-white">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Auto-Payroll Schedule</p>
              <p className="text-sm font-bold text-indigo-700 mt-1.5 truncate max-w-[170px]" title={nextRunLabel || ''}>
                {canFetchPayrollSummary ? (nextRunLabel || 'Configured') : '—'}
              </p>
              <p className="text-[11px] text-slate-500 mt-1">
                {canFetchPayrollSummary ? 'Scheduled disbursement cycle' : 'Requires payroll.view'}
              </p>
            </div>
            <div className="h-10 w-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <CalendarClock className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 6 Permission-Gated HR & Payroll Tabs */}
      {tabs.length === 0 ? (
        <Card className="border border-amber-200 bg-amber-50/40 rounded-2xl p-8 text-center">
          <p className="text-sm font-semibold text-amber-900">No HR or Payroll modules enabled for your role.</p>
          <p className="text-xs text-amber-700 mt-1">
            Contact a Super Admin to assign relevant staff, attendance, leave, or payroll permissions.
          </p>
        </Card>
      ) : (
        <>
          <div className="flex border-b border-slate-200 gap-6 overflow-x-auto scrollbar-hide">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleSelectTab(tab.id)}
                  className={`pb-3 text-xs font-bold transition-all relative flex items-center gap-2 whitespace-nowrap ${
                    isActive
                      ? 'text-indigo-600 border-b-2 border-indigo-600'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          <ErrorBoundary title="Error loading HR & Payroll section">
            {activeTab === 'staff-hr' && (
              <div className="space-y-4">
                {canViewStaff ? (
                  <>
                    <TeacherFilters
                      searchTerm={searchTerm}
                      onSearchChange={setSearchTerm}
                      selectedDepartment={selectedDepartment}
                      onDepartmentChange={setSelectedDepartment}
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
                ) : (
                  <Card className="border border-slate-200 p-6 text-center rounded-2xl bg-white">
                    <p className="text-sm font-semibold text-slate-800">Staff Onboarding Ready</p>
                    <p className="text-xs text-slate-500 mt-1">
                      You have staff onboarding access without directory list permission. Use &ldquo;Onboard Staff&rdquo; or &ldquo;Bulk Import Staff&rdquo; above.
                    </p>
                  </Card>
                )}
              </div>
            )}

            {activeTab === 'attendance' && <TeacherAttendanceTable teachers={teachers} />}

            {activeTab === 'leaves' && (
              <StaffLeaveManagement teachers={teachers} onLeavesChanged={refreshPendingLeaveCount} />
            )}

            {activeTab === 'salary' && <SalaryStructureTable teachers={teachers} />}

            {activeTab === 'payroll' && <PayslipManagement teachers={teachers} />}

            {activeTab === 'rules' && (
              <div className="space-y-6">
                <EmployeeSettingsPanel />
                <DepartmentManagementPanel teachers={teachers} />
              </div>
            )}
          </ErrorBoundary>
        </>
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
                <DialogTitle className="text-xl font-semibold text-slate-900">Delete Staff Member</DialogTitle>
              </div>
            </div>
            <DialogDescription className="text-slate-600">
              Are you sure you want to remove this staff member? This action soft-deletes their staff record.
            </DialogDescription>
          </DialogHeader>
          {deleteCandidate && (
            <div className="py-3">
              <Card className="border-2 border-rose-100 bg-rose-50/50">
                <CardContent className="p-4 flex items-center gap-3">
                  <Avatar className="h-11 w-11 ring-2 ring-rose-200">
                    <AvatarImage src={deleteCandidate.avatar} />
                    <AvatarFallback className="bg-rose-200 text-rose-700 font-medium">
                      {(deleteCandidate.name || 'S')
                        .split(' ')
                        .filter(Boolean)
                        .map((n) => n[0])
                        .join('')
                        .toUpperCase()
                        .slice(0, 2)}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <div className="font-medium text-slate-900">{deleteCandidate.name}</div>
                    <div className="text-xs text-slate-600">
                      {(deleteCandidate as any).employeeCode || deleteCandidate.id} • {deleteCandidate.department}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setIsDeleteDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleDeleteConfirm} className="bg-rose-600 hover:bg-rose-700 text-white">
              <Trash2 className="h-4 w-4 mr-2" />
              Confirm Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default HrPayrollFeature;
