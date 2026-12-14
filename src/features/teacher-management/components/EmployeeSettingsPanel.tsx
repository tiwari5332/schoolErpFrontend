import React, { useCallback, useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Clock,
  CalendarHeart,
  Save,
  Plus,
  Trash2,
  Pencil,
  Building2,
  Briefcase,
  UserCog,
  X,
  Check,
  CalendarClock,
  AlertCircle,
  Loader2,
  RefreshCw,
  ShieldAlert,
  PlayCircle,
} from "lucide-react";
import academicService from '@/api/services/academicService';
import teacherService, { PayrollConfigDTO, StaffSettingsDTO } from '@/api/services/teacherService';
import { usePermission } from '@/shared/hooks/usePermission';
import { toast } from '@/components/ui/Toast';

interface DepartmentItem {
  id: string;
  name: string;
}

interface LeaveTypeItem {
  id: string;
  name: string;
  daysPerYear: number;
  carryForward: boolean;
}

const DEFAULT_PAYROLL_CONFIG: PayrollConfigDTO = {
  autoGenerateEnabled: true,
  scheduleMode: 'MONTH_END',
  generationDay: 28,
  generationTime: '22:00',
  targetMonthMode: 'CURRENT_MONTH',
  deductHalfDay: true,
  lateMarksPerHalfDay: 3,
  includeUnconfiguredDefault: false,
};

function EditableListItem({
  label,
  canEdit,
  onDelete,
  onSave,
}: {
  label: string;
  canEdit: boolean;
  onDelete: () => void;
  onSave: (newValue: string) => void;
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState(label);

  const handleSave = () => {
    if (editValue.trim()) {
      onSave(editValue.trim());
      setIsEditing(false);
    }
  };

  const handleCancel = () => {
    setEditValue(label);
    setIsEditing(false);
  };

  if (isEditing && canEdit) {
    return (
      <div className="flex items-center gap-2 px-4 py-2.5 bg-indigo-50/50 border border-indigo-200 rounded-xl animate-fade-in">
        <Input
          value={editValue}
          onChange={(e) => setEditValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') handleSave();
            if (e.key === 'Escape') handleCancel();
          }}
          className="h-8 text-sm flex-1 border-indigo-200 focus:border-indigo-400"
          autoFocus
        />
        <Button size="icon" variant="ghost" onClick={handleSave} className="h-7 w-7 text-emerald-600 hover:bg-emerald-50">
          <Check className="h-3.5 w-3.5" />
        </Button>
        <Button size="icon" variant="ghost" onClick={handleCancel} className="h-7 w-7 text-slate-400 hover:bg-slate-100">
          <X className="h-3.5 w-3.5" />
        </Button>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-between px-4 py-2.5 bg-white border border-slate-200 rounded-xl hover:shadow-sm transition-shadow group">
      <span className="text-sm font-medium text-slate-700">{label}</span>
      {canEdit && (
        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          <Button
            size="icon"
            variant="ghost"
            onClick={() => {
              setEditValue(label);
              setIsEditing(true);
            }}
            className="h-7 w-7 text-amber-500 hover:bg-amber-50 hover:text-amber-600"
          >
            <Pencil className="h-3.5 w-3.5" />
          </Button>
          <Button size="icon" variant="ghost" onClick={onDelete} className="h-7 w-7 text-rose-500 hover:bg-rose-50 hover:text-rose-600">
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      )}
    </div>
  );
}

function EmptyState({ message = "No Data Found!" }: { message?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-8 text-center">
      <div className="h-16 w-16 bg-slate-100 rounded-2xl flex items-center justify-center mb-3">
        <Building2 className="h-7 w-7 text-slate-300" />
      </div>
      <p className="text-xs font-semibold text-slate-400">{message}</p>
    </div>
  );
}

export function EmployeeSettingsPanel() {
  const { can, canAny } = usePermission();
  const canManageHrSettings = can('hr.settings.manage');
  const canManageDepartments = canAny(['academic.manage', 'staff.update', 'hr.settings.manage']);
  const canViewDepartments = canAny(['academic.view', 'staff.view', 'hr.settings.manage']);
  const canViewSchedule = canAny(['payroll.view', 'hr.settings.manage']);
  const canRunDuePayroll = can('payroll.generate');

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isMutating, setIsMutating] = useState(false);

  const [departments, setDepartments] = useState<DepartmentItem[]>([]);
  const [newDepartment, setNewDepartment] = useState('');

  const [designations, setDesignations] = useState<string[]>([]);
  const [newDesignation, setNewDesignation] = useState('');

  const [employeeTypes, setEmployeeTypes] = useState<string[]>([]);
  const [newEmpType, setNewEmpType] = useState('');

  const [leaveTypes, setLeaveTypes] = useState<LeaveTypeItem[]>([]);
  const [newLeaveName, setNewLeaveName] = useState('');
  const [newLeaveDays, setNewLeaveDays] = useState('');
  const [newLeaveCarryForward, setNewLeaveCarryForward] = useState(false);

  const [workingHours, setWorkingHours] = useState({
    start: '08:00',
    end: '15:30',
    gracePeriodMins: 15,
  });

  const [payrollConfig, setPayrollConfig] = useState<PayrollConfigDTO>(DEFAULT_PAYROLL_CONFIG);
  const [scheduleInfo, setScheduleInfo] = useState<{
    nextRunDate: string;
    nextTargetMonth: string;
    lastAutoRun: { month: string; triggerDate: string; generatedCount: number; ranAt: string } | null;
  } | null>(null);
  const [savingPayrollCfg, setSavingPayrollCfg] = useState(false);
  const [savingWorkingHours, setSavingWorkingHours] = useState(false);
  const [runningDue, setRunningDue] = useState(false);

  const applyServerSettings = useCallback((cfg: StaffSettingsDTO | null | undefined) => {
    if (!cfg) return;
    setDesignations(Array.isArray(cfg.designations) ? cfg.designations : []);
    setEmployeeTypes(Array.isArray(cfg.employeeTypes) ? cfg.employeeTypes : []);
    setLeaveTypes(
      Array.isArray(cfg.leaveTypes)
        ? cfg.leaveTypes.map((lt) => ({
            id: lt.id,
            name: lt.name,
            daysPerYear: Number(lt.daysPerYear || 0),
            carryForward: Boolean(lt.carryForward),
          }))
        : [],
    );
    if (cfg.workingHours) {
      setWorkingHours({
        start: cfg.workingHours.start || '08:00',
        end: cfg.workingHours.end || '15:30',
        gracePeriodMins: Number(cfg.workingHours.gracePeriodMins ?? 15),
      });
    }
    if (cfg.payrollConfig) {
      setPayrollConfig({ ...DEFAULT_PAYROLL_CONFIG, ...cfg.payrollConfig });
    }
  }, []);

  const loadSettings = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const [deptList, cfg, sched] = await Promise.all([
        canViewDepartments
          ? academicService.getDepartments().catch((err) => {
              throw err;
            })
          : Promise.resolve([]),
        teacherService.getStaffSettings(),
        canViewSchedule ? teacherService.getPayrollSchedule().catch(() => null) : Promise.resolve(null),
      ]);
      setDepartments(deptList.map((d) => ({ id: d.id, name: d.name })));
      applyServerSettings(cfg);
      if (sched?.nextRunDate) {
        setScheduleInfo({
          nextRunDate: sched.nextRunDate,
          nextTargetMonth: sched.nextTargetMonth,
          lastAutoRun: sched.lastAutoRun || null,
        });
      }
    } catch (err: any) {
      const msg = err?.response?.data?.error?.message || err?.message || 'Failed to load HR settings from server.';
      setLoadError(msg);
      toast.error(msg);
    } finally {
      setIsLoading(false);
    }
  }, [canViewDepartments, canViewSchedule, applyServerSettings]);

  useEffect(() => {
    let mounted = true;
    const init = async () => {
      if (!mounted) return;
      await loadSettings();
    };
    void init();
    return () => {
      mounted = false;
    };
  }, [loadSettings]);

  const persistSettingsPatch = async (
    patch: Partial<StaffSettingsDTO>,
    successMessage: string,
  ): Promise<boolean> => {
    if (!canManageHrSettings) {
      toast.error('You do not have `hr.settings.manage` permission to modify HR settings.');
      return false;
    }
    try {
      setIsMutating(true);
      const updated = await teacherService.saveStaffSettings(patch);
      applyServerSettings(updated);
      toast.success(successMessage);
      return true;
    } catch (err: any) {
      toast.error(err?.response?.data?.error?.message || err?.message || 'Failed to save HR settings.');
      return false;
    } finally {
      setIsMutating(false);
    }
  };

  const addDepartment = async () => {
    const trimmed = newDepartment.trim();
    if (!trimmed || !canManageDepartments) return;
    try {
      setIsMutating(true);
      const created = await academicService.saveDepartment({ name: trimmed });
      setDepartments((prev) => [...prev, { id: created.id, name: created.name || trimmed }]);
      setNewDepartment('');
      toast.success('Department added.');
    } catch (err: any) {
      toast.error(err?.response?.data?.error?.message || err?.message || 'Failed to add department.');
    } finally {
      setIsMutating(false);
    }
  };

  const handleRenameDepartment = async (id: string, name: string) => {
    const trimmed = name.trim();
    if (!trimmed || !canManageDepartments) return;
    try {
      setIsMutating(true);
      await academicService.saveDepartment({ id, name: trimmed });
      setDepartments((prev) => prev.map((d) => (d.id === id ? { ...d, name: trimmed } : d)));
      toast.success('Department updated.');
    } catch (err: any) {
      toast.error(err?.response?.data?.error?.message || err?.message || 'Failed to update department.');
    } finally {
      setIsMutating(false);
    }
  };

  const handleDeleteDepartment = async (id: string) => {
    if (!canManageDepartments) return;
    try {
      setIsMutating(true);
      await academicService.deleteDepartment(id);
      setDepartments((prev) => prev.filter((d) => d.id !== id));
      toast.success('Department deleted.');
    } catch (err: any) {
      toast.error(err?.response?.data?.error?.message || err?.message || 'Failed to delete department.');
    } finally {
      setIsMutating(false);
    }
  };

  const addDesignation = async () => {
    const trimmed = newDesignation.trim();
    if (!trimmed) return;
    if (designations.some((d) => d.toLowerCase() === trimmed.toLowerCase())) {
      toast.error('This designation already exists.');
      return;
    }
    const ok = await persistSettingsPatch({ designations: [...designations, trimmed] }, 'Designation added.');
    if (ok) setNewDesignation('');
  };

  const addEmployeeType = async () => {
    const trimmed = newEmpType.trim();
    if (!trimmed) return;
    if (employeeTypes.some((e) => e.toLowerCase() === trimmed.toLowerCase())) {
      toast.error('This employee type already exists.');
      return;
    }
    const ok = await persistSettingsPatch({ employeeTypes: [...employeeTypes, trimmed] }, 'Employee type added.');
    if (ok) setNewEmpType('');
  };

  const handleAddLeaveType = async () => {
    const name = newLeaveName.trim();
    const days = Number(newLeaveDays);
    if (!name || Number.isNaN(days) || days < 0) {
      toast.error('Please enter a valid leave type name and annual days.');
      return;
    }
    const id = name.toUpperCase().replace(/[^A-Z0-9]+/g, '_');
    const next = [...leaveTypes, { id, name, daysPerYear: days, carryForward: newLeaveCarryForward }];
    const ok = await persistSettingsPatch({ leaveTypes: next }, 'Leave type added.');
    if (ok) {
      setNewLeaveName('');
      setNewLeaveDays('');
      setNewLeaveCarryForward(false);
    }
  };

  const handleSaveWorkingHours = async () => {
    setSavingWorkingHours(true);
    try {
      await persistSettingsPatch(
        {
          workingHours: {
            start: workingHours.start || '08:00',
            end: workingHours.end || '15:30',
            gracePeriodMins: Math.max(0, Number(workingHours.gracePeriodMins || 0)),
          },
        },
        'Standard working hours saved.',
      );
    } finally {
      setSavingWorkingHours(false);
    }
  };

  const handleSavePayrollConfig = async () => {
    if (!canManageHrSettings) return;
    try {
      setSavingPayrollCfg(true);
      const updated = await teacherService.saveStaffSettings({ payrollConfig });
      applyServerSettings(updated);
      if (canViewSchedule) {
        const sched = await teacherService.getPayrollSchedule().catch(() => null);
        if (sched?.nextRunDate) {
          setScheduleInfo({
            nextRunDate: sched.nextRunDate,
            nextTargetMonth: sched.nextTargetMonth,
            lastAutoRun: sched.lastAutoRun || null,
          });
        }
      }
      toast.success('Automated payroll schedule & deduction rules saved.');
    } catch (err: any) {
      toast.error(err?.response?.data?.error?.message || err?.message || 'Failed to save payroll rules.');
    } finally {
      setSavingPayrollCfg(false);
    }
  };

  const handleRunDueNow = async () => {
    if (!canRunDuePayroll) return;
    try {
      setRunningDue(true);
      const res = await teacherService.runDuePayrolls();
      if (res.processedTenants > 0 && Array.isArray(res.results) && res.results.length > 0) {
        const summaryText = res.results
          .map((r: any) => `${r.month}: ${r.generatedCount} generated`)
          .join(', ');
        toast.success(`Auto-payroll executed (${summaryText}).`);
        const sched = await teacherService.getPayrollSchedule().catch(() => null);
        if (sched?.nextRunDate) {
          setScheduleInfo({
            nextRunDate: sched.nextRunDate,
            nextTargetMonth: sched.nextTargetMonth,
            lastAutoRun: sched.lastAutoRun || null,
          });
        }
      } else {
        toast.info('No due auto-payroll cycle pending for today based on the configured schedule.');
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.error?.message || err?.message || 'Failed to run due payrolls.');
    } finally {
      setRunningDue(false);
    }
  };

  if (isLoading) {
    return (
      <div className="py-16 flex items-center justify-center gap-2 text-xs text-slate-500">
        <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
        Loading HR &amp; Payroll configuration from backend...
      </div>
    );
  }

  if (loadError) {
    return (
      <Card className="border border-rose-200 bg-rose-50/50 rounded-2xl">
        <CardContent className="p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertCircle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
            <div>
              <h4 className="text-sm font-bold text-rose-900">Unable to load HR &amp; Payroll settings</h4>
              <p className="text-xs text-rose-700 mt-0.5">{loadError}</p>
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={() => void loadSettings()} className="gap-1.5 bg-white">
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {!canManageHrSettings && (
        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex items-center gap-2.5 text-xs text-amber-900">
          <ShieldAlert className="h-4 w-4 text-amber-600 shrink-0" />
          <span>
            Read-only view: updating HR rules, designations, leave policies, and payroll schedule requires{' '}
            <code className="font-mono font-semibold">hr.settings.manage</code> permission.
          </span>
        </div>
      )}

      {/* ═══════ ROW 1: Departments + Designations ═══════ */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* ── Departments Card ── */}
        <Card className="border-0 shadow-xl glass-card">
          <CardHeader className="pb-4">
            <CardTitle className="text-lg font-bold text-slate-800 flex items-center gap-2">
              <div className="h-8 w-8 rounded-lg bg-indigo-100 flex items-center justify-center">
                <Building2 className="h-4 w-4 text-indigo-600" />
              </div>
              Departments
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {canManageDepartments && (
              <div className="flex gap-2">
                <Input
                  placeholder="Enter Department..."
                  value={newDepartment}
                  onChange={(e) => setNewDepartment(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void addDepartment();
                  }}
                  className="flex-1 h-10 border-2 border-slate-200 focus:border-indigo-300"
                />
                <Button
                  onClick={() => void addDepartment()}
                  disabled={!newDepartment.trim() || isMutating}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white px-5 h-10 shrink-0"
                >
                  Add
                </Button>
              </div>
            )}

            <div className="space-y-2 max-h-[280px] overflow-y-auto pr-1">
              {departments.length === 0 ? (
                <EmptyState message="No departments added yet!" />
              ) : (
                departments.map((dept) => (
                  <EditableListItem
                    key={dept.id}
                    label={dept.name}
                    canEdit={canManageDepartments}
                    onDelete={() => void handleDeleteDepartment(dept.id)}
                    onSave={(val) => void handleRenameDepartment(dept.id, val)}
                  />
                ))
              )}
            </div>
          </CardContent>
        </Card>

        {/* ── Designations Card ── */}
        <Card className="border-0 shadow-xl glass-card">
          <CardHeader className="pb-4">
            <CardTitle className="text-lg font-bold text-slate-800 flex items-center gap-2">
              <div className="h-8 w-8 rounded-lg bg-purple-100 flex items-center justify-center">
                <Briefcase className="h-4 w-4 text-purple-600" />
              </div>
              Designations
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {canManageHrSettings && (
              <div className="flex gap-2">
                <Input
                  placeholder="Enter Designation..."
                  value={newDesignation}
                  onChange={(e) => setNewDesignation(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void addDesignation();
                  }}
                  className="flex-1 h-10 border-2 border-slate-200 focus:border-purple-300"
                />
                <Button
                  onClick={() => void addDesignation()}
                  disabled={!newDesignation.trim() || isMutating}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white px-5 h-10 shrink-0"
                >
                  Add
                </Button>
              </div>
            )}

            <div className="space-y-2 max-h-[280px] overflow-y-auto pr-1">
              {designations.length === 0 ? (
                <EmptyState message="No designations configured yet!" />
              ) : (
                designations.map((desig) => (
                  <EditableListItem
                    key={desig}
                    label={desig}
                    canEdit={canManageHrSettings}
                    onDelete={() =>
                      void persistSettingsPatch(
                        { designations: designations.filter((d) => d !== desig) },
                        'Designation removed.',
                      )
                    }
                    onSave={(val) =>
                      void persistSettingsPatch(
                        { designations: designations.map((d) => (d === desig ? val : d)) },
                        'Designation updated.',
                      )
                    }
                  />
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ═══════ ROW 2: Employee Types (aligned to string[] schema) ═══════ */}
      <Card className="border-0 shadow-xl glass-card">
        <CardHeader className="pb-4">
          <CardTitle className="text-lg font-bold text-slate-800 flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-cyan-100 flex items-center justify-center">
              <UserCog className="h-4 w-4 text-cyan-600" />
            </div>
            Employee Types
          </CardTitle>
          <CardDescription>Employment categories synced to staff onboarding forms</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {canManageHrSettings && (
            <div className="flex flex-col sm:flex-row gap-2">
              <Input
                placeholder="Enter Employee Type (e.g. Full Time, Visiting Faculty)..."
                value={newEmpType}
                onChange={(e) => setNewEmpType(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void addEmployeeType();
                }}
                className="flex-1 h-10 border-2 border-slate-200 focus:border-cyan-300"
              />
              <Button
                onClick={() => void addEmployeeType()}
                disabled={!newEmpType.trim() || isMutating}
                className="bg-indigo-600 hover:bg-indigo-700 text-white px-5 h-10 shrink-0"
              >
                Add
              </Button>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-[260px] overflow-y-auto pr-1">
            {employeeTypes.length === 0 ? (
              <div className="md:col-span-2">
                <EmptyState message="No employee types configured!" />
              </div>
            ) : (
              employeeTypes.map((et) => (
                <EditableListItem
                  key={et}
                  label={et}
                  canEdit={canManageHrSettings}
                  onDelete={() =>
                    void persistSettingsPatch(
                      { employeeTypes: employeeTypes.filter((t) => t !== et) },
                      'Employee type removed.',
                    )
                  }
                  onSave={(val) =>
                    void persistSettingsPatch(
                      { employeeTypes: employeeTypes.map((t) => (t === et ? val : t)) },
                      'Employee type updated.',
                    )
                  }
                />
              ))
            )}
          </div>
        </CardContent>
      </Card>

      {/* ═══════ ROW 3: Leave Policy + Working Hours ═══════ */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* ── Default Leave Types & Quotas ── */}
        <Card className="border-0 shadow-xl glass-card">
          <CardHeader className="pb-4 border-b border-slate-100">
            <CardTitle className="text-lg font-bold text-slate-800 flex items-center gap-2">
              <div className="h-8 w-8 rounded-lg bg-emerald-100 flex items-center justify-center">
                <CalendarHeart className="h-4 w-4 text-emerald-600" />
              </div>
              Default Leave Types &amp; Quotas
            </CardTitle>
            <CardDescription>School-wide fallback annual leave allowance for staff without custom templates</CardDescription>
          </CardHeader>
          <CardContent className="p-6 space-y-5">
            {canManageHrSettings && (
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
                <div className="flex flex-col sm:flex-row items-end gap-3">
                  <div className="space-y-1.5 w-full">
                    <Label className="text-xs font-medium">Leave Type Name</Label>
                    <Input
                      placeholder="e.g. Maternity Leave"
                      value={newLeaveName}
                      onChange={(e) => setNewLeaveName(e.target.value)}
                      className="h-9 bg-white"
                    />
                  </div>
                  <div className="space-y-1.5 w-full sm:w-28">
                    <Label className="text-xs font-medium">Days / Yr</Label>
                    <Input
                      type="number"
                      min={0}
                      max={365}
                      placeholder="12"
                      value={newLeaveDays}
                      onChange={(e) => setNewLeaveDays(e.target.value)}
                      className="h-9 bg-white"
                    />
                  </div>
                  <Button
                    onClick={() => void handleAddLeaveType()}
                    disabled={isMutating}
                    className="bg-indigo-600 hover:bg-indigo-700 w-full sm:w-auto h-9 px-4 shrink-0"
                  >
                    <Plus className="h-4 w-4 mr-1" /> Add
                  </Button>
                </div>
                <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                  <Checkbox
                    checked={newLeaveCarryForward}
                    onCheckedChange={(c) => setNewLeaveCarryForward(Boolean(c))}
                  />
                  Allow unused leave days to carry forward
                </label>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 max-h-[250px] overflow-y-auto pr-1">
              {leaveTypes.map((leave) => (
                <div
                  key={leave.id}
                  className="relative bg-white border border-slate-200 p-3.5 rounded-xl shadow-sm hover:shadow-md transition-shadow group flex items-center justify-between"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-emerald-100 flex items-center justify-center shrink-0">
                      <CalendarHeart className="h-4 w-4 text-emerald-600" />
                    </div>
                    <div>
                      <h4 className="font-semibold text-sm text-slate-800">{leave.name}</h4>
                      <p className="text-xs text-slate-500">
                        <span className="font-bold text-indigo-600">{leave.daysPerYear}</span> days / year
                        {leave.carryForward ? ' • Carry Forward' : ''}
                      </p>
                    </div>
                  </div>
                  {canManageHrSettings && (
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() =>
                        void persistSettingsPatch(
                          { leaveTypes: leaveTypes.filter((l) => l.id !== leave.id) },
                          'Leave type removed.',
                        )
                      }
                      className="h-7 w-7 text-rose-400 hover:text-rose-600 hover:bg-rose-50 opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* ── Standard Working Hours (aligned to { start, end, gracePeriodMins }) ── */}
        <Card className="border-0 shadow-xl glass-card">
          <CardHeader className="pb-4 border-b border-slate-100">
            <CardTitle className="text-lg font-bold text-slate-800 flex items-center gap-2">
              <div className="h-8 w-8 rounded-lg bg-amber-100 flex items-center justify-center">
                <Clock className="h-4 w-4 text-amber-600" />
              </div>
              Standard Working Hours
            </CardTitle>
            <CardDescription>Default shift timings and late-arrival grace period</CardDescription>
          </CardHeader>
          <CardContent className="p-6">
            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-5">
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">Shift Start Time</Label>
                  <Input
                    type="time"
                    disabled={!canManageHrSettings}
                    value={workingHours.start}
                    onChange={(e) => setWorkingHours({ ...workingHours, start: e.target.value })}
                    className="h-10"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">Shift End Time</Label>
                  <Input
                    type="time"
                    disabled={!canManageHrSettings}
                    value={workingHours.end}
                    onChange={(e) => setWorkingHours({ ...workingHours, end: e.target.value })}
                    className="h-10"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium">Late Coming Grace Period (Minutes)</Label>
                <Input
                  type="number"
                  min={0}
                  max={180}
                  disabled={!canManageHrSettings}
                  value={workingHours.gracePeriodMins}
                  onChange={(e) =>
                    setWorkingHours({
                      ...workingHours,
                      gracePeriodMins: Math.max(0, Number(e.target.value || 0)),
                    })
                  }
                  className="h-10"
                />
                <p className="text-[11px] text-slate-400">
                  Employees checking in after Shift Start Time + Grace Period incur a Late Mark in payroll calculation.
                </p>
              </div>

              {canManageHrSettings && (
                <Button
                  onClick={() => void handleSaveWorkingHours()}
                  disabled={savingWorkingHours}
                  className="w-full bg-emerald-600 hover:bg-emerald-700 mt-2 h-10 text-white"
                >
                  {savingWorkingHours ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Save className="h-4 w-4 mr-2" />}
                  {savingWorkingHours ? 'Saving...' : 'Save Working Hours'}
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ═══════ ROW 4: Automated Payroll Schedule & LOP Rules ═══════ */}
      <Card className="border-0 shadow-xl glass-card">
        <CardHeader className="pb-4 border-b border-slate-100">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-lg font-bold text-slate-800 flex items-center gap-2">
              <div className="h-8 w-8 rounded-lg bg-indigo-100 flex items-center justify-center">
                <CalendarClock className="h-4 w-4 text-indigo-600" />
              </div>
              Automated Payroll Schedule &amp; LOP Deduction Rules
            </CardTitle>
            <div className="flex flex-wrap items-center gap-2">
              {scheduleInfo && payrollConfig.autoGenerateEnabled && (
                <Badge variant="outline" className="bg-indigo-50 text-indigo-700 border-indigo-200 text-xs">
                  Next Auto-Run: {scheduleInfo.nextRunDate} ({scheduleInfo.nextTargetMonth})
                </Badge>
              )}
              {scheduleInfo?.lastAutoRun && (
                <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200 text-xs">
                  Last Run: {scheduleInfo.lastAutoRun.month} ({scheduleInfo.lastAutoRun.generatedCount} slips)
                </Badge>
              )}
            </div>
          </div>
          <CardDescription>
            Configure monthly auto-payroll generation date per school alongside half-day, late-mark, and unconfigured-staff rules
          </CardDescription>
        </CardHeader>
        <CardContent className="p-6 space-y-5">
          <div className="flex items-center gap-3 p-3.5 rounded-xl bg-indigo-50/50 border border-indigo-100">
            <Checkbox
              id="autoPayrollToggle"
              disabled={!canManageHrSettings}
              checked={payrollConfig.autoGenerateEnabled}
              onCheckedChange={(c) => setPayrollConfig((p) => ({ ...p, autoGenerateEnabled: Boolean(c) }))}
            />
            <div>
              <Label htmlFor="autoPayrollToggle" className="text-xs font-semibold text-slate-900 cursor-pointer">
                Enable Automatic Monthly Payroll Generation
              </Label>
              <p className="text-[11px] text-slate-500">
                Automatically runs dynamic payroll (working days − holidays − LOP leaves − attendance deductions) on the configured date.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Schedule Frequency</Label>
              <Select
                disabled={!canManageHrSettings}
                value={payrollConfig.scheduleMode}
                onValueChange={(v) => setPayrollConfig((p) => ({ ...p, scheduleMode: v as 'MONTH_END' | 'FIXED_DAY' }))}
              >
                <SelectTrigger className="h-10 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="MONTH_END">End of Every Month (28/29/30/31)</SelectItem>
                  <SelectItem value="FIXED_DAY">Configured Day of Month</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Generation Day (1–31)</Label>
              <Input
                type="number"
                min={1}
                max={31}
                disabled={!canManageHrSettings || payrollConfig.scheduleMode === 'MONTH_END'}
                value={payrollConfig.generationDay}
                onChange={(e) =>
                  setPayrollConfig((p) => ({
                    ...p,
                    generationDay: Math.min(31, Math.max(1, Number(e.target.value || 1))),
                  }))
                }
                className="h-10 text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Generation Run Time</Label>
              <Input
                type="time"
                disabled={!canManageHrSettings}
                value={payrollConfig.generationTime}
                onChange={(e) => setPayrollConfig((p) => ({ ...p, generationTime: e.target.value || '22:00' }))}
                className="h-10 text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Target Salary Cycle</Label>
              <Select
                disabled={!canManageHrSettings}
                value={payrollConfig.targetMonthMode}
                onValueChange={(v) =>
                  setPayrollConfig((p) => ({ ...p, targetMonthMode: v as 'CURRENT_MONTH' | 'PREVIOUS_MONTH' }))
                }
              >
                <SelectTrigger className="h-10 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="CURRENT_MONTH">Current Month (e.g., 30th Nov → Nov)</SelectItem>
                  <SelectItem value="PREVIOUS_MONTH">Previous Month (e.g., 1st Dec → Nov)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-slate-100">
            <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200/80">
              <Checkbox
                id="deductHalfDayToggle"
                disabled={!canManageHrSettings}
                checked={payrollConfig.deductHalfDay}
                onCheckedChange={(c) => setPayrollConfig((p) => ({ ...p, deductHalfDay: Boolean(c) }))}
              />
              <div>
                <Label htmlFor="deductHalfDayToggle" className="text-xs font-semibold text-slate-800 cursor-pointer">
                  Deduct 0.5 Day per Half-Day
                </Label>
                <p className="text-[11px] text-slate-500">Pro-rates LOP for HALF_DAY entries.</p>
              </div>
            </div>

            <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200/80">
              <Checkbox
                id="includeUnconfiguredDefaultToggle"
                disabled={!canManageHrSettings}
                checked={payrollConfig.includeUnconfiguredDefault}
                onCheckedChange={(c) =>
                  setPayrollConfig((p) => ({ ...p, includeUnconfiguredDefault: Boolean(c) }))
                }
              />
              <div>
                <Label htmlFor="includeUnconfiguredDefaultToggle" className="text-xs font-semibold text-slate-800 cursor-pointer">
                  Include Unconfigured Staff by Default
                </Label>
                <p className="text-[11px] text-slate-500">Generate zero-base runs if salary structure is unset.</p>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Late Arrival Penalty (Marks per 0.5 Day LOP, 0 = Off)</Label>
              <Input
                type="number"
                min={0}
                max={30}
                disabled={!canManageHrSettings}
                value={payrollConfig.lateMarksPerHalfDay}
                onChange={(e) =>
                  setPayrollConfig((p) => ({
                    ...p,
                    lateMarksPerHalfDay: Math.max(0, Number(e.target.value || 0)),
                  }))
                }
                className="h-10 text-xs"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3">
            {canRunDuePayroll && (
              <Button
                type="button"
                variant="outline"
                disabled={runningDue}
                onClick={() => void handleRunDueNow()}
                className="border-indigo-200 text-indigo-700 hover:bg-indigo-50 h-10 px-4 gap-1.5"
              >
                {runningDue ? <Loader2 className="h-4 w-4 animate-spin" /> : <PlayCircle className="h-4 w-4" />}
                {runningDue ? 'Checking Due Cycle...' : 'Run Due Auto-Payrolls Now'}
              </Button>
            )}
            {canManageHrSettings && (
              <Button
                disabled={savingPayrollCfg}
                onClick={() => void handleSavePayrollConfig()}
                className="bg-indigo-600 hover:bg-indigo-700 text-white h-10 px-6"
              >
                {savingPayrollCfg ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Save className="h-4 w-4 mr-2" />}
                {savingPayrollCfg ? 'Saving...' : 'Save Payroll Rules'}
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
export default EmployeeSettingsPanel;
