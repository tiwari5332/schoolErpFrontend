import React, { useEffect, useMemo, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Lock, Layers, Plus, X, Sparkles, Receipt, IndianRupee, Save, Loader2 } from 'lucide-react';
import feeService, {
  FeeCategoryDTO,
  FeeTemplateHeadDTO,
  StudentFeePlanDTO,
} from '@/api/services/feeService';
import { FeePaymentForm } from '@/features/fee-management/Components/FeePaymentForm';
import { FeeRecord } from '@/features/fee-management/Constants';
import { usePermission } from '@/shared/hooks/usePermission';
import { toast } from '@/components/ui/Toast';

interface StudentFeeStructureTabProps {
  student: any;
  feeLines: any[];
  recentPayments: any[];
  feeSummary?: { totalDue?: number; totalPaid?: number };
  onRefresh: () => void;
}

export function StudentFeeStructureTab({
  student,
  feeLines = [],
  recentPayments = [],
  feeSummary,
  onRefresh,
}: StudentFeeStructureTabProps) {
  const { can } = usePermission();
  const isAdminUser = can('fees.manage');
  const canCollectFees = can('fees.collect');

  const [isLoading, setIsLoading] = useState(true);
  const [isSavingPlan, setIsSavingPlan] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);

  const [templates, setTemplates] = useState<any[]>([]);
  const [categories, setCategories] = useState<FeeCategoryDTO[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('CUSTOM');
  const [templateName, setTemplateName] = useState<string>('Custom Fee Structure');
  const [frequency, setFrequency] = useState<'MONTHLY' | 'QUARTERLY' | 'ANNUALLY' | 'ONE_TIME'>('MONTHLY');
  const [heads, setHeads] = useState<FeeTemplateHeadDTO[]>([]);
  const [discountType, setDiscountType] = useState<'NONE' | 'PERCENT' | 'FIXED'>('NONE');
  const [discountValue, setDiscountValue] = useState<string>('0');
  const [discountReason, setDiscountReason] = useState<string>('');
  const [planMeta, setPlanMeta] = useState<StudentFeePlanDTO | null>(null);

  // Invoice generation inputs
  const [schoolFeeDueDay, setSchoolFeeDueDay] = useState<number>(10);
  const [schoolFeeDueSchedule, setSchoolFeeDueSchedule] = useState<string>('10th of every month');
  const [billPeriod, setBillPeriod] = useState<string>(() => new Date().toISOString().slice(0, 7));
  const billDueDate = /^\d{4}-\d{2}$/.test(billPeriod)
    ? `${billPeriod}-${String(schoolFeeDueDay).padStart(2, '0')}`
    : `${new Date().toISOString().slice(0, 7)}-10`;

  // Collect modal
  const [isPayOpen, setIsPayOpen] = useState(false);

  useEffect(() => {
    if (!student?.id) return;
    let cancelled = false;
    Promise.all([
      feeService.getStudentFeeTemplate(student.id),
      feeService.getCategories(),
    ])
      .then(([tplData, cats]) => {
        if (cancelled) return;
        setCategories(cats);
        setTemplates(tplData?.availableTemplates || []);
        const dueDay = Number((tplData as any)?.schoolFeeDueDay);
        if (Number.isFinite(dueDay) && dueDay >= 1 && dueDay <= 28) {
          setSchoolFeeDueDay(Math.trunc(dueDay));
        }
        if ((tplData as any)?.schoolFeeDueSchedule) {
          setSchoolFeeDueSchedule((tplData as any).schoolFeeDueSchedule);
        }
        const plan = tplData?.plan;
        if (plan) {
          setPlanMeta(plan);
          setSelectedTemplateId(plan.templateId || 'CUSTOM');
          setTemplateName(plan.templateName || 'Custom Fee Structure');
          setFrequency((plan.frequency as any) || 'MONTHLY');
          setHeads(Array.isArray(plan.heads) ? plan.heads : []);
          setDiscountType((plan.discountType as any) || 'NONE');
          setDiscountValue(String(plan.discountValue || 0));
          setDiscountReason(plan.discountReason || '');
        }
      })
      .catch(() => {
        if (!cancelled) setTemplates([]);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [student?.id]);

  const handleSelectTemplate = (tplId: string) => {
    setSelectedTemplateId(tplId);
    if (tplId === 'CUSTOM') {
      setTemplateName('Custom Fee Structure');
      return;
    }
    const found = templates.find((t) => t.id === tplId);
    if (found) {
      setTemplateName(found.name);
      setFrequency(found.frequency || 'MONTHLY');
      setHeads(Array.isArray(found.heads) ? found.heads.map((h: any) => ({ ...h })) : []);
    }
  };

  const calculatedSummary = useMemo(() => {
    const fixedBase = heads
      .filter((h) => (h.calculationType || 'FIXED') === 'FIXED')
      .reduce((s, h) => s + Number(h.amount || 0), 0);
    const resolvedHeads = heads.map((h) => ({
      ...h,
      resolvedAmount:
        h.calculationType === 'PERCENT_OF_BASE' && h.percentage !== undefined
          ? Math.round((fixedBase * Number(h.percentage || 0)) / 100)
          : Number(h.amount || 0),
    }));
    const gross = resolvedHeads.reduce((s, h) => s + h.resolvedAmount, 0);
    const discountableGross = resolvedHeads
      .filter((h) => h.isDiscountable !== false)
      .reduce((s, h) => s + h.resolvedAmount, 0);
    const rawVal = Math.max(0, Number(discountValue) || 0);
    let discountAmount = 0;
    if (discountType === 'PERCENT') {
      discountAmount = Math.round(((discountableGross || gross) * Math.min(100, rawVal)) / 100);
    } else if (discountType === 'FIXED') {
      discountAmount = Math.min(gross, rawVal);
    }
    const net = Math.max(0, gross - discountAmount);
    return { gross, discountAmount, net };
  }, [heads, discountType, discountValue]);

  const handleSaveStudentPlan = async () => {
    if (!isAdminUser) {
      toast.error('Only Administrators can modify student fee templates.');
      return;
    }
    if (heads.length === 0) {
      toast.error('Add at least one fee head before saving.');
      return;
    }
    try {
      setIsSavingPlan(true);
      const res = await feeService.assignStudentFeeTemplate(student.id, {
        templateId: selectedTemplateId === 'CUSTOM' ? null : selectedTemplateId,
        templateName,
        frequency,
        heads,
        discountType,
        discountValue: Number(discountValue || 0),
        discountReason: discountReason.trim() || undefined,
      });
      setPlanMeta(res.plan);
      toast.success('Student fee structure & discount saved.');
      onRefresh();
    } catch (e: any) {
      toast.error(e?.response?.data?.error?.message || 'Failed to save fee structure.');
    } finally {
      setIsSavingPlan(false);
    }
  };

  const handleGenerateInvoices = async () => {
    try {
      setIsGenerating(true);
      const res = await feeService.generateStudentFeesFromTemplate(student.id, {
        period: billPeriod,
        dueDate: billDueDate,
        templateId: selectedTemplateId !== 'CUSTOM' ? selectedTemplateId : undefined,
      });
      toast.success(
        `Generated ${res?.linesCreated || 0} fee line(s) • Net Billed: ₹${Number(res?.netBilled || 0).toLocaleString()}`,
      );
      onRefresh();
    } catch (e: any) {
      toast.error(e?.response?.data?.error?.message || e?.message || 'Failed to generate fee lines.');
    } finally {
      setIsGenerating(false);
    }
  };

  const feeRecordForCollect: FeeRecord = {
    id: student.id,
    studentId: student.id,
    studentName: student.name || student.fullName,
    className: `${student.grade || student.className} - ${student.class || student.sectionName}`,
    totalAmount: Number(feeSummary?.totalPaid || 0) + Number(feeSummary?.totalDue || 0),
    amountPaid: Number(feeSummary?.totalPaid || 0),
    balance: Number(feeSummary?.totalDue || 0),
    status: Number(feeSummary?.totalDue || 0) <= 0 ? 'Paid' : 'Pending',
    dueDate: new Date().toISOString().split('T')[0],
    avatar: student.avatar || student.photoUrl || '',
    breakdown: { tuition: Number(feeSummary?.totalDue || 0), transport: 0, library: 0, exam: 0, lateFee: 0, discount: 0 },
    transactions: [],
  };

  const handleCollectSave = async (updatedRecord: any) => {
    try {
      const latestTrx = updatedRecord.transactions?.[updatedRecord.transactions.length - 1];
      const deltaPaid = Math.max(0, Number(updatedRecord.amountPaid || 0) - Number(feeSummary?.totalPaid || 0));
      const disc = Math.max(0, Number(updatedRecord.collectDiscount || 0));
      const late = Math.max(0, Number(updatedRecord.collectLateFee || 0));
      await feeService.collectFee({
        studentId: student.id,
        amount: deltaPaid,
        discountAmount: disc,
        discountReason: updatedRecord.discountReason,
        lateFee: late,
        mode: latestTrx?.method || 'CASH',
        reference: latestTrx?.remarks,
      });
      toast.success('Fee collection updated in student ledger.');
      setIsPayOpen(false);
      onRefresh();
    } catch (e: any) {
      toast.error(e?.response?.data?.error?.message || 'Collection failed.');
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Assigned Fee Structure & Template Discount */}
      <Card className="border-0 shadow-xl glass-card">
        <CardHeader className="pb-3 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Layers className="h-4 w-4 text-indigo-600" /> Student Fee Structure &amp; Template Discount
            </CardTitle>
            <CardDescription className="text-xs">
              Configure the student&apos;s fee template, custom heads, and concession before generating invoices
            </CardDescription>
          </div>
          {!isAdminUser ? (
            <Badge variant="outline" className="bg-amber-50 text-amber-800 border-amber-200 gap-1.5 text-xs">
              <Lock className="h-3 w-3" /> Locked (Admin Only Change)
            </Badge>
          ) : (
            <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200 text-xs">
              {planMeta?.isInheritedFromClass ? 'Inherited from Class Default' : 'Student Fee Plan Active'}
            </Badge>
          )}
        </CardHeader>

        <CardContent className="p-5 space-y-5">
          {isLoading ? (
            <div className="py-8 flex justify-center items-center gap-2 text-xs text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading fee template plan...
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-slate-700">Assigned Fee Template</Label>
                  <Select disabled={!isAdminUser} value={selectedTemplateId} onValueChange={handleSelectTemplate}>
                    <SelectTrigger className="h-9 text-xs rounded-xl">
                      <SelectValue placeholder="Choose Fee Template" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="CUSTOM">Custom Student Plan</SelectItem>
                      {templates.map((t) => (
                        <SelectItem key={t.id} value={t.id}>
                          {t.name} (₹{Number(t.totalAmount || 0).toLocaleString()} / {t.frequency})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-slate-700">Billing Frequency</Label>
                  <Select disabled={!isAdminUser} value={frequency} onValueChange={(v) => setFrequency(v as any)}>
                    <SelectTrigger className="h-9 text-xs rounded-xl"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="MONTHLY">Monthly</SelectItem>
                      <SelectItem value="QUARTERLY">Quarterly</SelectItem>
                      <SelectItem value="ANNUALLY">Annually</SelectItem>
                      <SelectItem value="ONE_TIME">One-Time</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-slate-700">Plan Label</Label>
                  <Input
                    disabled={!isAdminUser}
                    value={templateName}
                    onChange={(e) => setTemplateName(e.target.value)}
                    className="h-9 text-xs rounded-xl"
                  />
                </div>
              </div>

              {/* Fee Heads List */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-bold text-slate-800 uppercase tracking-wide">Fee Heads ({heads.length})</Label>
                  {isAdminUser && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        const c = categories[0];
                        setHeads((prev) => [
                          ...prev,
                          {
                            categoryId: c?.id || 'fcat_tuition',
                            categoryName: c?.name || 'Tuition Fee',
                            calculationType: 'FIXED',
                            amount: Number(c?.defaultAmount || 1000),
                            isOptional: false,
                            isDiscountable: true,
                          },
                        ]);
                      }}
                      className="h-7 text-xs gap-1 rounded-lg"
                    >
                      <Plus className="h-3 w-3" /> Add Head
                    </Button>
                  )}
                </div>

                {heads.length === 0 ? (
                  <p className="text-xs text-slate-500 p-4 rounded-xl bg-slate-50 border border-dashed text-center">
                    No fee heads added yet. Select a template above or add a custom fee head.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {heads.map((h, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-2 items-center p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                        <div className="col-span-5">
                          <Select
                            disabled={!isAdminUser}
                            value={h.categoryId}
                            onValueChange={(val) => {
                              const cat = categories.find((c) => c.id === val);
                              setHeads((prev) =>
                                prev.map((row, i) =>
                                  i === idx ? { ...row, categoryId: val, categoryName: cat?.name || row.categoryName } : row,
                                ),
                              );
                            }}
                          >
                            <SelectTrigger className="h-8 text-xs bg-white"><SelectValue /></SelectTrigger>
                            <SelectContent>
                              {categories.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="col-span-3">
                          <Input
                            disabled={!isAdminUser}
                            type="number"
                            min="0"
                            value={h.amount}
                            onChange={(e) =>
                              setHeads((prev) =>
                                prev.map((row, i) => (i === idx ? { ...row, amount: Number(e.target.value || 0) } : row)),
                              )
                            }
                            className="h-8 text-xs bg-white"
                          />
                        </div>
                        <div className="col-span-3 flex items-center gap-1.5 text-[11px] text-slate-600">
                          <Checkbox
                            disabled={!isAdminUser}
                            checked={h.isDiscountable !== false}
                            onCheckedChange={(chk) =>
                              setHeads((prev) =>
                                prev.map((row, i) => (i === idx ? { ...row, isDiscountable: Boolean(chk) } : row)),
                              )
                            }
                          />
                          Discountable
                        </div>
                        <div className="col-span-1 text-right">
                          {isAdminUser && (
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              onClick={() => setHeads((prev) => prev.filter((_, i) => i !== idx))}
                              className="h-7 w-7 p-0 text-rose-500"
                            >
                              <X className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Student Discount Config */}
              <div className="p-4 rounded-xl bg-emerald-50/50 border border-emerald-200/70 space-y-3">
                <p className="text-xs font-bold text-emerald-900">Student-Specific Template Discount / Scholarship</p>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold">Discount Type</Label>
                    <Select disabled={!isAdminUser} value={discountType} onValueChange={(v) => setDiscountType(v as any)}>
                      <SelectTrigger className="h-9 text-xs bg-white rounded-xl"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="NONE">No Discount</SelectItem>
                        <SelectItem value="PERCENT">Percentage (%)</SelectItem>
                        <SelectItem value="FIXED">Flat Concession (₹)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold">
                      Value ({discountType === 'PERCENT' ? '%' : '₹'})
                    </Label>
                    <Input
                      disabled={!isAdminUser || discountType === 'NONE'}
                      type="number"
                      min="0"
                      value={discountValue}
                      onChange={(e) => setDiscountValue(e.target.value)}
                      className="h-9 text-xs bg-white rounded-xl"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold">Reason / Scholarship</Label>
                    <Input
                      disabled={!isAdminUser || discountType === 'NONE'}
                      placeholder="e.g. Sibling Discount, Staff Ward"
                      value={discountReason}
                      onChange={(e) => setDiscountReason(e.target.value)}
                      className="h-9 text-xs bg-white rounded-xl"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3 pt-2 border-t border-emerald-200/60 text-xs">
                  <div>
                    <span className="text-slate-500 block">Gross Template Fee</span>
                    <strong className="text-sm text-slate-900">₹{calculatedSummary.gross.toLocaleString()}</strong>
                  </div>
                  <div>
                    <span className="text-emerald-700 block">Student Discount</span>
                    <strong className="text-sm text-emerald-700">-₹{calculatedSummary.discountAmount.toLocaleString()}</strong>
                  </div>
                  <div>
                    <span className="text-indigo-700 block">Net Billed Fee</span>
                    <strong className="text-sm text-indigo-800">₹{calculatedSummary.net.toLocaleString()}</strong>
                  </div>
                </div>
              </div>

              {/* Action Bar: Save Plan (fees.manage) & Generate Invoices */}
              {isAdminUser && (
                <div className="flex flex-wrap items-end justify-between gap-4 pt-2 border-t border-slate-100">
                  <div className="flex flex-wrap items-end gap-2.5">
                    <div className="space-y-1">
                      <Label className="text-[11px] font-semibold text-slate-600">Billing Period</Label>
                      <Input value={billPeriod} onChange={(e) => setBillPeriod(e.target.value)} className="h-9 w-28 text-xs rounded-xl" />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[11px] font-semibold text-slate-600 flex items-center gap-1" title={`Controlled by School Settings (${schoolFeeDueSchedule})`}>
                        Due Date <Lock className="h-3 w-3 text-slate-400" />
                      </Label>
                      <Input
                        type="date"
                        value={billDueDate}
                        disabled
                        readOnly
                        title={`Picked from School Settings (${schoolFeeDueSchedule})`}
                        className="h-9 w-36 text-xs rounded-xl bg-slate-100 text-slate-600 cursor-not-allowed"
                      />
                    </div>
                    <Button
                      type="button"
                      disabled={isGenerating || heads.length === 0}
                      onClick={handleGenerateInvoices}
                      className="h-9 text-xs bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl gap-1.5"
                    >
                      {isGenerating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                      Generate Fees from Structure
                    </Button>
                  </div>

                  <Button
                    type="button"
                    disabled={isSavingPlan}
                    onClick={handleSaveStudentPlan}
                    className="h-9 text-xs bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl gap-1.5"
                  >
                    {isSavingPlan ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                    Save Student Fee Plan
                  </Button>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* 2. Student Fee Ledger & Receipts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="border-0 shadow-xl glass-card">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base font-semibold text-slate-800">Fee Ledger &amp; Dues</CardTitle>
              <CardDescription>
                Paid: ₹{Number(feeSummary?.totalPaid || 0).toLocaleString()} • Balance Due: ₹{Number(feeSummary?.totalDue || 0).toLocaleString()}
              </CardDescription>
            </div>
            {canCollectFees && Number(feeSummary?.totalDue || 0) > 0 && (
              <Button size="sm" onClick={() => setIsPayOpen(true)} className="h-8 text-xs gradient-emerald text-white rounded-xl gap-1.5">
                <IndianRupee className="h-3.5 w-3.5" /> Collect / Discount
              </Button>
            )}
          </CardHeader>
          <CardContent className="space-y-2.5">
            {feeLines.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">No fee lines generated yet. Use &quot;Generate Fees from Structure&quot; above.</p>
            ) : (
              feeLines.map((line: any) => (
                <div key={line.id} className="flex items-center justify-between p-3 rounded-xl border border-slate-200 bg-slate-50">
                  <div>
                    <p className="text-sm font-medium text-slate-900">{line.categoryName}</p>
                    <p className="text-xs text-slate-500">
                      {line.period} • Due {line.dueDate}
                      {Number(line.concession || 0) > 0 ? ` • Discount ₹${Number(line.concession).toLocaleString()}` : ''}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold text-slate-900">₹{Number(line.balance || 0).toLocaleString()}</p>
                    <Badge variant="outline" className="text-[10px]">{line.status}</Badge>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="border-0 shadow-xl glass-card">
          <CardHeader>
            <CardTitle className="text-base font-semibold text-slate-800 flex items-center gap-2">
              <Receipt className="h-4 w-4 text-emerald-600" /> Recent Payment Receipts
            </CardTitle>
            <CardDescription>Verified collections against this student</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {recentPayments.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">No fee payments recorded yet.</p>
            ) : (
              recentPayments.map((pay: any) => (
                <div key={pay.id} className="flex items-center justify-between p-3 rounded-xl border border-emerald-100 bg-emerald-50/40">
                  <div>
                    <p className="text-sm font-medium text-slate-900">Receipt #{pay.receiptNo}</p>
                    <p className="text-xs text-slate-500">{pay.mode} • {pay.paidAt ? new Date(pay.paidAt).toLocaleDateString() : '—'}</p>
                  </div>
                  <span className="text-sm font-bold text-emerald-700">₹{Number(pay.amount || 0).toLocaleString()}</span>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <FeePaymentForm
        record={feeRecordForCollect}
        isOpen={isPayOpen}
        onClose={() => setIsPayOpen(false)}
        onSave={handleCollectSave}
      />
    </div>
  );
}
