import React, { useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Search, Edit2, DollarSign, Calculator, Layers, Plus, Trash2, CheckSquare, History, Loader2
} from "lucide-react";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious
} from "@/components/ui/pagination";
import { Teacher } from '../constants';
import teacherService, {
  getStaffCompensation,
  SalaryComponentItem,
  SalaryTemplateDTO,
} from '@/api/services/teacherService';
import { queryKeys } from '@/api/queryKeys';
import { toast } from '@/components/ui/Toast';
import { SalaryComponentsEditor } from './SalaryComponentsEditor';
import { usePermission } from '@/shared/hooks/usePermission';

interface SalaryStructureTableProps {
  teachers: Teacher[];
}

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount);

export function SalaryStructureTable({ teachers }: SalaryStructureTableProps) {
  const { can, canAny } = usePermission();
  const canViewMatrix = can('staff.view');
  const canEditStaffSalary = canAny(['staff.update', 'hr.settings.manage']);
  const canViewTemplates = canAny(['payroll.view', 'hr.settings.manage']);
  const canManageTemplates = can('hr.settings.manage');

  const queryClient = useQueryClient();
  const [subTab, setSubTab] = useState<'matrix' | 'templates'>(() => (canViewMatrix ? 'matrix' : 'templates'));
  const activeSubTab = subTab === 'matrix' && !canViewMatrix ? 'templates' : subTab === 'templates' && !canViewTemplates ? 'matrix' : subTab;

  // Filter & selection state
  const [searchTerm, setSearchTerm] = useState('');
  const [configFilter, setConfigFilter] = useState<'ALL' | 'CONFIGURED' | 'UNASSIGNED'>('ALL');
  const [selectedStaffIds, setSelectedStaffIds] = useState<string[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 7;

  // Templates state
  const [templates, setTemplates] = useState<SalaryTemplateDTO[]>([]);
  const [hasLoadedTemplates, setHasLoadedTemplates] = useState(false);
  const [manualLoadingTemplates, setManualLoadingTemplates] = useState(false);
  const loadingTemplates = canViewTemplates && (manualLoadingTemplates || !hasLoadedTemplates);
  const [bulkTemplateId, setBulkTemplateId] = useState('');
  const [bulkEffectiveFrom, setBulkEffectiveFrom] = useState(new Date().toISOString().split('T')[0]);
  const [assigningBulk, setAssigningBulk] = useState(false);

  // Per-staff editor modal state
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingTeacher, setEditingTeacher] = useState<Teacher | null>(null);
  const [isSavingStaff, setIsSavingStaff] = useState(false);
  const [staffForm, setStaffForm] = useState<{
    templateId: string | null;
    templateName: string | null;
    payType: 'MONTHLY' | 'CONTRACT' | 'HOURLY';
    effectiveFrom: string;
    baseAmount: number;
    components: SalaryComponentItem[];
  }>({
    templateId: null,
    templateName: null,
    payType: 'MONTHLY',
    effectiveFrom: new Date().toISOString().split('T')[0],
    baseAmount: 0,
    components: [],
  });

  // Template create/edit modal state
  const [isTemplateModalOpen, setIsTemplateModalOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<SalaryTemplateDTO | null>(null);
  const [savingTemplate, setSavingTemplate] = useState(false);
  const [templateForm, setTemplateForm] = useState<{
    name: string;
    description: string;
    payType: 'MONTHLY' | 'CONTRACT' | 'HOURLY';
    baseAmount: number;
    components: SalaryComponentItem[];
  }>({
    name: '',
    description: '',
    payType: 'MONTHLY',
    baseAmount: 30000,
    components: [
      { id: 'cmp_hra', name: 'House Rent Allowance (HRA)', type: 'EARNING', calcType: 'PERCENT_OF_BASIC', value: 40 },
      { id: 'cmp_pf', name: 'Provident Fund (EPF)', type: 'DEDUCTION', calcType: 'PERCENT_OF_BASIC', value: 12 },
    ],
  });

  const loadTemplates = () => {
    if (!canViewTemplates) return;
    setManualLoadingTemplates(true);
    teacherService
      .getSalaryTemplates()
      .then((list) => setTemplates(Array.isArray(list) ? list : []))
      .catch(() => setTemplates([]))
      .finally(() => {
        setHasLoadedTemplates(true);
        setManualLoadingTemplates(false);
      });
  };

  useEffect(() => {
    if (!canViewTemplates) return;
    let cancelled = false;
    teacherService
      .getSalaryTemplates()
      .then((list) => {
        if (!cancelled) setTemplates(Array.isArray(list) ? list : []);
      })
      .catch(() => {
        if (!cancelled) setTemplates([]);
      })
      .finally(() => {
        if (!cancelled) setHasLoadedTemplates(true);
      });
    return () => {
      cancelled = true;
    };
  }, [canViewTemplates]);

  const enrichedStaff = useMemo(() => {
    return teachers.map((t) => ({
      teacher: t,
      comp: getStaffCompensation(t),
    }));
  }, [teachers]);

  const { configuredCount, unassignedCount, totalNetCommitment } = useMemo(() => {
    let configured = 0;
    let totalNet = 0;
    for (const row of enrichedStaff) {
      if (row.comp.isConfigured) {
        configured += 1;
        totalNet += row.comp.netSalary;
      }
    }
    return {
      configuredCount: configured,
      unassignedCount: enrichedStaff.length - configured,
      totalNetCommitment: totalNet,
    };
  }, [enrichedStaff]);

  const filteredRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return enrichedStaff.filter(({ teacher, comp }) => {
      if (configFilter === 'CONFIGURED' && !comp.isConfigured) return false;
      if (configFilter === 'UNASSIGNED' && comp.isConfigured) return false;
      if (!q) return true;
      return (
        teacher.name.toLowerCase().includes(q) ||
        teacher.id.toLowerCase().includes(q) ||
        String((teacher as any).employeeCode || '').toLowerCase().includes(q) ||
        String(teacher.department || '').toLowerCase().includes(q)
      );
    });
  }, [enrichedStaff, configFilter, searchTerm]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / itemsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * itemsPerPage;
  const paginatedRows = useMemo(
    () => filteredRows.slice(startIndex, startIndex + itemsPerPage),
    [filteredRows, startIndex],
  );

  const toggleStaffSelection = (id: string) => {
    setSelectedStaffIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleSelectPage = (checked: boolean) => {
    const pageIds = paginatedRows.map((r) => r.teacher.id);
    if (checked) {
      setSelectedStaffIds((prev) => Array.from(new Set([...prev, ...pageIds])));
    } else {
      setSelectedStaffIds((prev) => prev.filter((id) => !pageIds.includes(id)));
    }
  };

  const handleBulkAssignTemplate = async () => {
    if (!bulkTemplateId || selectedStaffIds.length === 0) return;
    try {
      setAssigningBulk(true);
      const res = await teacherService.assignSalaryTemplate(bulkTemplateId, {
        staffIds: selectedStaffIds,
        effectiveFrom: bulkEffectiveFrom,
      });
      await queryClient.invalidateQueries({ queryKey: queryKeys.teachers.lists() });
      toast.success(`Assigned "${res.templateName}" to ${res.updatedCount} staff member(s).`);
      setSelectedStaffIds([]);
      setBulkTemplateId('');
    } catch (e: any) {
      toast.error(e?.response?.data?.error?.message || e?.message || 'Failed to assign salary template.');
    } finally {
      setAssigningBulk(false);
    }
  };

  const openStaffEditor = (teacher: Teacher) => {
    const comp = getStaffCompensation(teacher);
    setEditingTeacher(teacher);
    setStaffForm({
      templateId: comp.templateId,
      templateName: comp.templateName,
      payType: comp.payType,
      effectiveFrom: comp.effectiveFrom || new Date().toISOString().split('T')[0],
      baseAmount: comp.isConfigured ? comp.basicPay : 0,
      components: comp.isConfigured
        ? comp.components.map((c) => ({
            id: c.id,
            name: c.name,
            type: c.type,
            calcType: c.calcType,
            value: c.value,
          }))
        : [
            { id: 'cmp_hra', name: 'House Rent Allowance (HRA)', type: 'EARNING', calcType: 'PERCENT_OF_BASIC', value: 40 },
            { id: 'cmp_pf', name: 'Provident Fund (EPF)', type: 'DEDUCTION', calcType: 'PERCENT_OF_BASIC', value: 12 },
          ],
    });
    setIsEditModalOpen(true);
  };

  const applyTemplateToStaffForm = (templateId: string) => {
    const tpl = templates.find((t) => t.id === templateId);
    if (!tpl) return;
    setStaffForm((prev) => ({
      ...prev,
      templateId: tpl.id,
      templateName: tpl.name,
      payType: tpl.payType,
      baseAmount: tpl.baseAmount,
      components: tpl.components.map((c) => ({
        id: c.id,
        name: c.name,
        type: c.type,
        calcType: c.calcType,
        value: c.value,
      })),
    }));
  };

  const handleSaveStaffCompensation = async () => {
    if (!editingTeacher) return;
    try {
      setIsSavingStaff(true);
      await teacherService.updateTeacher(editingTeacher.id, {
        salaryTemplate: staffForm.templateName || 'Custom Structure',
        salaryConfig: {
          templateId: staffForm.templateId,
          templateName: staffForm.templateName || 'Custom Structure',
          payType: staffForm.payType,
          effectiveFrom: staffForm.effectiveFrom,
          baseAmount: staffForm.baseAmount,
          components: staffForm.components,
        },
      });
      await queryClient.invalidateQueries({ queryKey: queryKeys.teachers.lists() });
      toast.success(`Salary structure updated for ${editingTeacher.name}.`);
      setIsEditModalOpen(false);
      setEditingTeacher(null);
    } catch (e: any) {
      toast.error(e?.response?.data?.error?.message || e?.message || 'Failed to save salary structure.');
    } finally {
      setIsSavingStaff(false);
    }
  };

  const openNewTemplateModal = () => {
    setEditingTemplate(null);
    setTemplateForm({
      name: '',
      description: '',
      payType: 'MONTHLY',
      baseAmount: 30000,
      components: [
        { id: 'cmp_hra', name: 'House Rent Allowance (HRA)', type: 'EARNING', calcType: 'PERCENT_OF_BASIC', value: 40 },
        { id: 'cmp_pf', name: 'Provident Fund (EPF)', type: 'DEDUCTION', calcType: 'PERCENT_OF_BASIC', value: 12 },
      ],
    });
    setIsTemplateModalOpen(true);
  };

  const openEditTemplateModal = (tpl: SalaryTemplateDTO) => {
    setEditingTemplate(tpl);
    setTemplateForm({
      name: tpl.name,
      description: tpl.description || '',
      payType: tpl.payType,
      baseAmount: tpl.baseAmount,
      components: tpl.components.map((c) => ({
        id: c.id,
        name: c.name,
        type: c.type,
        calcType: c.calcType,
        value: c.value,
      })),
    });
    setIsTemplateModalOpen(true);
  };

  const handleSaveTemplate = async () => {
    if (!templateForm.name.trim()) {
      toast.error('Please enter a template name');
      return;
    }
    try {
      setSavingTemplate(true);
      if (editingTemplate) {
        await teacherService.updateSalaryTemplate(editingTemplate.id, templateForm);
        toast.success('Salary template updated');
      } else {
        await teacherService.createSalaryTemplate(templateForm);
        toast.success('Salary template created');
      }
      setIsTemplateModalOpen(false);
      loadTemplates();
    } catch (e: any) {
      toast.error(e?.response?.data?.error?.message || e?.message || 'Failed to save salary template');
    } finally {
      setSavingTemplate(false);
    }
  };

  const handleDeleteTemplate = async (id: string) => {
    try {
      await teacherService.deleteSalaryTemplate(id);
      toast.success('Salary template removed');
      loadTemplates();
    } catch (e: any) {
      toast.error(e?.message || 'Failed to delete template');
    }
  };

  const editingHistory = editingTeacher ? getStaffCompensation(editingTeacher).history : [];

  return (
    <div className="space-y-6">
      {/* KPI Overview */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="border border-emerald-100 bg-emerald-50/40">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-emerald-700">Configured Compensation</p>
              <p className="text-2xl font-bold text-emerald-950 mt-0.5">
                {configuredCount} / {enrichedStaff.length} Staff
              </p>
            </div>
            <DollarSign className="h-8 w-8 text-emerald-600" />
          </CardContent>
        </Card>
        <Card className="border border-amber-100 bg-amber-50/40">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-amber-700">Pending Setup</p>
              <p className="text-2xl font-bold text-amber-950 mt-0.5">{unassignedCount} Unassigned</p>
            </div>
            <Calculator className="h-8 w-8 text-amber-500" />
          </CardContent>
        </Card>
        <Card className="border border-indigo-100 bg-indigo-50/40">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-indigo-700">Monthly Net Payroll Commitment</p>
              <p className="text-2xl font-bold text-indigo-950 mt-0.5">{formatCurrency(totalNetCommitment)}</p>
            </div>
            <Layers className="h-8 w-8 text-indigo-600" />
          </CardContent>
        </Card>
      </div>

      <Tabs value={activeSubTab} onValueChange={(v) => setSubTab(v as any)}>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <TabsList>
            {canViewMatrix && (
              <TabsTrigger value="matrix" className="text-xs gap-1.5">
                <DollarSign className="h-3.5 w-3.5" />
                Staff Compensation Matrix
              </TabsTrigger>
            )}
            {canViewTemplates && (
              <TabsTrigger value="templates" className="text-xs gap-1.5">
                <Layers className="h-3.5 w-3.5" />
                Pay Grades &amp; Templates ({templates.length})
              </TabsTrigger>
            )}
          </TabsList>

          {activeSubTab === 'templates' && canManageTemplates && (
            <Button onClick={openNewTemplateModal} size="sm" className="gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs">
              <Plus className="h-4 w-4" />
              Create Pay Grade Template
            </Button>
          )}
        </div>

        {/* SUB-TAB 1: STAFF COMPENSATION MATRIX */}
        {canViewMatrix && (
        <TabsContent value="matrix">
          <Card className="border-0 shadow-xl glass-card">
            <CardHeader className="pb-4 border-b border-slate-100 space-y-3">
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
                <div>
                  <CardTitle className="text-lg font-semibold text-slate-800">
                    Per-Staff Salary &amp; Grade Assignment
                  </CardTitle>
                  <CardDescription className="text-xs text-slate-500">
                    Assign reusable school pay templates or customize earnings/deductions per role &amp; contract type
                  </CardDescription>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                    <Input
                      placeholder="Search staff or dept..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="pl-9 h-9 w-52 text-xs"
                    />
                  </div>
                  <Select value={configFilter} onValueChange={(v) => setConfigFilter(v as any)}>
                    <SelectTrigger className="h-9 w-40 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ALL">All Staff</SelectItem>
                      <SelectItem value="CONFIGURED">Configured Only</SelectItem>
                      <SelectItem value="UNASSIGNED">Not Configured</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {canManageTemplates && selectedStaffIds.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-indigo-50 border border-indigo-200">
                  <div className="flex items-center gap-2 text-xs font-semibold text-indigo-900">
                    <CheckSquare className="h-4 w-4 text-indigo-600" />
                    {selectedStaffIds.length} staff member(s) selected
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Select value={bulkTemplateId} onValueChange={setBulkTemplateId}>
                      <SelectTrigger className="h-8 w-56 text-xs bg-white">
                        <SelectValue placeholder="Choose Pay Template..." />
                      </SelectTrigger>
                      <SelectContent>
                        {templates.map((t) => (
                          <SelectItem key={t.id} value={t.id} className="text-xs">
                            {t.name} ({formatCurrency(t.netSalary)} net)
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Input
                      type="date"
                      value={bulkEffectiveFrom}
                      onChange={(e) => setBulkEffectiveFrom(e.target.value)}
                      className="h-8 w-36 text-xs bg-white"
                    />
                    <Button
                      size="sm"
                      disabled={!bulkTemplateId || assigningBulk}
                      onClick={handleBulkAssignTemplate}
                      className="h-8 text-xs bg-indigo-600 hover:bg-indigo-700 text-white"
                    >
                      {assigningBulk ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : null}
                      Apply Template
                    </Button>
                  </div>
                </div>
              )}
            </CardHeader>

            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader className="bg-slate-50">
                    <TableRow className="border-slate-100">
                      {canManageTemplates && (
                        <TableHead className="pl-4 w-10">
                          <Checkbox
                            checked={paginatedRows.length > 0 && paginatedRows.every((r) => selectedStaffIds.includes(r.teacher.id))}
                            onCheckedChange={(c) => toggleSelectPage(Boolean(c))}
                          />
                        </TableHead>
                      )}
                      <TableHead className={canManageTemplates ? "font-medium text-slate-600 text-xs" : "pl-6 font-medium text-slate-600 text-xs"}>Employee</TableHead>
                      <TableHead className="font-medium text-slate-600 text-xs">Pay Grade / Mode</TableHead>
                      <TableHead className="font-medium text-slate-600 text-xs text-right">Base Pay</TableHead>
                      <TableHead className="font-medium text-slate-600 text-xs text-right">Allowances</TableHead>
                      <TableHead className="font-medium text-slate-600 text-xs text-right">Deductions</TableHead>
                      <TableHead className="font-medium text-slate-600 text-xs text-right">Net Salary</TableHead>
                      <TableHead className="font-medium text-slate-600 text-xs text-right pr-6">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paginatedRows.map(({ teacher, comp }) => (
                      <TableRow key={teacher.id} className="border-slate-100 hover:bg-slate-50/50 transition-colors">
                        {canManageTemplates && (
                          <TableCell className="pl-4">
                            <Checkbox
                              checked={selectedStaffIds.includes(teacher.id)}
                              onCheckedChange={() => toggleStaffSelection(teacher.id)}
                            />
                          </TableCell>
                        )}
                        <TableCell className={canManageTemplates ? '' : 'pl-6'}>
                          <div className="flex items-center gap-3">
                            <Avatar className="h-8 w-8 ring-1 ring-slate-200">
                              <AvatarImage src={teacher.avatar} />
                              <AvatarFallback className="bg-emerald-50 text-emerald-700 font-medium text-xs">
                                {(teacher.name || 'S').split(' ').filter(Boolean).map((n) => n[0]).join('').slice(0, 2).toUpperCase()}
                              </AvatarFallback>
                            </Avatar>
                            <div>
                              <div className="font-medium text-xs text-slate-900">{teacher.name}</div>
                              <div className="text-[11px] text-slate-500">
                                {(teacher as any).employeeCode || teacher.id} • {teacher.department || 'General'}
                              </div>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          {comp.isConfigured ? (
                            <div className="space-y-1">
                              <div className="text-xs font-medium text-slate-800">{comp.templateName || 'Custom Structure'}</div>
                              <div className="flex items-center gap-1.5">
                                <Badge variant="outline" className="text-[10px] bg-slate-50">{comp.payType}</Badge>
                                {comp.effectiveFrom && (
                                  <span className="text-[10px] text-slate-400">w.e.f {comp.effectiveFrom}</span>
                                )}
                              </div>
                            </div>
                          ) : (
                            <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200 text-[10px]">
                              Not Configured
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-right font-medium text-xs text-slate-700">
                          {comp.isConfigured ? formatCurrency(comp.basicPay) : '—'}
                        </TableCell>
                        <TableCell className="text-right text-xs">
                          {comp.isConfigured ? (
                            <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200 font-normal text-[11px]">
                              + {formatCurrency(comp.totalAllowances)}
                            </Badge>
                          ) : '—'}
                        </TableCell>
                        <TableCell className="text-right text-xs">
                          {comp.isConfigured ? (
                            <Badge variant="outline" className="bg-rose-50 text-rose-700 border-rose-200 font-normal text-[11px]">
                              - {formatCurrency(comp.totalDeductions)}
                            </Badge>
                          ) : '—'}
                        </TableCell>
                        <TableCell className="text-right font-bold text-slate-900 text-sm">
                          {comp.isConfigured ? formatCurrency(comp.netSalary) : <span className="text-xs text-slate-400 font-normal">Pending</span>}
                        </TableCell>
                        <TableCell className="text-right pr-6">
                          {canEditStaffSalary ? (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => openStaffEditor(teacher)}
                              className="h-7 px-2.5 text-xs text-indigo-600 border-indigo-200 hover:bg-indigo-50"
                            >
                              <Edit2 className="h-3.5 w-3.5 mr-1" />
                              Configure
                            </Button>
                          ) : (
                            <span className="text-[11px] text-slate-400">Read only</span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>

                {filteredRows.length === 0 && (
                  <div className="p-10 text-center text-slate-400 text-xs">
                    No staff records match the selected filter.
                  </div>
                )}
              </div>

              {filteredRows.length > 0 && (
                <div className="py-3 border-t border-slate-100 flex items-center justify-between px-6">
                  <div className="text-xs text-slate-500">
                    Showing {startIndex + 1} to {Math.min(startIndex + itemsPerPage, filteredRows.length)} of {filteredRows.length} entries
                  </div>
                  <Pagination className="w-auto mx-0">
                    <PaginationContent>
                      <PaginationItem>
                        <PaginationPrevious
                          onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                          className={safePage === 1 ? "pointer-events-none opacity-50 text-xs" : "cursor-pointer text-xs"}
                        />
                      </PaginationItem>
                      {Array.from({ length: totalPages }).map((_, idx) => (
                        <PaginationItem key={idx}>
                          <PaginationLink
                            onClick={() => setCurrentPage(idx + 1)}
                            isActive={safePage === idx + 1}
                            className="cursor-pointer text-xs h-8 w-8"
                          >
                            {idx + 1}
                          </PaginationLink>
                        </PaginationItem>
                      ))}
                      <PaginationItem>
                        <PaginationNext
                          onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
                          className={safePage === totalPages ? "pointer-events-none opacity-50 text-xs" : "cursor-pointer text-xs"}
                        />
                      </PaginationItem>
                    </PaginationContent>
                  </Pagination>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
        )}

        {/* SUB-TAB 2: PAY GRADES & TEMPLATES */}
        {canViewTemplates && (
        <TabsContent value="templates">
          {loadingTemplates ? (
            <div className="py-12 flex items-center justify-center gap-2 text-xs text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin text-indigo-600" /> Loading salary templates...
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {templates.map((tpl) => (
                <Card key={tpl.id} className="border border-slate-200/80 shadow-sm hover:shadow-md transition-shadow">
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <CardTitle className="text-base font-bold text-slate-900">{tpl.name}</CardTitle>
                        <CardDescription className="text-xs mt-0.5">{tpl.description || 'Reusable school pay structure'}</CardDescription>
                      </div>
                      <Badge variant="outline" className="text-[10px] bg-indigo-50 text-indigo-700 border-indigo-200">
                        {tpl.payType}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-100 text-xs">
                      <div>
                        <span className="text-slate-500 block text-[11px]">Base Pay</span>
                        <span className="font-bold text-slate-900">{formatCurrency(tpl.baseAmount)}</span>
                      </div>
                      <div>
                        <span className="text-slate-500 block text-[11px]">Gross</span>
                        <span className="font-bold text-slate-900">{formatCurrency(tpl.grossSalary)}</span>
                      </div>
                      <div className="text-right">
                        <span className="text-slate-500 block text-[11px]">Net Pay</span>
                        <span className="font-bold text-emerald-700">{formatCurrency(tpl.netSalary)}</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {tpl.components.map((c) => (
                        <Badge
                          key={c.id}
                          variant="outline"
                          className={
                            c.type === 'DEDUCTION'
                              ? 'text-[10px] bg-rose-50/70 text-rose-700 border-rose-200'
                              : 'text-[10px] bg-emerald-50/70 text-emerald-700 border-emerald-200'
                          }
                        >
                          {c.name}: {c.calcType === 'PERCENT_OF_BASIC' ? `${c.value}% Basic` : formatCurrency(c.value)}
                        </Badge>
                      ))}
                    </div>

                    {canManageTemplates && (
                      <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                        <Button variant="outline" size="sm" onClick={() => openEditTemplateModal(tpl)} className="h-7 text-xs gap-1">
                          <Edit2 className="h-3.5 w-3.5" /> Edit
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => void handleDeleteTemplate(tpl.id)}
                          className="h-7 text-xs text-rose-600 hover:bg-rose-50 gap-1"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Delete
                        </Button>
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
        )}
      </Tabs>

      {/* PER-STAFF SALARY CONFIGURATION MODAL */}
      <Dialog open={isEditModalOpen} onOpenChange={setIsEditModalOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-slate-900">
              Configure Staff Compensation
            </DialogTitle>
            <DialogDescription className="text-xs">
              {editingTeacher?.name} ({(editingTeacher as any)?.employeeCode || editingTeacher?.id}) • {editingTeacher?.department}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            {/* Quick Load From Template */}
            <div className="p-3 rounded-xl bg-indigo-50/60 border border-indigo-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <Label className="text-xs font-semibold text-indigo-950">Quick-Fill from Pay Template</Label>
                <p className="text-[11px] text-indigo-700">Apply a school grade preset, then adjust individual allowances below.</p>
              </div>
              <Select
                value={staffForm.templateId || ''}
                onValueChange={(v) => applyTemplateToStaffForm(v)}
              >
                <SelectTrigger className="h-8 w-full sm:w-64 text-xs bg-white">
                  <SelectValue placeholder="Choose template..." />
                </SelectTrigger>
                <SelectContent>
                  {templates.map((t) => (
                    <SelectItem key={t.id} value={t.id} className="text-xs">
                      {t.name} ({formatCurrency(t.netSalary)})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Pay Mode</Label>
                <Select
                  value={staffForm.payType}
                  onValueChange={(v) => setStaffForm((s) => ({ ...s, payType: v as any }))}
                >
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="MONTHLY">Monthly Salaried</SelectItem>
                    <SelectItem value="CONTRACT">Fixed Contract</SelectItem>
                    <SelectItem value="HOURLY">Visiting / Hourly</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Base / Basic Pay (₹)</Label>
                <Input
                  type="number"
                  min={0}
                  value={staffForm.baseAmount}
                  onChange={(e) => setStaffForm((s) => ({ ...s, baseAmount: e.target.value === '' ? 0 : Number(e.target.value) }))}
                  className="h-9 text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Effective From</Label>
                <Input
                  type="date"
                  value={staffForm.effectiveFrom}
                  onChange={(e) => setStaffForm((s) => ({ ...s, effectiveFrom: e.target.value }))}
                  className="h-9 text-xs"
                />
              </div>
            </div>

            <SalaryComponentsEditor
              baseAmount={staffForm.baseAmount}
              components={staffForm.components}
              onChange={(components) => setStaffForm((s) => ({ ...s, components }))}
            />

            {editingHistory.length > 0 && (
              <div className="pt-2 border-t border-slate-100 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                  <History className="h-3.5 w-3.5" /> Revision History
                </div>
                <div className="max-h-28 overflow-y-auto space-y-1.5">
                  {editingHistory.map((h, i) => (
                    <div key={i} className="flex items-center justify-between text-[11px] px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-100">
                      <span className="font-medium text-slate-700">{h.templateName} ({h.payType}) • w.e.f {h.effectiveFrom}</span>
                      <span className="font-bold text-slate-900">{formatCurrency(h.netSalary)} net</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsEditModalOpen(false)}>Cancel</Button>
            <Button onClick={handleSaveStaffCompensation} disabled={isSavingStaff} className="bg-emerald-600 hover:bg-emerald-700 text-white">
              {isSavingStaff ? 'Saving...' : 'Save Compensation'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* CREATE / EDIT SALARY TEMPLATE MODAL */}
      <Dialog open={isTemplateModalOpen} onOpenChange={setIsTemplateModalOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingTemplate ? 'Edit Pay Grade Template' : 'Create Pay Grade Template'}</DialogTitle>
            <DialogDescription className="text-xs">
              Define standard earnings &amp; deductions formulas reusable across multiple staff members.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1.5 sm:col-span-2">
                <Label className="text-xs font-semibold">Template / Grade Name</Label>
                <Input
                  placeholder="e.g., Senior Faculty Scale (PGT)"
                  value={templateForm.name}
                  onChange={(e) => setTemplateForm((f) => ({ ...f, name: e.target.value }))}
                  className="h-9 text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Pay Mode</Label>
                <Select
                  value={templateForm.payType}
                  onValueChange={(v) => setTemplateForm((f) => ({ ...f, payType: v as any }))}
                >
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="MONTHLY">Monthly Salaried</SelectItem>
                    <SelectItem value="CONTRACT">Fixed Contract</SelectItem>
                    <SelectItem value="HOURLY">Visiting / Hourly</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label className="text-xs font-semibold">Description</Label>
                <Input
                  placeholder="Optional role applicability description"
                  value={templateForm.description}
                  onChange={(e) => setTemplateForm((f) => ({ ...f, description: e.target.value }))}
                  className="h-9 text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Default Basic / Base (₹)</Label>
                <Input
                  type="number"
                  min={0}
                  value={templateForm.baseAmount}
                  onChange={(e) => setTemplateForm((f) => ({ ...f, baseAmount: e.target.value === '' ? 0 : Number(e.target.value) }))}
                  className="h-9 text-xs"
                />
              </div>
            </div>

            <SalaryComponentsEditor
              baseAmount={templateForm.baseAmount}
              components={templateForm.components}
              onChange={(components) => setTemplateForm((f) => ({ ...f, components }))}
            />
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsTemplateModalOpen(false)}>Cancel</Button>
            <Button onClick={handleSaveTemplate} disabled={savingTemplate} className="bg-indigo-600 hover:bg-indigo-700 text-white">
              {savingTemplate ? 'Saving...' : editingTemplate ? 'Update Template' : 'Create Template'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
export default SalaryStructureTable;
