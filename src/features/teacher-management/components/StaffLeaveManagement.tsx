import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CalendarDays, CheckCircle2, XCircle, Plus, Loader2, Clock, Ban, Layers } from "lucide-react";
import { Teacher } from '../constants';
import teacherService from '@/api/services/teacherService';
import { toast } from '@/components/ui/Toast';
import { LeaveTemplatesPanel } from './LeaveTemplatesPanel';
import { usePermission } from '@/shared/hooks/usePermission';

interface StaffLeaveManagementProps {
  teachers: Teacher[];
  onLeavesChanged?: () => void;
}

const LEAVE_TYPES = ['CASUAL', 'SICK', 'EARNED', 'UNPAID', 'MATERNITY', 'OTHER'] as const;

export function StaffLeaveManagement({ teachers, onLeavesChanged }: StaffLeaveManagementProps) {
  const { can, canAny } = usePermission();
  const canViewLeaves = canAny(['leave.apply', 'leave.approve', 'leave.view', 'staff.view']);
  const canApplyForOthers = canAny(['leave.approve', 'staff.update']);
  const canDecideLeaves = can('leave.approve');
  const canCancelLeaves = canAny(['leave.apply', 'leave.approve']);
  const canViewTemplates = canAny(['hr.settings.manage', 'leave.approve', 'staff.view']);

  const [leaves, setLeaves] = useState<any[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [searchTerm, setSearchTerm] = useState('');

  // Apply leave dialog state
  const [isApplyOpen, setIsApplyOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formState, setFormState] = useState({
    staffId: '',
    type: 'CASUAL',
    fromDate: new Date().toISOString().split('T')[0],
    toDate: new Date().toISOString().split('T')[0],
    halfDay: false,
    reason: '',
  });

  // Decision dialog state
  const [decisionModal, setDecisionModal] = useState<{ leave: any; decision: 'APPROVED' | 'REJECTED' } | null>(null);
  const [decisionNote, setDecisionNote] = useState('');
  const [deciding, setDeciding] = useState(false);

  const [hasLoaded, setHasLoaded] = useState(false);
  const loading = canViewLeaves && !hasLoaded;

  const loadLeaves = React.useCallback(() => {
    if (!canViewLeaves) return;
    teacherService
      .getLeaves({ pageSize: 100 })
      .then((items) => setLeaves(Array.isArray(items) ? items : []))
      .catch(() => setLeaves([]))
      .finally(() => setHasLoaded(true));
  }, [canViewLeaves]);

  useEffect(() => {
    if (!canViewLeaves) return;
    let cancelled = false;
    teacherService
      .getLeaves({ pageSize: 100 })
      .then((items) => {
        if (!cancelled) setLeaves(Array.isArray(items) ? items : []);
      })
      .catch(() => {
        if (!cancelled) setLeaves([]);
      })
      .finally(() => {
        if (!cancelled) setHasLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, [canViewLeaves]);

  const handleApplySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (canApplyForOthers && !formState.staffId) {
      toast.error('Please select a staff member');
      return;
    }
    if (!formState.reason.trim()) {
      toast.error('Please enter a leave reason');
      return;
    }
    if (formState.fromDate > formState.toDate) {
      toast.error('To Date cannot be before From Date');
      return;
    }

    try {
      setSubmitting(true);
      await teacherService.applyLeave({
        ...(canApplyForOthers && formState.staffId ? { staffId: formState.staffId } : {}),
        type: formState.type,
        fromDate: formState.fromDate,
        toDate: formState.toDate,
        halfDay: formState.halfDay,
        reason: formState.reason.trim(),
      });
      toast.success('Leave request submitted successfully');
      setIsApplyOpen(false);
      setFormState({
        staffId: '',
        type: 'CASUAL',
        fromDate: new Date().toISOString().split('T')[0],
        toDate: new Date().toISOString().split('T')[0],
        halfDay: false,
        reason: '',
      });
      loadLeaves();
      onLeavesChanged?.();
    } catch (err: any) {
      toast.error(err?.response?.data?.error?.message || err?.message || 'Failed to apply leave');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDecision = async () => {
    if (!decisionModal) return;
    try {
      setDeciding(true);
      await teacherService.decideLeave(decisionModal.leave.id, decisionModal.decision, decisionNote.trim() || undefined);
      toast.success(`Leave request ${decisionModal.decision.toLowerCase()}`);
      setDecisionModal(null);
      setDecisionNote('');
      loadLeaves();
      onLeavesChanged?.();
    } catch (err: any) {
      toast.error(err?.response?.data?.error?.message || err?.message || 'Failed to update leave decision');
    } finally {
      setDeciding(false);
    }
  };

  const handleCancelLeave = async (leaveId: string) => {
    try {
      await teacherService.cancelLeave(leaveId);
      toast.success('Leave request cancelled');
      loadLeaves();
      onLeavesChanged?.();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to cancel leave');
    }
  };

  const filteredLeaves = leaves.filter((lv) => {
    if (statusFilter !== 'ALL' && lv.status !== statusFilter) return false;
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    return (
      String(lv.staffName || '').toLowerCase().includes(q) ||
      String(lv.type || '').toLowerCase().includes(q) ||
      String(lv.reason || '').toLowerCase().includes(q)
    );
  });

  const pendingCount = leaves.filter((l) => l.status === 'PENDING').length;
  const approvedCount = leaves.filter((l) => l.status === 'APPROVED').length;
  const [subTab, setSubTab] = useState<'requests' | 'templates'>(() => (canViewLeaves ? 'requests' : 'templates'));
  const activeSubTab = subTab === 'requests' && !canViewLeaves ? 'templates' : subTab === 'templates' && !canViewTemplates ? 'requests' : subTab;

  return (
    <Tabs value={activeSubTab} onValueChange={(v) => setSubTab(v as any)} className="space-y-6">
      <TabsList>
        {canViewLeaves && (
          <TabsTrigger value="requests" className="text-xs gap-1.5">
            <CalendarDays className="h-3.5 w-3.5" />
            Leave Requests &amp; Approvals ({pendingCount} Pending)
          </TabsTrigger>
        )}
        {canViewTemplates && (
          <TabsTrigger value="templates" className="text-xs gap-1.5">
            <Layers className="h-3.5 w-3.5" />
            Leave Templates &amp; Policies
          </TabsTrigger>
        )}
      </TabsList>

      {canViewTemplates && (
        <TabsContent value="templates">
          <LeaveTemplatesPanel teachers={teachers} />
        </TabsContent>
      )}

      {canViewLeaves && (
      <TabsContent value="requests" className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="border border-amber-100 bg-amber-50/40">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-amber-700">Pending Approvals</p>
              <p className="text-2xl font-bold text-amber-900 mt-0.5">{pendingCount}</p>
            </div>
            <Clock className="h-8 w-8 text-amber-500" />
          </CardContent>
        </Card>
        <Card className="border border-emerald-100 bg-emerald-50/40">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-emerald-700">Approved Leaves</p>
              <p className="text-2xl font-bold text-emerald-900 mt-0.5">{approvedCount}</p>
            </div>
            <CheckCircle2 className="h-8 w-8 text-emerald-500" />
          </CardContent>
        </Card>
        <Card className="border border-indigo-100 bg-indigo-50/40">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-indigo-700">Total Records Shown</p>
              <p className="text-2xl font-bold text-indigo-900 mt-0.5">{filteredLeaves.length}</p>
            </div>
            <CalendarDays className="h-8 w-8 text-indigo-500" />
          </CardContent>
        </Card>
      </div>

      <Card className="border-0 shadow-xl glass-card">
        <CardHeader className="border-b border-slate-100 pb-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <CardTitle className="text-lg font-semibold text-slate-800">Staff Leave Requests & Approval Queue</CardTitle>
              <CardDescription className="text-xs text-slate-500">
                Review incoming faculty leave requests, approve/reject with remarks, or log leaves on behalf of staff
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Input
                placeholder="Search staff or reason..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="h-9 w-48 text-xs"
              />
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="h-9 w-36 text-xs">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Statuses</SelectItem>
                  <SelectItem value="PENDING">Pending</SelectItem>
                  <SelectItem value="APPROVED">Approved</SelectItem>
                  <SelectItem value="REJECTED">Rejected</SelectItem>
                  <SelectItem value="CANCELLED">Cancelled</SelectItem>
                </SelectContent>
              </Select>
              {canViewLeaves && (
                <Button onClick={() => setIsApplyOpen(true)} className="h-9 gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs">
                  <Plus className="h-4 w-4" />
                  Apply Leave
                </Button>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="py-12 flex items-center justify-center gap-2 text-xs text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
              Loading leave requests...
            </div>
          ) : filteredLeaves.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500">
              No leave requests match the selected filter.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-slate-50">
                  <TableRow>
                    <TableHead className="pl-6 text-xs">Staff Member</TableHead>
                    <TableHead className="text-xs">Type</TableHead>
                    <TableHead className="text-xs">Duration</TableHead>
                    <TableHead className="text-xs">Days</TableHead>
                    <TableHead className="text-xs">Reason</TableHead>
                    <TableHead className="text-xs text-center">Status</TableHead>
                    <TableHead className="text-xs text-right pr-6">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredLeaves.map((lv) => (
                    <TableRow key={lv.id}>
                      <TableCell className="pl-6 font-medium text-xs text-slate-900">
                        {lv.staffName || lv.staffId}
                      </TableCell>
                      <TableCell className="text-xs">
                        <Badge variant="outline" className="text-[10px]">{lv.type}</Badge>
                      </TableCell>
                      <TableCell className="text-xs text-slate-600">
                        {lv.fromDate} → {lv.toDate}
                      </TableCell>
                      <TableCell className="text-xs font-semibold text-slate-700">{lv.days}</TableCell>
                      <TableCell className="text-xs text-slate-600 max-w-[220px] truncate" title={lv.reason}>
                        {lv.reason}
                        {lv.decisionNote && (
                          <div className="text-[10px] text-slate-400 truncate">Note: {lv.decisionNote}</div>
                        )}
                      </TableCell>
                      <TableCell className="text-center">
                        <Badge
                          variant="outline"
                          className={
                            lv.status === 'APPROVED'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px]'
                              : lv.status === 'REJECTED'
                              ? 'bg-rose-50 text-rose-700 border-rose-200 text-[10px]'
                              : lv.status === 'CANCELLED'
                              ? 'bg-slate-100 text-slate-600 border-slate-200 text-[10px]'
                              : 'bg-amber-50 text-amber-700 border-amber-200 text-[10px]'
                          }
                        >
                          {lv.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right pr-6">
                        {lv.status === 'PENDING' ? (
                          <div className="flex justify-end gap-1.5">
                            {canDecideLeaves && (
                              <>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => {
                                    setDecisionNote('');
                                    setDecisionModal({ leave: lv, decision: 'APPROVED' });
                                  }}
                                  className="h-7 px-2.5 text-[11px] border-emerald-200 text-emerald-700 hover:bg-emerald-50 gap-1"
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => {
                                    setDecisionNote('');
                                    setDecisionModal({ leave: lv, decision: 'REJECTED' });
                                  }}
                                  className="h-7 px-2.5 text-[11px] border-rose-200 text-rose-700 hover:bg-rose-50 gap-1"
                                >
                                  <XCircle className="h-3.5 w-3.5" /> Reject
                                </Button>
                              </>
                            )}
                            {canCancelLeaves && (
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => void handleCancelLeave(lv.id)}
                                className="h-7 w-7 p-0 text-slate-400 hover:text-slate-700"
                                title="Cancel Request"
                              >
                                <Ban className="h-3.5 w-3.5" />
                              </Button>
                            )}
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400">
                            {lv.decidedAt ? new Date(lv.decidedAt).toLocaleDateString() : '—'}
                          </span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Apply Leave Modal */}
      <Dialog open={isApplyOpen} onOpenChange={setIsApplyOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Apply / Record Staff Leave</DialogTitle>
            <DialogDescription>Submit a leave application for a staff member.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleApplySubmit} className="space-y-4">
            {canApplyForOthers ? (
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Staff Member</Label>
                <Select value={formState.staffId} onValueChange={(v) => setFormState((s) => ({ ...s, staffId: v }))}>
                  <SelectTrigger className="h-10 text-xs">
                    <SelectValue placeholder="Select staff member" />
                  </SelectTrigger>
                  <SelectContent>
                    {teachers.map((t) => (
                      <SelectItem key={t.id} value={t.id}>
                        {t.name} ({(t as any).employeeCode || t.id})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : (
              <div className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-xs text-slate-600">
                Submitting leave request for your own staff profile.
              </div>
            )}

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Leave Type</Label>
              <Select value={formState.type} onValueChange={(v) => setFormState((s) => ({ ...s, type: v }))}>
                <SelectTrigger className="h-10 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {LEAVE_TYPES.map((lt) => (
                    <SelectItem key={lt} value={lt}>{lt}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">From Date</Label>
                <Input
                  type="date"
                  value={formState.fromDate}
                  onChange={(e) => setFormState((s) => ({ ...s, fromDate: e.target.value }))}
                  className="h-10 text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">To Date</Label>
                <Input
                  type="date"
                  value={formState.toDate}
                  onChange={(e) => setFormState((s) => ({ ...s, toDate: e.target.value }))}
                  className="h-10 text-xs"
                />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Checkbox
                id="halfDay"
                checked={formState.halfDay}
                onCheckedChange={(c) => setFormState((s) => ({ ...s, halfDay: Boolean(c) }))}
              />
              <Label htmlFor="halfDay" className="text-xs cursor-pointer">Half-day leave</Label>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Reason</Label>
              <Textarea
                rows={3}
                placeholder="Reason for leave..."
                value={formState.reason}
                onChange={(e) => setFormState((s) => ({ ...s, reason: e.target.value }))}
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsApplyOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-1.5" /> : null}
                Submit Leave
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Approve / Reject Confirmation Modal */}
      <Dialog open={Boolean(decisionModal)} onOpenChange={(o) => !o && setDecisionModal(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {decisionModal?.decision === 'APPROVED' ? 'Approve Leave Request' : 'Reject Leave Request'}
            </DialogTitle>
            <DialogDescription>
              {decisionModal?.leave?.staffName} • {decisionModal?.leave?.type} ({decisionModal?.leave?.fromDate} → {decisionModal?.leave?.toDate})
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label className="text-xs font-semibold">Remarks (Optional)</Label>
            <Textarea
              rows={3}
              placeholder="Add approval or rejection note (sent in email notification)..."
              value={decisionNote}
              onChange={(e) => setDecisionNote(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDecisionModal(null)}>Cancel</Button>
            <Button
              disabled={deciding}
              onClick={handleConfirmDecision}
              className={
                decisionModal?.decision === 'APPROVED'
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  : 'bg-rose-600 hover:bg-rose-700 text-white'
              }
            >
              {deciding ? <Loader2 className="h-4 w-4 animate-spin mr-1.5" /> : null}
              Confirm {decisionModal?.decision === 'APPROVED' ? 'Approval' : 'Rejection'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      </TabsContent>
      )}
    </Tabs>
  );
}
export default StaffLeaveManagement;
