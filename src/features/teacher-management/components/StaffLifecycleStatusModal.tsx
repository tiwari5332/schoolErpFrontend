import React, { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { AlertTriangle, Loader2, UserCog } from 'lucide-react';
import teacherService, {
  StaffLifecycleStatus,
  TeacherDTO,
} from '@/api/services/teacherService';
import { queryKeys } from '@/api/queryKeys';
import { useEmployeeStore } from '@/store';
import { syncAfterMutation } from '@/api/crossModuleSync';
import { toast } from '@/components/ui/Toast';

export interface StaffStatusTarget {
  id: string;
  name?: string;
  fullName?: string;
  employeeCode?: string;
  status?: string;
  rawStatus?: string;
}

interface StaffLifecycleStatusModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  staff: StaffStatusTarget | null;
  onUpdated?: (updated: TeacherDTO) => void;
}

function resolveInitialStatus(staff: StaffStatusTarget | null): StaffLifecycleStatus {
  const raw = String(staff?.rawStatus || staff?.status || 'ACTIVE').toUpperCase();
  if (raw === 'ON_LEAVE' || raw === 'ON LEAVE') return 'ON_LEAVE';
  if (raw === 'RESIGNED') return 'RESIGNED';
  if (raw === 'TERMINATED' || raw === 'INACTIVE') return 'TERMINATED';
  return 'ACTIVE';
}

function StaffLifecycleStatusForm({
  staff,
  onOpenChange,
  onUpdated,
}: {
  staff: StaffStatusTarget;
  onOpenChange: (open: boolean) => void;
  onUpdated?: (updated: TeacherDTO) => void;
}) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<StaffLifecycleStatus>(() => resolveInitialStatus(staff));
  const [effectiveDate, setEffectiveDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [reason, setReason] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const staffName = staff.name || staff.fullName || 'Staff Member';
  const isDeactivating = status === 'RESIGNED' || status === 'TERMINATED';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setIsSaving(true);
      const updated = await teacherService.updateTeacherStatus(staff.id, status, {
        reason: reason.trim() || undefined,
        effectiveDate: effectiveDate || undefined,
      });
      useEmployeeStore.getState().upsertEntity(updated);
      queryClient.setQueryData(queryKeys.teachers.detail(staff.id), (prev: any) =>
        prev?.staff ? { ...prev, staff: updated } : updated,
      );
      await queryClient.invalidateQueries({ queryKey: queryKeys.teachers.lists() });
      syncAfterMutation('TEACHER');
      toast.success(`Updated status for ${staffName} to ${status.replace('_', ' ')}.`);
      onUpdated?.(updated);
      onOpenChange(false);
    } catch (err: any) {
      toast.error(err?.response?.data?.error?.message || err?.message || 'Failed to update staff status.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <Label className="text-xs font-semibold text-slate-700">Employment Lifecycle Status</Label>
        <Select value={status} onValueChange={(v) => setStatus(v as StaffLifecycleStatus)}>
          <SelectTrigger className="h-10 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ACTIVE">ACTIVE — Currently Working</SelectItem>
            <SelectItem value="ON_LEAVE">ON LEAVE — Extended Leave</SelectItem>
            <SelectItem value="RESIGNED">RESIGNED — Voluntary Exit</SelectItem>
            <SelectItem value="TERMINATED">TERMINATED — Employment Ended</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {isDeactivating && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900">
          <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
          <p>
            Marking <span className="font-semibold">{staffName}</span> as{' '}
            <span className="font-semibold">{status}</span> immediately deactivates their portal
            login account and revokes all active sessions.
          </p>
        </div>
      )}

      <div className="space-y-1.5">
        <Label className="text-xs font-semibold text-slate-700">Effective Date</Label>
        <Input
          type="date"
          value={effectiveDate}
          onChange={(e) => setEffectiveDate(e.target.value)}
          className="h-10 text-xs"
        />
      </div>

      <div className="space-y-1.5">
        <Label className="text-xs font-semibold text-slate-700">Reason / Remarks (Optional)</Label>
        <Textarea
          rows={3}
          placeholder="Add HR transition note or exit reason..."
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          className="text-xs"
        />
      </div>

      <DialogFooter className="gap-2">
        <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isSaving}>
          Cancel
        </Button>
        <Button
          type="submit"
          disabled={isSaving}
          className={isDeactivating ? 'bg-rose-600 hover:bg-rose-700 text-white' : 'bg-indigo-600 hover:bg-indigo-700 text-white'}
        >
          {isSaving ? <Loader2 className="h-4 w-4 animate-spin mr-1.5" /> : null}
          Update Status
        </Button>
      </DialogFooter>
    </form>
  );
}

export function StaffLifecycleStatusModal({
  open,
  onOpenChange,
  staff,
  onUpdated,
}: StaffLifecycleStatusModalProps) {
  if (!staff) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <UserCog className="h-5 w-5 text-indigo-600" />
            Update Staff Lifecycle Status
          </DialogTitle>
          <DialogDescription className="text-xs">
            {staff.name || staff.fullName} ({staff.employeeCode || staff.id})
          </DialogDescription>
        </DialogHeader>

        <StaffLifecycleStatusForm
          key={`${staff.id}:${open}`}
          staff={staff}
          onOpenChange={onOpenChange}
          onUpdated={onUpdated}
        />
      </DialogContent>
    </Dialog>
  );
}

export default StaffLifecycleStatusModal;
