import React, { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Layers, Plus, Edit2, Trash2, Users, Loader2 } from "lucide-react";
import { Teacher } from '../constants';
import teacherService, { LeaveTemplateDTO, LeaveTemplateQuotaDTO } from '@/api/services/teacherService';
import { queryKeys } from '@/api/queryKeys';
import { toast } from '@/components/ui/Toast';
import { usePermission } from '@/shared/hooks/usePermission';

interface LeaveTemplatesPanelProps {
  teachers: Teacher[];
}

const DEFAULT_QUOTA_ROWS: LeaveTemplateQuotaDTO[] = [
  { type: 'CASUAL', label: 'Casual Leave (CL)', daysPerYear: 12, carryForward: false },
  { type: 'SICK', label: 'Sick Leave (SL)', daysPerYear: 10, carryForward: true },
  { type: 'EARNED', label: 'Earned Leave (EL)', daysPerYear: 15, carryForward: true },
];

export function LeaveTemplatesPanel({ teachers }: LeaveTemplatesPanelProps) {
  const { can, canAny } = usePermission();
  const canListTemplates = canAny(['hr.settings.manage', 'leave.approve', 'staff.view']);
  const canManageTemplates = can('hr.settings.manage');
  const canAssignTemplates = canAny(['hr.settings.manage', 'staff.update']);

  const queryClient = useQueryClient();
  const [templates, setTemplates] = useState<LeaveTemplateDTO[]>([]);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [manualLoading, setManualLoading] = useState(false);
  const loading = canListTemplates && (manualLoading || !hasLoaded);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editing, setEditing] = useState<LeaveTemplateDTO | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<{
    name: string;
    description: string;
    convertExcessToLop: boolean;
    quotas: LeaveTemplateQuotaDTO[];
  }>({
    name: '',
    description: '',
    convertExcessToLop: true,
    quotas: DEFAULT_QUOTA_ROWS,
  });

  // Bulk assign modal state
  const [assigningTemplate, setAssigningTemplate] = useState<LeaveTemplateDTO | null>(null);
  const [selectedStaffIds, setSelectedStaffIds] = useState<string[]>([]);
  const [assigning, setAssigning] = useState(false);

  const loadTemplates = () => {
    if (!canListTemplates) return;
    setManualLoading(true);
    teacherService
      .getLeaveTemplates()
      .then((list) => setTemplates(Array.isArray(list) ? list : []))
      .catch(() => setTemplates([]))
      .finally(() => {
        setHasLoaded(true);
        setManualLoading(false);
      });
  };

  useEffect(() => {
    if (!canListTemplates) return;
    let cancelled = false;
    teacherService
      .getLeaveTemplates()
      .then((list) => {
        if (!cancelled) setTemplates(Array.isArray(list) ? list : []);
      })
      .catch(() => {
        if (!cancelled) setTemplates([]);
      })
      .finally(() => {
        if (!cancelled) setHasLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, [canListTemplates]);

  const openNew = () => {
    setEditing(null);
    setForm({
      name: '',
      description: '',
      convertExcessToLop: true,
      quotas: DEFAULT_QUOTA_ROWS.map((q) => ({ ...q })),
    });
    setIsModalOpen(true);
  };

  const openEdit = (tpl: LeaveTemplateDTO) => {
    setEditing(tpl);
    setForm({
      name: tpl.name,
      description: tpl.description || '',
      convertExcessToLop: tpl.convertExcessToLop,
      quotas: tpl.quotas.map((q) => ({ ...q })),
    });
    setIsModalOpen(true);
  };

  const handleSave = async () => {
    if (!form.name.trim()) {
      toast.error('Please enter a leave template name');
      return;
    }
    try {
      setSaving(true);
      if (editing) {
        await teacherService.updateLeaveTemplate(editing.id, form);
        toast.success('Leave template updated');
      } else {
        await teacherService.createLeaveTemplate(form);
        toast.success('Leave template created');
      }
      setIsModalOpen(false);
      loadTemplates();
    } catch (e: any) {
      toast.error(e?.response?.data?.error?.message || e?.message || 'Failed to save leave template');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await teacherService.deleteLeaveTemplate(id);
      toast.success('Leave template deleted');
      loadTemplates();
    } catch (e: any) {
      toast.error(e?.message || 'Failed to delete leave template');
    }
  };

  const handleAssignSubmit = async () => {
    if (!assigningTemplate || selectedStaffIds.length === 0) return;
    try {
      setAssigning(true);
      const res = await teacherService.assignLeaveTemplate(assigningTemplate.id, { staffIds: selectedStaffIds });
      await queryClient.invalidateQueries({ queryKey: queryKeys.teachers.lists() });
      toast.success(`Assigned "${res.templateName}" to ${res.updatedCount} staff member(s).`);
      setAssigningTemplate(null);
      setSelectedStaffIds([]);
    } catch (e: any) {
      toast.error(e?.message || 'Failed to assign leave template');
    } finally {
      setAssigning(false);
    }
  };

  const updateQuota = (idx: number, patch: Partial<LeaveTemplateQuotaDTO>) => {
    setForm((prev) => ({
      ...prev,
      quotas: prev.quotas.map((q, i) => (i === idx ? { ...q, ...patch } : q)),
    }));
  };

  const addQuotaRow = () => {
    setForm((prev) => ({
      ...prev,
      quotas: [
        ...prev.quotas,
        { type: 'OTHER', label: 'Maternity / Special Leave', daysPerYear: 10, carryForward: false },
      ],
    }));
  };

  const removeQuotaRow = (idx: number) => {
    setForm((prev) => ({
      ...prev,
      quotas: prev.quotas.filter((_, i) => i !== idx),
    }));
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-slate-900">School Leave Templates &amp; Annual Policies</h3>
          <p className="text-xs text-slate-500">
            Configure annual Casual/Sick/Earned quotas per staff category and automatically convert quota excess into LOP during payroll
          </p>
        </div>
        {canManageTemplates && (
          <Button onClick={openNew} size="sm" className="gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs">
            <Plus className="h-4 w-4" />
            Create Leave Template
          </Button>
        )}
      </div>

      {loading ? (
        <div className="py-12 flex items-center justify-center gap-2 text-xs text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
          Loading leave templates...
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {templates.map((tpl) => {
            const assignedCount = teachers.filter(
              (t) =>
                (t as any).leaveTemplateId === tpl.id ||
                String((t as any).leaveTemplate || '').toLowerCase() === tpl.name.toLowerCase(),
            ).length;

            return (
              <Card key={tpl.id} className="border border-slate-200/80 shadow-sm hover:shadow-md transition-shadow">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
                        <Layers className="h-4 w-4 text-indigo-600" />
                        {tpl.name}
                      </CardTitle>
                      <CardDescription className="text-xs mt-0.5">{tpl.description || 'Annual staff leave allocation policy'}</CardDescription>
                    </div>
                    <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200 text-xs">
                      {tpl.totalAnnualDays} Days / Yr
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex flex-wrap gap-1.5">
                    {tpl.quotas.map((q, idx) => (
                      <Badge key={`${q.type}-${idx}`} variant="outline" className="text-[11px] bg-slate-50 text-slate-700">
                        {q.label || q.type}: <strong className="ml-1">{q.daysPerYear}d</strong>
                        {q.carryForward ? ' (CF)' : ''}
                      </Badge>
                    ))}
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
                    <span>
                      Payroll LOP Rule: <strong>{tpl.convertExcessToLop ? 'Convert Excess to LOP' : 'Paid Allowance Only'}</strong>
                    </span>
                    <span className="font-medium text-indigo-700">{assignedCount} staff assigned</span>
                  </div>

                  {(canAssignTemplates || canManageTemplates) && (
                    <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                      {canAssignTemplates && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setAssigningTemplate(tpl);
                            setSelectedStaffIds([]);
                          }}
                          className="h-7 text-xs gap-1 text-indigo-600 border-indigo-200 hover:bg-indigo-50"
                        >
                          <Users className="h-3.5 w-3.5" /> Assign Staff
                        </Button>
                      )}
                      {canManageTemplates && (
                        <>
                          <Button variant="outline" size="sm" onClick={() => openEdit(tpl)} className="h-7 text-xs gap-1">
                            <Edit2 className="h-3.5 w-3.5" /> Edit
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => void handleDelete(tpl.id)}
                            className="h-7 text-xs text-rose-600 hover:bg-rose-50 gap-1"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create / Edit Leave Template Modal */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Leave Template' : 'Create Leave Template'}</DialogTitle>
            <DialogDescription className="text-xs">
              Define annual paid leave quotas and automatic LOP overflow rules for a staff policy group.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Template Name</Label>
              <Input
                placeholder="e.g., Full-Time Teaching Faculty"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                className="h-9 text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Description</Label>
              <Input
                placeholder="Applicable to confirmed permanent teachers..."
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                className="h-9 text-xs"
              />
            </div>

            <div className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200">
              <Checkbox
                id="excessLop"
                checked={form.convertExcessToLop}
                onCheckedChange={(c) => setForm((f) => ({ ...f, convertExcessToLop: Boolean(c) }))}
              />
              <div>
                <Label htmlFor="excessLop" className="text-xs font-semibold cursor-pointer">
                  Convert Excess Leaves Beyond Quota to LOP
                </Label>
                <p className="text-[11px] text-slate-500">
                  When staff exceed their annual Casual/Sick/Earned quota, excess approved days are deducted as Loss of Pay in payroll.
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-bold uppercase tracking-wider text-slate-700">Leave Type Quotas</Label>
                <Button type="button" variant="outline" size="sm" onClick={addQuotaRow} className="h-7 px-2.5 text-[11px] gap-1">
                  <Plus className="h-3 w-3" /> Add Leave Type
                </Button>
              </div>
              {form.quotas.map((q, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center p-2 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="col-span-3">
                    <Select value={q.type} onValueChange={(v) => updateQuota(idx, { type: v as any })}>
                      <SelectTrigger className="h-8 text-[11px] bg-white">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {['CASUAL', 'SICK', 'EARNED', 'MATERNITY', 'UNPAID', 'OTHER'].map((t) => (
                          <SelectItem key={t} value={t}>{t}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="col-span-4">
                    <Input
                      value={q.label}
                      placeholder="Label"
                      onChange={(e) => updateQuota(idx, { label: e.target.value })}
                      className="h-8 text-xs bg-white"
                    />
                  </div>
                  <div className="col-span-2">
                    <Input
                      type="number"
                      min={0}
                      max={365}
                      value={q.daysPerYear}
                      onChange={(e) => updateQuota(idx, { daysPerYear: Number(e.target.value || 0) })}
                      className="h-8 text-xs bg-white text-right"
                    />
                  </div>
                  <div className="col-span-2 flex items-center gap-1 text-[11px]">
                    <Checkbox
                      checked={q.carryForward}
                      onCheckedChange={(c) => updateQuota(idx, { carryForward: Boolean(c) })}
                    />
                    <span>CF</span>
                  </div>
                  <div className="col-span-1 flex justify-end">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => removeQuotaRow(idx)}
                      className="h-7 w-7 text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsModalOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving} className="bg-indigo-600 hover:bg-indigo-700 text-white">
              {saving ? 'Saving...' : editing ? 'Update Template' : 'Create Template'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Assign Leave Template to Staff Modal */}
      <Dialog open={Boolean(assigningTemplate)} onOpenChange={(o) => !o && setAssigningTemplate(null)}>
        <DialogContent className="max-w-md max-h-[85vh] flex flex-col">
          <DialogHeader>
            <DialogTitle>Assign Leave Policy</DialogTitle>
            <DialogDescription className="text-xs">
              Select staff members to assign &ldquo;{assigningTemplate?.name}&rdquo; ({assigningTemplate?.totalAnnualDays} days/yr).
            </DialogDescription>
          </DialogHeader>
          <div className="overflow-y-auto space-y-2 py-2 flex-1 max-h-72">
            {teachers.map((t) => {
              const checked = selectedStaffIds.includes(t.id);
              return (
                <label
                  key={t.id}
                  className="flex items-center justify-between p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer text-xs"
                >
                  <div className="flex items-center gap-2.5">
                    <Checkbox
                      checked={checked}
                      onCheckedChange={(c) =>
                        setSelectedStaffIds((prev) => (c ? [...prev, t.id] : prev.filter((x) => x !== t.id)))
                      }
                    />
                    <div>
                      <div className="font-semibold text-slate-900">{t.name}</div>
                      <div className="text-[11px] text-slate-500">{t.department} • Current: {(t as any).leaveTemplate || 'Default'}</div>
                    </div>
                  </div>
                </label>
              );
            })}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAssigningTemplate(null)}>Cancel</Button>
            <Button
              disabled={assigning || selectedStaffIds.length === 0}
              onClick={handleAssignSubmit}
              className="bg-indigo-600 hover:bg-indigo-700 text-white"
            >
              {assigning ? 'Assigning...' : `Assign to ${selectedStaffIds.length} Staff`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
export default LeaveTemplatesPanel;
