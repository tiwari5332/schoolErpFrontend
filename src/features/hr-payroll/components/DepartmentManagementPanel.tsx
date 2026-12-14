import React, { useMemo, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Building2, Edit2, Loader2, Plus, Trash2 } from 'lucide-react';
import { useDepartmentsQuery, useDeleteDepartmentMutation, useSaveDepartmentMutation } from '@/api/queries/useAcademicQuery';
import { usePermission } from '@/shared/hooks/usePermission';
import { toast } from '@/components/ui/Toast';
import type { Teacher } from '@/features/teacher-management/constants';

interface DepartmentManagementPanelProps {
  teachers: Teacher[];
}

export function DepartmentManagementPanel({ teachers }: DepartmentManagementPanelProps) {
  const { canAny } = usePermission();
  const canListDepartments = canAny(['academic.view', 'staff.view', 'hr.settings.manage']);
  const canManageDepartments = canAny(['academic.manage', 'staff.update', 'hr.settings.manage']);

  const { departments, isLoading } = useDepartmentsQuery({ enabled: canListDepartments });
  const saveMutation = useSaveDepartmentMutation();
  const deleteMutation = useDeleteDepartmentMutation();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formState, setFormState] = useState({
    name: '',
    code: '',
    category: 'ACADEMIC' as 'ACADEMIC' | 'CO_CURRICULAR' | 'ADMINISTRATIVE',
    description: '',
    hodTeacherId: '',
    hodApprovalRequired: false,
    status: 'ACTIVE' as 'ACTIVE' | 'INACTIVE',
  });

  const teacherNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const t of teachers) {
      map.set(t.id, t.name);
    }
    return map;
  }, [teachers]);

  if (!canListDepartments) {
    return null;
  }

  const openNew = () => {
    setEditingId(null);
    setFormState({
      name: '',
      code: '',
      category: 'ACADEMIC',
      description: '',
      hodTeacherId: '',
      hodApprovalRequired: false,
      status: 'ACTIVE',
    });
    setIsModalOpen(true);
  };

  const openEdit = (dept: any) => {
    setEditingId(dept.id);
    setFormState({
      name: dept.name || '',
      code: dept.code || '',
      category: (dept.category || 'ACADEMIC') as 'ACADEMIC' | 'CO_CURRICULAR' | 'ADMINISTRATIVE',
      description: dept.description || '',
      hodTeacherId: dept.hodTeacherId || dept.hodId || '',
      hodApprovalRequired: Boolean(dept.hodApprovalRequired),
      status: String(dept.status || 'ACTIVE').toUpperCase() === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE',
    });
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState.name.trim()) {
      toast.error('Department name is required.');
      return;
    }
    try {
      await saveMutation.mutateAsync({
        ...(editingId ? { id: editingId } : {}),
        name: formState.name.trim(),
        code: formState.code.trim() || undefined,
        category: formState.category,
        description: formState.description.trim(),
        hodTeacherId: formState.hodTeacherId || null,
        hodApprovalRequired: formState.hodApprovalRequired,
        status: formState.status,
      });
      toast.success(editingId ? 'Department updated.' : 'Department created.');
      setIsModalOpen(false);
    } catch (err: any) {
      toast.error(err?.response?.data?.error?.message || err?.message || 'Failed to save department.');
    }
  };

  const handleDelete = async (id: string, name: string) => {
    try {
      await deleteMutation.mutateAsync(id);
      toast.success(`Deleted department "${name}".`);
    } catch (err: any) {
      toast.error(err?.response?.data?.error?.message || err?.message || 'Failed to delete department.');
    }
  };

  return (
    <Card className="border border-slate-200/80 shadow-sm bg-white rounded-2xl">
      <CardHeader className="pb-4 border-b border-slate-100">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <CardTitle className="text-base font-bold text-slate-900">Departments &amp; Reporting Heads</CardTitle>
              <CardDescription className="text-xs text-slate-500">
                Organize academic &amp; non-teaching departments, assign HODs, and control department leave approval rules.
              </CardDescription>
            </div>
          </div>
          {canManageDepartments && (
            <Button onClick={openNew} size="sm" className="gap-1.5 bg-teal-600 hover:bg-teal-700 text-white text-xs">
              <Plus className="h-4 w-4" />
              Add Department
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="p-0">
        {isLoading ? (
          <div className="py-10 flex items-center justify-center gap-2 text-xs text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin text-teal-600" />
            Loading departments...
          </div>
        ) : departments.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500">
            No departments configured yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-slate-50">
                <TableRow>
                  <TableHead className="pl-6 text-xs">Department</TableHead>
                  <TableHead className="text-xs">Code</TableHead>
                  <TableHead className="text-xs">Category</TableHead>
                  <TableHead className="text-xs">Head of Dept (HOD)</TableHead>
                  <TableHead className="text-xs text-center">Status</TableHead>
                  {canManageDepartments && <TableHead className="text-xs text-right pr-6">Actions</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {departments.map((dept: any) => {
                  const hodId = dept.hodTeacherId || dept.hodId;
                  const hodLabel = dept.hodName || (hodId ? teacherNameById.get(hodId) : '') || '—';
                  const active = String(dept.status || 'ACTIVE').toUpperCase() !== 'INACTIVE';
                  return (
                    <TableRow key={dept.id}>
                      <TableCell className="pl-6">
                        <div className="font-semibold text-xs text-slate-900">{dept.name}</div>
                        {dept.description && (
                          <div className="text-[11px] text-slate-500 truncate max-w-[260px]">{dept.description}</div>
                        )}
                      </TableCell>
                      <TableCell className="text-xs font-mono text-slate-600">{dept.code || '—'}</TableCell>
                      <TableCell className="text-xs">
                        <Badge variant="outline" className="text-[10px] bg-slate-50">
                          {dept.category || 'ACADEMIC'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-slate-700">
                        {hodLabel}
                        {dept.hodApprovalRequired && (
                          <span className="ml-1.5 text-[10px] text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded">
                            HOD Approval
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-center">
                        <Badge
                          variant="outline"
                          className={
                            active
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px]'
                              : 'bg-slate-100 text-slate-500 border-slate-200 text-[10px]'
                          }
                        >
                          {active ? 'ACTIVE' : 'INACTIVE'}
                        </Badge>
                      </TableCell>
                      {canManageDepartments && (
                        <TableCell className="text-right pr-6 space-x-1">
                          <Button variant="outline" size="sm" onClick={() => openEdit(dept)} className="h-7 text-xs gap-1">
                            <Edit2 className="h-3 w-3" /> Edit
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={deleteMutation.isPending}
                            onClick={() => void handleDelete(dept.id, dept.name)}
                            className="h-7 text-xs text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </TableCell>
                      )}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>

      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="sm:max-w-[460px]">
          <DialogHeader>
            <DialogTitle>{editingId ? 'Edit Department' : 'Create Department'}</DialogTitle>
            <DialogDescription>
              Configure departmental metadata and optional HOD approval workflow.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2 space-y-1.5">
                <Label className="text-xs font-semibold">Department Name</Label>
                <Input
                  value={formState.name}
                  onChange={(e) => setFormState((s) => ({ ...s, name: e.target.value }))}
                  placeholder="e.g., Mathematics & Analytics"
                  className="h-9 text-xs"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Code</Label>
                <Input
                  value={formState.code}
                  onChange={(e) => setFormState((s) => ({ ...s, code: e.target.value.toUpperCase() }))}
                  placeholder="MATH"
                  className="h-9 text-xs font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Category</Label>
                <Select
                  value={formState.category}
                  onValueChange={(v) => setFormState((s) => ({ ...s, category: v as any }))}
                >
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ACADEMIC">Academic</SelectItem>
                    <SelectItem value="ADMINISTRATIVE">Administrative</SelectItem>
                    <SelectItem value="CO_CURRICULAR">Co-Curricular / Support</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Status</Label>
                <Select
                  value={formState.status}
                  onValueChange={(v) => setFormState((s) => ({ ...s, status: v as any }))}
                >
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ACTIVE">Active</SelectItem>
                    <SelectItem value="INACTIVE">Inactive</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Head of Department (Optional)</Label>
              <Select
                value={formState.hodTeacherId || 'NONE'}
                onValueChange={(v) => setFormState((s) => ({ ...s, hodTeacherId: v === 'NONE' ? '' : v }))}
              >
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue placeholder="Unassigned" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="NONE">Unassigned</SelectItem>
                  {teachers.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.name} ({(t as any).employeeCode || t.id})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center gap-2">
              <Checkbox
                id="dept-hod-approval"
                checked={formState.hodApprovalRequired}
                onCheckedChange={(c) => setFormState((s) => ({ ...s, hodApprovalRequired: Boolean(c) }))}
              />
              <Label htmlFor="dept-hod-approval" className="text-xs cursor-pointer">
                Require HOD endorsement for departmental staff leaves
              </Label>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Description</Label>
              <Input
                value={formState.description}
                onChange={(e) => setFormState((s) => ({ ...s, description: e.target.value }))}
                placeholder="Responsibilities or scope..."
                className="h-9 text-xs"
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saveMutation.isPending} className="bg-teal-600 hover:bg-teal-700 text-white">
                {saveMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-1.5" /> : null}
                Save Department
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
export default DepartmentManagementPanel;
