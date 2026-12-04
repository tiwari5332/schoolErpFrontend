import React, { useEffect, useRef, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { LoadingButton } from '@/components/Loaders/LoadingButton';
import { toast } from '@/components/ui/Toast';
import { KeyRound, Copy, Check, MailCheck, AlertTriangle } from 'lucide-react';
import teacherService from '@/api/services/teacherService';

export interface ResetPasswordStaffTarget {
  id: string;
  name?: string;
  fullName?: string;
  email?: string;
  employeeCode?: string;
}

interface StaffResetPasswordModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  staff: ResetPasswordStaffTarget | null;
}

export function StaffResetPasswordModal({
  open,
  onOpenChange,
  staff,
}: StaffResetPasswordModalProps) {
  const [isResetting, setIsResetting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [result, setResult] = useState<{
    emailSent: boolean;
    targetEmail: string | null;
    temporaryPassword: string;
    message: string;
  } | null>(null);
  const copiedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
    };
  }, []);

  if (!staff) return null;

  const staffName = staff.name || staff.fullName || 'Staff Member';

  const handleConfirmReset = async () => {
    setIsResetting(true);
    try {
      const data = await teacherService.resetStaffPassword(staff.id);
      setResult(data);
      toast.success(data.message || 'Temporary password generated.');
    } catch (err: any) {
      const msg =
        err?.response?.data?.error?.message ||
        err?.response?.data?.message ||
        err?.message ||
        'Failed to reset staff password';
      toast.error(msg);
    } finally {
      setIsResetting(false);
    }
  };

  const handleCopy = async () => {
    if (!result?.temporaryPassword) return;
    try {
      await navigator.clipboard.writeText(result.temporaryPassword);
      setCopied(true);
      toast.success('Temporary password copied to clipboard');
      if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
      copiedTimerRef.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Unable to copy automatically');
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          setIsResetting(false);
          setCopied(false);
          setResult(null);
        }
        onOpenChange(nextOpen);
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-amber-600" />
            Reset Staff Password
          </DialogTitle>
          <DialogDescription>
            {result
              ? `A new temporary password has been generated for ${staffName}.`
              : `Generate a new temporary password and send it to ${staffName}${staff.email ? ` (${staff.email})` : ''}.`}
          </DialogDescription>
        </DialogHeader>

        {!result ? (
          <div className="space-y-3 py-2 text-sm text-slate-600">
            <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-900">
              <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0 text-amber-600" />
              <p>
                This will immediately revoke any active login sessions for{' '}
                <span className="font-semibold">{staffName}</span> and require them to change
                their password on next sign-in.
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-3 py-2">
            <div className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
              <MailCheck className="h-4 w-4 mt-0.5 shrink-0 text-emerald-600" />
              <div>
                <p className="font-medium">
                  {result.emailSent
                    ? `Temporary password emailed to ${result.targetEmail}`
                    : 'Temporary password generated'}
                </p>
                {!result.emailSent && (
                  <p className="text-xs text-emerald-800 mt-0.5">
                    {result.message}
                  </p>
                )}
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500 mb-1.5">
                Temporary Password (One-Time View)
              </p>
              <div className="flex items-center justify-between gap-2">
                <code className="rounded bg-white px-2.5 py-1.5 font-mono text-sm font-semibold text-slate-900 border border-slate-200 select-all">
                  {result.temporaryPassword}
                </code>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleCopy}
                  className="gap-1.5 shrink-0"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy
                    </>
                  )}
                </Button>
              </div>
            </div>
          </div>
        )}

        <DialogFooter className="gap-2 sm:gap-0">
          {!result ? (
            <>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={isResetting}
              >
                Cancel
              </Button>
              <LoadingButton
                type="button"
                onClick={handleConfirmReset}
                isLoading={isResetting}
                loadingText="Resetting..."
                className="bg-amber-600 hover:bg-amber-700 text-white"
              >
                Reset & Send Password
              </LoadingButton>
            </>
          ) : (
            <Button type="button" onClick={() => onOpenChange(false)}>
              Done
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
