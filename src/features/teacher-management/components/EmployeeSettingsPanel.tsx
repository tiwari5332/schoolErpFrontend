import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Clock, CalendarHeart, Save, Plus, Trash2,
  Pencil, Building2, Briefcase, UserCog, X, Check, CalendarClock
} from "lucide-react";
import academicService from '@/api/services/academicService';
import teacherService, { PayrollConfigDTO } from '@/api/services/teacherService';
import { toast } from '@/components/ui/Toast';

const STAFF_SETTINGS_STORAGE_KEY = 'staff_settings_v1';


// ─── Types ──────────────────────────────────────────────────

interface Department {
  id: string;
  name: string;
}

interface Designation {
  id: string;
  name: string;
}

interface EmployeeType {
  id: string;
  name: string;
  paymentMode: string;
}

interface LeaveType {
  id: string;
  name: string;
  days: number;
  color: string;
}

// ─── Reusable inline-edit list item ─────────────────────────

function EditableListItem({
  label,
  onDelete,
  onSave,
}: {
  label: string;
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

  if (isEditing) {
    return (
      <div className="flex items-center gap-2 px-4 py-2.5 bg-indigo-50/50 border border-indigo-200 rounded-xl animate-fade-in">
        <Input
          value={editValue}
          onChange={(e) => setEditValue(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') handleSave(); if (e.key === 'Escape') handleCancel(); }}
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
      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
        <Button size="icon" variant="ghost" onClick={() => setIsEditing(true)} className="h-7 w-7 text-amber-500 hover:bg-amber-50 hover:text-amber-600">
          <Pencil className="h-3.5 w-3.5" />
        </Button>
        <Button size="icon" variant="ghost" onClick={onDelete} className="h-7 w-7 text-rose-500 hover:bg-rose-50 hover:text-rose-600">
          <Trash2 className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}

// ─── Empty State illustration ───────────────────────────────

function EmptyState({ message = "No Data Found!" }: { message?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-8 text-center">
      <div className="h-20 w-20 bg-slate-100 rounded-2xl flex items-center justify-center mb-3">
        <svg className="h-10 w-10 text-slate-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
          <rect x="3" y="3" width="18" height="18" rx="3" />
          <path d="M9 9h6M9 13h4" strokeLinecap="round" />
        </svg>
      </div>
      <p className="text-sm font-semibold text-indigo-400 italic">{message}</p>
    </div>
  );
}

// ─── Main Component ─────────────────────────────────────────

export function EmployeeSettingsPanel() {
  const loadSavedStaffSettings = () => {
    try {
      const raw = localStorage.getItem(STAFF_SETTINGS_STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  };

  // ── Departments (Backend-backed) ──
  const [departments, setDepartments] = useState<Department[]>([]);
  const [newDepartment, setNewDepartment] = useState('');

  // ── Designations ──
  const [designations, setDesignations] = useState<Designation[]>(() => loadSavedStaffSettings().designations || []);
  const [newDesignation, setNewDesignation] = useState('');

  // ── Employee Types ──
  const [employeeTypes, setEmployeeTypes] = useState<EmployeeType[]>(() => loadSavedStaffSettings().employeeTypes || []);
  const [newEmpType, setNewEmpType] = useState('');
  const [newPaymentMode, setNewPaymentMode] = useState('');

  // ── Leave Policy ──
  const [leaveTypes, setLeaveTypes] = useState<LeaveType[]>(() => loadSavedStaffSettings().leaveTypes || [
    { id: '1', name: 'Casual Leave (CL)', days: 12, color: 'emerald' },
    { id: '2', name: 'Sick Leave (SL)', days: 8, color: 'rose' },
    { id: '3', name: 'Earned Leave (EL)', days: 15, color: 'indigo' },
  ]);
  const [newLeaveName, setNewLeaveName] = useState('');
  const [newLeaveDays, setNewLeaveDays] = useState('');

  // ── Working Hours ──
  const [workingHours, setWorkingHours] = useState(() => loadSavedStaffSettings().workingHours || {
    startTime: '08:00',
    endTime: '15:30',
    lateGrace: '15',
    halfDayThreshold: '11:30'
  });

  // ── Automated Payroll Schedule & LOP Rules ──
  const [payrollConfig, setPayrollConfig] = useState<PayrollConfigDTO>({
    autoGenerateEnabled: true,
    scheduleMode: 'MONTH_END',
    generationDay: 28,
    generationTime: '22:00',
    targetMonthMode: 'CURRENT_MONTH',
    deductHalfDay: true,
    lateMarksPerHalfDay: 3,
    includeUnconfiguredDefault: false,
  });
  const [nextRunInfo, setNextRunInfo] = useState<{ nextRunDate: string; nextTargetMonth: string } | null>(null);
  const [savingPayrollCfg, setSavingPayrollCfg] = useState(false);

  const saveLocalStaffSettings = (patch: Record<string, any>) => {
    try {
      const current = loadSavedStaffSettings();
      localStorage.setItem(STAFF_SETTINGS_STORAGE_KEY, JSON.stringify({ ...current, ...patch }));
    } catch {
      // Ignore storage write failures.
    }
  };

  useEffect(() => {
    academicService
      .getDepartments()
      .then((list) => {
        setDepartments(list.map((d) => ({ id: d.id, name: d.name })));
      })
      .catch(() => {});

    teacherService
      .getStaffSettings()
      .then((cfg) => {
        if (Array.isArray(cfg?.designations) && cfg.designations.length > 0) {
          setDesignations(cfg.designations.map((name, i) => ({ id: `des_${i}`, name })));
        }
        if (Array.isArray(cfg?.employeeTypes) && cfg.employeeTypes.length > 0) {
          setEmployeeTypes(cfg.employeeTypes.map((name, i) => ({ id: `et_${i}`, name, paymentMode: 'Monthly' })));
        }
        if (Array.isArray(cfg?.leaveTypes) && cfg.leaveTypes.length > 0) {
          setLeaveTypes(
            cfg.leaveTypes.map((lt) => ({
              id: lt.id,
              name: lt.name,
              days: Number(lt.daysPerYear || 0),
              color: lt.id === 'CASUAL' ? 'emerald' : lt.id === 'SICK' ? 'rose' : 'indigo',
            })),
          );
        }
        if (cfg?.workingHours) {
          setWorkingHours((prev: any) => ({
            ...prev,
            startTime: cfg.workingHours.start || prev.startTime,
            endTime: cfg.workingHours.end || prev.endTime,
            lateGrace: String(cfg.workingHours.gracePeriodMins ?? prev.lateGrace),
          }));
        }
        if (cfg?.payrollConfig) {
          setPayrollConfig((prev) => ({ ...prev, ...cfg.payrollConfig }));
        }
      })
      .catch(() => {});

    teacherService
      .getPayrollSchedule()
      .then((sched) => {
        if (sched?.nextRunDate) {
          setNextRunInfo({ nextRunDate: sched.nextRunDate, nextTargetMonth: sched.nextTargetMonth });
        }
      })
      .catch(() => {});
  }, []);

  const addDepartment = async () => {
    const trimmed = newDepartment.trim();
    if (!trimmed) return;
    try {
      const created = await academicService.saveDepartment({ name: trimmed });
      setDepartments(prev => [...prev, { id: created.id, name: created.name || trimmed }]);
      setNewDepartment('');
      toast.success('Department added.');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to add department');
    }
  };

  const syncBackendSettings = async (patch: {
    designations?: string[];
    employeeTypes?: string[];
    leaveTypes?: Array<{ id: string; name: string; daysPerYear: number; carryForward: boolean }>;
    workingHours?: { start: string; end: string; gracePeriodMins: number };
  }) => {
    try {
      await teacherService.saveStaffSettings(patch);
    } catch {
      // Fallback already stored locally
    }
  };

  const addDesignation = () => {
    if (!newDesignation.trim()) return;
    const next = [...designations, { id: Date.now().toString(), name: newDesignation.trim() }];
    setDesignations(next);
    saveLocalStaffSettings({ designations: next });
    void syncBackendSettings({ designations: next.map((d) => d.name) });
    setNewDesignation('');
  };

  const addEmployeeType = () => {
    if (!newEmpType.trim() || !newPaymentMode.trim()) return;
    const next = [...employeeTypes, { id: Date.now().toString(), name: newEmpType.trim(), paymentMode: newPaymentMode.trim() }];
    setEmployeeTypes(next);
    saveLocalStaffSettings({ employeeTypes: next });
    void syncBackendSettings({ employeeTypes: next.map((e) => e.name) });
    setNewEmpType('');
    setNewPaymentMode('');
  };

  const handleAddLeaveType = () => {
    if (newLeaveName && newLeaveDays) {
      const next = [...leaveTypes, {
        id: newLeaveName.trim().toUpperCase().replace(/[^A-Z0-9]+/g, '_'),
        name: newLeaveName.trim(),
        days: parseInt(newLeaveDays, 10),
        color: 'slate'
      }];
      setLeaveTypes(next);
      saveLocalStaffSettings({ leaveTypes: next });
      void syncBackendSettings({
        leaveTypes: next.map((lt) => ({ id: lt.id, name: lt.name, daysPerYear: lt.days, carryForward: lt.id !== 'CASUAL' })),
      });
      setNewLeaveName('');
      setNewLeaveDays('');
    }
  };

  const handleRenameDepartment = async (id: string, name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    try {
      await academicService.saveDepartment({ id, name: trimmed });
      setDepartments(prev => prev.map(d => (d.id === id ? { ...d, name: trimmed } : d)));
      toast.success('Department updated.');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to update department');
    }
  };

  const handleDeleteDepartment = async (id: string) => {
    try {
      await academicService.deleteDepartment(id);
      setDepartments(prev => prev.filter(d => d.id !== id));
      toast.success('Department deleted.');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to delete department');
    }
  };

  const persistDesignations = (list: Designation[]) => {
    setDesignations(list);
    saveLocalStaffSettings({ designations: list });
    void syncBackendSettings({ designations: list.map((d) => d.name) });
  };
  const persistEmployeeTypes = (list: EmployeeType[]) => {
    setEmployeeTypes(list);
    saveLocalStaffSettings({ employeeTypes: list });
    void syncBackendSettings({ employeeTypes: list.map((e) => e.name) });
  };
  const persistLeaveTypes = (list: LeaveType[]) => {
    setLeaveTypes(list);
    saveLocalStaffSettings({ leaveTypes: list });
    void syncBackendSettings({
      leaveTypes: list.map((lt) => ({ id: lt.id, name: lt.name, daysPerYear: lt.days, carryForward: lt.id !== 'CASUAL' })),
    });
  };

  const handleSaveWorkingHours = async () => {
    saveLocalStaffSettings({ workingHours });
    await syncBackendSettings({
      workingHours: {
        start: workingHours.startTime || '08:00',
        end: workingHours.endTime || '15:30',
        gracePeriodMins: Number(workingHours.lateGrace || 15),
      },
    });
    toast.success("Working hours saved successfully!");
  };

  return (
    <div className="space-y-6">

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
            {/* Add Form */}
            <div className="flex gap-2">
              <Input
                placeholder="Enter Department..."
                value={newDepartment}
                onChange={(e) => setNewDepartment(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') addDepartment(); }}
                className="flex-1 h-10 border-2 border-slate-200 focus:border-indigo-300"
              />
              <Button
                onClick={addDepartment}
                disabled={!newDepartment.trim()}
                className="bg-indigo-600 hover:bg-indigo-700 text-white px-5 h-10 shrink-0"
              >
                Add
              </Button>
            </div>

            {/* List */}
            <div className="space-y-2 max-h-[280px] overflow-y-auto pr-1">
              {departments.length === 0 ? (
                <EmptyState message="No departments added yet!" />
              ) : (
                departments.map((dept) => (
                  <EditableListItem
                    key={dept.id}
                    label={dept.name}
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
            <div className="flex gap-2">
              <Input
                placeholder="Enter Designation..."
                value={newDesignation}
                onChange={(e) => setNewDesignation(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') addDesignation(); }}
                className="flex-1 h-10 border-2 border-slate-200 focus:border-purple-300"
              />
              <Button
                onClick={addDesignation}
                disabled={!newDesignation.trim()}
                className="bg-indigo-600 hover:bg-indigo-700 text-white px-5 h-10 shrink-0"
              >
                Add
              </Button>
            </div>

            <div className="space-y-2 max-h-[280px] overflow-y-auto pr-1">
              {designations.length === 0 ? (
                <EmptyState message="No Data Found !" />
              ) : (
                designations.map((desig) => (
                  <EditableListItem
                    key={desig.id}
                    label={desig.name}
                    onDelete={() => persistDesignations(designations.filter(d => d.id !== desig.id))}
                    onSave={(val) => persistDesignations(designations.map(d => d.id === desig.id ? { ...d, name: val } : d))}
                  />
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ═══════ ROW 2: Employee Types (full width) ═══════ */}
      <Card className="border-0 shadow-xl glass-card">
        <CardHeader className="pb-4">
          <CardTitle className="text-lg font-bold text-slate-800 flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-cyan-100 flex items-center justify-center">
              <UserCog className="h-4 w-4 text-cyan-600" />
            </div>
            Employee Types
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-2">
            <Input
              placeholder="Enter Employee Type..."
              value={newEmpType}
              onChange={(e) => setNewEmpType(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') addEmployeeType(); }}
              className="flex-1 h-10 border-2 border-slate-200 focus:border-cyan-300"
            />
            <Input
              placeholder="Enter payment mode..."
              value={newPaymentMode}
              onChange={(e) => setNewPaymentMode(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') addEmployeeType(); }}
              className="flex-1 h-10 border-2 border-slate-200 focus:border-cyan-300"
            />
            <Button
              onClick={addEmployeeType}
              disabled={!newEmpType.trim() || !newPaymentMode.trim()}
              className="bg-indigo-600 hover:bg-indigo-700 text-white px-5 h-10 shrink-0"
            >
              Add
            </Button>
          </div>

          <div className="space-y-2 max-h-[280px] overflow-y-auto pr-1">
            {employeeTypes.length === 0 ? (
              <EmptyState message="No Data Found !" />
            ) : (
              employeeTypes.map((et) => (
                <div
                  key={et.id}
                  className="flex items-center justify-between px-4 py-2.5 bg-white border border-slate-200 rounded-xl hover:shadow-sm transition-shadow group"
                >
                  <div className="flex items-center gap-4">
                    <span className="text-sm font-medium text-slate-700">{et.name}</span>
                    <Badge variant="secondary" className="bg-cyan-50 text-cyan-700 border-cyan-200 text-xs">
                      {et.paymentMode}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => persistEmployeeTypes(employeeTypes.filter(t => t.id !== et.id))}
                      className="h-7 w-7 text-rose-500 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>

      {/* ═══════ ROW 3: Leave Policy + Working Hours ═══════ */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* ── Leave Policy ── */}
        <Card className="border-0 shadow-xl glass-card">
          <CardHeader className="pb-4 border-b border-slate-100">
            <CardTitle className="text-lg font-bold text-slate-800 flex items-center gap-2">
              <div className="h-8 w-8 rounded-lg bg-emerald-100 flex items-center justify-center">
                <CalendarHeart className="h-4 w-4 text-emerald-600" />
              </div>
              Leave Types & Quotas
            </CardTitle>
            <CardDescription>Configure the annual leave allowance for employees</CardDescription>
          </CardHeader>
          <CardContent className="p-6 space-y-5">
            {/* Add Form */}
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 flex flex-col sm:flex-row items-end gap-3">
              <div className="space-y-1.5 w-full">
                <Label className="text-xs font-medium">Leave Type Name</Label>
                <Input
                  placeholder="e.g. Maternity Leave"
                  value={newLeaveName}
                  onChange={(e) => setNewLeaveName(e.target.value)}
                  className="h-9"
                />
              </div>
              <div className="space-y-1.5 w-full sm:w-28">
                <Label className="text-xs font-medium">Days</Label>
                <Input
                  type="number"
                  placeholder="0"
                  value={newLeaveDays}
                  onChange={(e) => setNewLeaveDays(e.target.value)}
                  className="h-9"
                />
              </div>
              <Button onClick={handleAddLeaveType} className="bg-indigo-600 hover:bg-indigo-700 w-full sm:w-auto h-9 px-4 shrink-0">
                <Plus className="h-4 w-4 mr-1" /> Add
              </Button>
            </div>

            {/* Leave List */}
            <div className="grid grid-cols-1 gap-3 max-h-[250px] overflow-y-auto pr-1">
              {leaveTypes.map(leave => (
                <div key={leave.id} className="relative bg-white border border-slate-200 p-3.5 rounded-xl shadow-sm hover:shadow-md transition-shadow group flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className={`w-8 h-8 rounded-full bg-${leave.color}-100 flex items-center justify-center shrink-0`}>
                      <CalendarHeart className={`h-4 w-4 text-${leave.color}-600`} />
                    </div>
                    <div>
                      <h4 className="font-semibold text-sm text-slate-800">{leave.name}</h4>
                      <p className="text-xs text-slate-500"><span className="font-bold text-indigo-600">{leave.days}</span> days / year</p>
                    </div>
                  </div>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => persistLeaveTypes(leaveTypes.filter(l => l.id !== leave.id))}
                    className="h-7 w-7 text-rose-400 hover:text-rose-600 hover:bg-rose-50 opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* ── Working Hours ── */}
        <Card className="border-0 shadow-xl glass-card">
          <CardHeader className="pb-4 border-b border-slate-100">
            <CardTitle className="text-lg font-bold text-slate-800 flex items-center gap-2">
              <div className="h-8 w-8 rounded-lg bg-amber-100 flex items-center justify-center">
                <Clock className="h-4 w-4 text-amber-600" />
              </div>
              Standard Working Hours
            </CardTitle>
            <CardDescription>Define default shift timings and grace periods</CardDescription>
          </CardHeader>
          <CardContent className="p-6">
            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-5">
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">Shift Start Time</Label>
                  <Input
                    type="time"
                    value={workingHours.startTime}
                    onChange={(e) => setWorkingHours({...workingHours, startTime: e.target.value})}
                    className="h-10"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">Shift End Time</Label>
                  <Input
                    type="time"
                    value={workingHours.endTime}
                    onChange={(e) => setWorkingHours({...workingHours, endTime: e.target.value})}
                    className="h-10"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium">Late Coming Grace Period (Minutes)</Label>
                <Input
                  type="number"
                  value={workingHours.lateGrace}
                  onChange={(e) => setWorkingHours({...workingHours, lateGrace: e.target.value})}
                  className="h-10"
                />
                <p className="text-[11px] text-slate-400">Employees arriving after Start Time + Grace Period are marked Late.</p>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium">Half-Day Cutoff Time</Label>
                <Input
                  type="time"
                  value={workingHours.halfDayThreshold}
                  onChange={(e) => setWorkingHours({...workingHours, halfDayThreshold: e.target.value})}
                  className="h-10"
                />
                <p className="text-[11px] text-slate-400">Employees leaving before this time are marked as Half-Day.</p>
              </div>

              <Button onClick={handleSaveWorkingHours} className="w-full bg-emerald-600 hover:bg-emerald-700 mt-2 h-10">
                <Save className="h-4 w-4 mr-2" /> Save Working Hours
              </Button>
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
            {nextRunInfo && payrollConfig.autoGenerateEnabled && (
              <Badge variant="outline" className="bg-indigo-50 text-indigo-700 border-indigo-200 text-xs">
                Next Auto-Run: {nextRunInfo.nextRunDate} (for {nextRunInfo.nextTargetMonth})
              </Badge>
            )}
          </div>
          <CardDescription>
            Configure monthly auto-payroll generation date per school alongside half-day and late-mark salary deductions
          </CardDescription>
        </CardHeader>
        <CardContent className="p-6 space-y-5">
          <div className="flex items-center gap-3 p-3.5 rounded-xl bg-indigo-50/50 border border-indigo-100">
            <Checkbox
              id="autoPayrollToggle"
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
                disabled={payrollConfig.scheduleMode === 'MONTH_END'}
                value={payrollConfig.generationDay}
                onChange={(e) => setPayrollConfig((p) => ({ ...p, generationDay: Math.min(31, Math.max(1, Number(e.target.value || 1))) }))}
                className="h-10 text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Generation Run Time</Label>
              <Input
                type="time"
                value={payrollConfig.generationTime}
                onChange={(e) => setPayrollConfig((p) => ({ ...p, generationTime: e.target.value || '22:00' }))}
                className="h-10 text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Target Salary Cycle</Label>
              <Select
                value={payrollConfig.targetMonthMode}
                onValueChange={(v) => setPayrollConfig((p) => ({ ...p, targetMonthMode: v as 'CURRENT_MONTH' | 'PREVIOUS_MONTH' }))}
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

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
            <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200/80">
              <Checkbox
                id="deductHalfDayToggle"
                checked={payrollConfig.deductHalfDay}
                onCheckedChange={(c) => setPayrollConfig((p) => ({ ...p, deductHalfDay: Boolean(c) }))}
              />
              <div>
                <Label htmlFor="deductHalfDayToggle" className="text-xs font-semibold text-slate-800 cursor-pointer">
                  Deduct 0.5 Day Salary per Half-Day Attendance
                </Label>
                <p className="text-[11px] text-slate-500">Pro-rates LOP for marked HALF_DAY attendance entries.</p>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Late Arrival Penalty Threshold (Marks per 0.5 Day LOP, 0 = Off)</Label>
              <Input
                type="number"
                min={0}
                max={30}
                value={payrollConfig.lateMarksPerHalfDay}
                onChange={(e) => setPayrollConfig((p) => ({ ...p, lateMarksPerHalfDay: Math.max(0, Number(e.target.value || 0)) }))}
                className="h-10 text-xs"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <Button
              disabled={savingPayrollCfg}
              onClick={async () => {
                try {
                  setSavingPayrollCfg(true);
                  await teacherService.saveStaffSettings({ payrollConfig });
                  const sched = await teacherService.getPayrollSchedule().catch(() => null);
                  if (sched?.nextRunDate) {
                    setNextRunInfo({ nextRunDate: sched.nextRunDate, nextTargetMonth: sched.nextTargetMonth });
                  }
                  toast.success('Automated payroll schedule & deduction rules saved.');
                } catch (e: any) {
                  toast.error(e?.message || 'Failed to save payroll rules');
                } finally {
                  setSavingPayrollCfg(false);
                }
              }}
              className="bg-indigo-600 hover:bg-indigo-700 text-white h-10 px-6"
            >
              <Save className="h-4 w-4 mr-2" />
              {savingPayrollCfg ? 'Saving...' : 'Save Payroll Rules'}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
