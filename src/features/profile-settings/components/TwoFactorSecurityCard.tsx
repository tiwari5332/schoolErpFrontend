import React, { useEffect, useState } from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  KeyRound,
  RefreshCw,
  Lock,
  Loader2,
  CheckCircle2,
  XCircle,
  LifeBuoy,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import authService from '@/api/services/authService';
import { getApiErrorMessage } from '@/utils/errorUtils';
import { toast } from '@/components/ui/Toast';
import { TwoFactorSetupCard } from '@/features/auth/components/TwoFactorSetupCard';
import { RecoveryCodesDisplay } from '@/features/auth/components/RecoveryCodesDisplay';

export function TwoFactorSecurityCard() {
  const [status, setStatus] = useState<{
    twoFactorEnabled: boolean;
    twoFactorPolicy: 'MANDATORY' | 'OPTIONAL';
    canDisable: boolean;
    twoFactorEnabledAt: string | null;
    unusedRecoveryCodesCount: number;
  } | null>(null);
  const [recoveryRequests, setRecoveryRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Enrollment & Recovery Codes dialog state
  const [enrollData, setEnrollData] = useState<{ qrCodeDataUrl: string; manualEntryKey: string } | null>(null);
  const [generatedCodes, setGeneratedCodes] = useState<string[] | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Sensitive action confirmation dialog (DISABLE | RESET | REGENERATE)
  const [sensitiveAction, setSensitiveAction] = useState<'DISABLE' | 'RESET' | 'REGENERATE' | null>(null);
  const [confirmPassword, setConfirmPassword] = useState('');
  const [confirmOtp, setConfirmOtp] = useState('');

  const loadData = async () => {
    try {
      setLoading(true);
      const [st, reqs] = await Promise.all([
        authService.getTwoFactorStatus(),
        authService.listRecoveryRequests().catch(() => ({ items: [] })),
      ]);
      setStatus(st);
      setRecoveryRequests(Array.isArray(reqs?.items) ? reqs.items : []);
    } catch {
      // keep silent if offline/unauthenticated
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      authService.getTwoFactorStatus(),
      authService.listRecoveryRequests().catch(() => ({ items: [] })),
    ])
      .then(([st, reqs]) => {
        if (cancelled) return;
        setStatus(st);
        setRecoveryRequests(Array.isArray(reqs?.items) ? reqs.items : []);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleStartEnroll = async () => {
    try {
      setActionLoading(true);
      setActionError(null);
      const data = await authService.startTwoFactorEnrollment();
      setEnrollData({ qrCodeDataUrl: data.qrCodeDataUrl, manualEntryKey: data.manualEntryKey });
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to start 2FA setup.'));
    } finally {
      setActionLoading(false);
    }
  };

  const handleVerifyEnroll = async (otp: string) => {
    try {
      setActionLoading(true);
      setActionError(null);
      const res = await authService.verifyTwoFactorEnrollment(otp);
      setEnrollData(null);
      setGeneratedCodes(res.recoveryCodes || []);
      toast.success('Google Authenticator 2FA enabled!');
      loadData();
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Invalid authenticator code.'));
    } finally {
      setActionLoading(false);
    }
  };

  const handleSensitiveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sensitiveAction) return;
    try {
      setActionLoading(true);
      setActionError(null);
      if (sensitiveAction === 'DISABLE') {
        await authService.disableTwoFactor(confirmPassword, confirmOtp);
        toast.success('Two-Factor Authentication disabled.');
        setSensitiveAction(null);
        loadData();
      } else if (sensitiveAction === 'RESET') {
        const res = await authService.resetStaffTwoFactor(confirmPassword);
        setSensitiveAction(null);
        setEnrollData({ qrCodeDataUrl: res.qrCodeDataUrl, manualEntryKey: res.manualEntryKey });
        toast.success('Old authenticator invalidated. Scan the new QR code to re-enable 2FA.');
        loadData();
      } else if (sensitiveAction === 'REGENERATE') {
        const res = await authService.regenerateRecoveryCodes(confirmPassword, confirmOtp);
        setSensitiveAction(null);
        setGeneratedCodes(res.recoveryCodes || []);
        toast.success('New recovery codes generated. Save them now.');
        loadData();
      }
      setConfirmPassword('');
      setConfirmOtp('');
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Verification failed.'));
    } finally {
      setActionLoading(false);
    }
  };

  const handleDecideRecovery = async (id: string, decision: 'APPROVED' | 'REJECTED') => {
    try {
      await authService.decideRecoveryRequest(id, decision);
      toast.success(decision === 'APPROVED' ? '2FA reset approved and sessions revoked.' : 'Recovery request rejected.');
      loadData();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to process recovery request.'));
    }
  };

  const isMandatory = status?.twoFactorPolicy === 'MANDATORY';
  const pendingRequests = recoveryRequests.filter((r) => r.status === 'PENDING');

  return (
    <>
      <Card className="border-0 shadow-xl glass-card">
        <CardHeader className="pb-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-base font-bold text-slate-800 flex items-center gap-2">
              <div className="h-8 w-8 rounded-lg bg-indigo-100 flex items-center justify-center">
                <ShieldCheck className="h-4 w-4 text-indigo-600" />
              </div>
              Two-Factor Authentication (Google Authenticator)
            </CardTitle>
            {status && (
              <div className="flex items-center gap-2">
                <Badge
                  variant="outline"
                  className={
                    isMandatory
                      ? 'bg-amber-50 text-amber-800 border-amber-200 text-xs'
                      : 'bg-slate-100 text-slate-700 border-slate-200 text-xs'
                  }
                >
                  {isMandatory ? 'Mandatory Policy' : 'Optional Policy'}
                </Badge>
                <Badge
                  variant="outline"
                  className={
                    status.twoFactorEnabled
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200 text-xs'
                      : 'bg-rose-50 text-rose-700 border-rose-200 text-xs'
                  }
                >
                  {status.twoFactorEnabled ? 'Enabled' : 'Not Configured'}
                </Badge>
              </div>
            )}
          </div>
          <CardDescription>
            Protect your account with time-based 6-digit codes from Google Authenticator.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          {loading ? (
            <div className="py-6 flex items-center gap-2 text-xs text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading 2FA security status...
            </div>
          ) : (
            <>
              {isMandatory && (
                <div className="p-3 rounded-xl bg-amber-50/80 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
                  <Lock className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold">Administrator Security Requirement</p>
                    <p className="text-amber-800 mt-0.5">
                      Two-Factor Authentication is mandatory for School Administrators and cannot be disabled. If you lose your phone and recovery codes, submit a recovery request from the login screen for Platform Security approval.
                    </p>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200/80">
                <div className="space-y-0.5 text-xs">
                  <p className="font-semibold text-slate-800">
                    {status?.twoFactorEnabled
                      ? 'Google Authenticator is active on your account'
                      : 'Google Authenticator is not yet enabled'}
                  </p>
                  <p className="text-slate-500">
                    {status?.twoFactorEnabled
                      ? `Unused recovery codes remaining: ${status.unusedRecoveryCodesCount}`
                      : 'Scan a QR code with Google Authenticator to secure your logins.'}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {!status?.twoFactorEnabled ? (
                    <Button
                      size="sm"
                      onClick={handleStartEnroll}
                      disabled={actionLoading}
                      className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs gap-1.5"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      {isMandatory ? 'Configure Authenticator' : 'Enable Two-Factor Authentication'}
                    </Button>
                  ) : (
                    <>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setActionError(null);
                          setConfirmPassword('');
                          setConfirmOtp('');
                          setSensitiveAction('REGENERATE');
                        }}
                        className="text-xs gap-1.5"
                      >
                        <KeyRound className="h-3.5 w-3.5" /> Regenerate Recovery Codes
                      </Button>

                      {status?.canDisable && (
                        <>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setActionError(null);
                              setConfirmPassword('');
                              setConfirmOtp('');
                              setSensitiveAction('RESET');
                            }}
                            className="text-xs gap-1.5"
                          >
                            <RefreshCw className="h-3.5 w-3.5" /> Reset Authenticator
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setActionError(null);
                              setConfirmPassword('');
                              setConfirmOtp('');
                              setSensitiveAction('DISABLE');
                            }}
                            className="text-xs text-rose-600 border-rose-200 hover:bg-rose-50 gap-1.5"
                          >
                            <ShieldAlert className="h-3.5 w-3.5" /> Disable 2FA
                          </Button>
                        </>
                      )}
                    </>
                  )}
                </div>
              </div>

              {pendingRequests.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-slate-100">
                  <p className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                    <LifeBuoy className="h-3.5 w-3.5 text-amber-600" />
                    Pending 2FA Lost-Phone Recovery Requests ({pendingRequests.length})
                  </p>
                  <div className="space-y-2">
                    {pendingRequests.map((req) => (
                      <div
                        key={req.id}
                        className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-amber-50/50 border border-amber-200 text-xs"
                      >
                        <div>
                          <p className="font-semibold text-slate-900">
                            {req.targetUserName || req.targetUserEmail} ({req.targetRoleKey})
                          </p>
                          <p className="text-slate-600">{req.reason}</p>
                        </div>
                        <div className="flex gap-1.5">
                          <Button
                            size="sm"
                            onClick={() => handleDecideRecovery(req.id, 'APPROVED')}
                            className="h-7 px-2.5 text-[11px] bg-emerald-600 hover:bg-emerald-700 text-white gap-1"
                          >
                            <CheckCircle2 className="h-3 w-3" /> Approve &amp; Reset
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleDecideRecovery(req.id, 'REJECTED')}
                            className="h-7 px-2.5 text-[11px] text-rose-600 border-rose-200 gap-1"
                          >
                            <XCircle className="h-3 w-3" /> Reject
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* QR Enrollment Dialog */}
      <Dialog open={Boolean(enrollData)} onOpenChange={(open) => !open && setEnrollData(null)}>
        <DialogContent className="sm:max-w-md bg-white rounded-2xl p-6 max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">Configure Google Authenticator</DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Scan the QR code below and enter the 6-digit code to activate 2FA.
            </DialogDescription>
          </DialogHeader>
          {enrollData && (
            <TwoFactorSetupCard
              qrCodeDataUrl={enrollData.qrCodeDataUrl}
              manualEntryKey={enrollData.manualEntryKey}
              onVerifyOtp={handleVerifyEnroll}
              canCancel={Boolean(status?.canDisable)}
              onCancel={() => setEnrollData(null)}
              isSubmitting={actionLoading}
              errorMsg={actionError}
            />
          )}
        </DialogContent>
      </Dialog>

      {/* One-Time Recovery Codes Dialog */}
      <Dialog open={Boolean(generatedCodes)} onOpenChange={(open) => !open && setGeneratedCodes(null)}>
        <DialogContent className="sm:max-w-md bg-white rounded-2xl p-6">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">Your 2FA Recovery Codes</DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Save these codes now. They will not be shown again.
            </DialogDescription>
          </DialogHeader>
          {generatedCodes && (
            <RecoveryCodesDisplay
              codes={generatedCodes}
              confirmLabel="Done"
              onConfirmSaved={() => setGeneratedCodes(null)}
            />
          )}
        </DialogContent>
      </Dialog>

      {/* Sensitive Action Confirmation Dialog */}
      <Dialog open={Boolean(sensitiveAction)} onOpenChange={(open) => !open && setSensitiveAction(null)}>
        <DialogContent className="sm:max-w-sm bg-white rounded-2xl p-6">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">
              {sensitiveAction === 'DISABLE'
                ? 'Disable Two-Factor Authentication'
                : sensitiveAction === 'RESET'
                  ? 'Reset Authenticator Device'
                  : 'Regenerate Recovery Codes'}
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              {sensitiveAction === 'REGENERATE'
                ? 'This will invalidate all previously generated recovery codes.'
                : sensitiveAction === 'RESET'
                  ? 'This will invalidate your current authenticator and require scanning a new QR code.'
                  : 'Confirm your password and current OTP to disable 2FA.'}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSensitiveSubmit} className="space-y-3 pt-2">
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Current Password</Label>
              <Input
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="h-9 text-xs"
              />
            </div>
            {sensitiveAction !== 'RESET' && (
              <div className="space-y-1">
                <Label className="text-xs font-semibold">Current 6-Digit Authenticator OTP</Label>
                <Input
                  inputMode="numeric"
                  maxLength={6}
                  required
                  placeholder="000000"
                  value={confirmOtp}
                  onChange={(e) => setConfirmOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  className="h-9 text-center font-mono tracking-widest"
                />
              </div>
            )}
            {actionError && <p className="text-xs text-rose-600 font-medium">{actionError}</p>}
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setSensitiveAction(null)} className="text-xs">
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={actionLoading}
                className={sensitiveAction === 'DISABLE' ? 'bg-rose-600 hover:bg-rose-700 text-white text-xs' : 'bg-indigo-600 hover:bg-indigo-700 text-white text-xs'}
              >
                {actionLoading ? 'Processing...' : 'Confirm'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
