import React, { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { CalendarDays, Save, Loader2, Sparkles } from "lucide-react";
import { Teacher } from '../../constants';
import teacherService from '@/api/services/teacherService';
import { queryKeys } from '@/api/queryKeys';
import { useEmployeeStore } from '@/store';
import { usePermission } from '@/shared/hooks/usePermission';
import { toast } from '@/components/ui/Toast';

interface TeacherActivitiesTabProps {
  teacher: Teacher;
  onUpdated?: (updated: Teacher) => void;
}

export function TeacherActivitiesTab({ teacher, onUpdated }: TeacherActivitiesTabProps) {
  const queryClient = useQueryClient();
  const { can, canAny } = usePermission();
  const canUpdateStaff = can('staff.update');
  const canViewLeaves = canAny(['leave.view', 'leave.approve', 'staff.view']);

  const [leaves, setLeaves] = useState<any[]>([]);
  const [loadedTeacherId, setLoadedTeacherId] = useState<string>('');
  const [customNotes, setCustomNotes] = useState<{ teacherId: string; notes: string } | null>(null);
  const [savingNotes, setSavingNotes] = useState(false);

  const teacherNotesProp = String((teacher as any)?.notes || '');
  const notes = customNotes && customNotes.teacherId === (teacher?.id || '') ? customNotes.notes : teacherNotesProp;
  const setNotes = (val: string) => setCustomNotes({ teacherId: teacher?.id || '', notes: val });
  const loading = Boolean(canViewLeaves && teacher?.id && loadedTeacherId !== teacher.id);

  useEffect(() => {
    if (!teacher?.id || !canViewLeaves) {
      return;
    }
    let cancelled = false;
    teacherService
      .getLeaves({ staffId: teacher.id })
      .then((list) => {
        if (!cancelled) setLeaves(Array.isArray(list) ? list : []);
      })
      .catch(() => {
        if (!cancelled) setLeaves([]);
      })
      .finally(() => {
        if (!cancelled) setLoadedTeacherId(teacher.id);
      });
    return () => {
      cancelled = true;
    };
  }, [teacher?.id, canViewLeaves]);

  const handleSaveNotes = async () => {
    if (!canUpdateStaff) return;
    try {
      setSavingNotes(true);
      const updated = await teacherService.updateTeacher(teacher.id, { notes });
      useEmployeeStore.getState().upsertEntity(updated);
      queryClient.setQueryData(queryKeys.teachers.detail(teacher.id), (prev: any) =>
        prev && typeof prev === 'object' && 'staff' in prev && prev.staff
          ? { ...prev, staff: { ...prev.staff, ...updated } }
          : updated,
      );
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.teachers.lists() }),
        queryClient.invalidateQueries({ queryKey: queryKeys.teachers.detail(teacher.id) }),
      ]);
      onUpdated?.(updated as any);
      toast.success('HR notes saved');
    } catch (e: any) {
      toast.error(e?.message || 'Failed to save HR notes');
    } finally {
      setSavingNotes(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <Card className="border-0 shadow-xl glass-card">
        <CardHeader>
          <CardTitle className="text-lg font-semibold flex items-center gap-2 text-slate-900">
            <CalendarDays className="h-5 w-5 text-cyan-600" />
            Leave & Activity History
          </CardTitle>
          <CardDescription>Recent leave requests and employment milestones</CardDescription>
        </CardHeader>
        <CardContent>
          {!canViewLeaves ? (
            <div className="py-10 text-center text-xs text-slate-500">
              Viewing staff leave history requires leave or staff view permission.
            </div>
          ) : loading ? (
            <div className="py-10 flex items-center justify-center text-xs text-slate-500 gap-2">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading staff activity...
            </div>
          ) : leaves.length > 0 ? (
            <div className="space-y-3">
              {leaves.map((lv) => (
                <div key={lv.id} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800">{lv.type} LEAVE ({lv.days}d)</span>
                    <Badge
                      variant="outline"
                      className={
                        lv.status === 'APPROVED'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px]'
                          : lv.status === 'REJECTED'
                          ? 'bg-rose-50 text-rose-700 border-rose-200 text-[10px]'
                          : 'bg-amber-50 text-amber-700 border-amber-200 text-[10px]'
                      }
                    >
                      {lv.status}
                    </Badge>
                  </div>
                  <div className="text-xs text-slate-600">{lv.fromDate} → {lv.toDate}</div>
                  {lv.reason && <div className="text-[11px] text-slate-500">{lv.reason}</div>}
                </div>
              ))}
            </div>
          ) : (
            <div className="py-10 flex flex-col items-center justify-center text-center space-y-2">
              <div className="h-11 w-11 rounded-2xl bg-cyan-50 text-cyan-600 flex items-center justify-center border border-cyan-100">
                <Sparkles className="h-5 w-5" />
              </div>
              <h4 className="text-sm font-semibold text-slate-700">No Leave Requests Filed</h4>
              <p className="text-xs text-slate-500 max-w-xs">
                Submitted leaves and HR approvals for this staff member will appear chronologically here.
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="border-0 shadow-xl glass-card">
        <CardHeader>
          <CardTitle className="text-lg font-semibold text-slate-900">HR Remarks & Probation Notes</CardTitle>
          <CardDescription>Internal administrative notes persisted on this staff record</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Textarea
            rows={6}
            placeholder="Record appraisal notes, contract renewal dates, or probation remarks..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            disabled={!canUpdateStaff || savingNotes}
          />
          {canUpdateStaff && (
            <div className="flex justify-end">
              <Button onClick={handleSaveNotes} disabled={savingNotes} className="gap-1.5">
                {savingNotes ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                Save Remarks
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
export default TeacherActivitiesTab;
