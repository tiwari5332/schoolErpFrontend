import React, { useEffect, useState } from 'react';
import {
  ShieldCheck,
  KeyRound,
  AlertCircle,
  ArrowLeft,
  Loader2,
  LifeBuoy,
  CheckCircle2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import authService, { LoginResponse } from '@/api/services/authService';
import { getApiErrorMessage } from '@/utils/errorUtils';
import { TwoFactorSetupCard } from './TwoFactorSetupCard';
import { RecoveryCodesDisplay } from './RecoveryCodesDisplay';

export interface AuthChallengeState {
  mode: 'LOGIN_OTP' | 'ENROLL_REQUIRED';
  challengeToken: string;
  twoFactorPolicy: 'MANDATORY' | 'OPTIONAL';
  identifier: string;
  tenantSlug: string;
  rememberMe: boolean;
}

interface LoginTwoFactorStepProps {
  challenge: AuthChallengeState;
  onAuthenticated: (loginResponse: LoginResponse) => void;
  onBackToLogin: () => void;
}

export function LoginTwoFactorStep({
  challenge,
  onAuthenticated,
  onBackToLogin,
}: LoginTwoFactorStepProps) {
  const [subMode, setSubMode] = useState<'OTP' | 'RECOVERY' | 'LOST_PHONE' | 'ENROLL_CODES'>('OTP');
  const [otp, setOtp] = useState('');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [lostPassword, setLostPassword] = useState('');
  const [lostReason, setLostReason] = useState('');
  const [isLoading, setIsLoading] = useState(challenge.mode === 'ENROLL_REQUIRED');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [recoverySubmittedMsg, setRecoverySubmittedMsg] = useState<string | null>(null);

  // Enrollment state (for mandatory School Admin first-time setup)
  const [enrollData, setEnrollData] = useState<{ qrCodeDataUrl: string; manualEntryKey: string } | null>(null);
  const [generatedCodes, setGeneratedCodes] = useState<string[]>([]);
  const [pendingAuthResponse, setPendingAuthResponse] = useState<LoginResponse | null>(null);

  useEffect(() => {
    if (challenge.mode !== 'ENROLL_REQUIRED') return;
    let mounted = true;
    authService
      .startChallengeEnrollment(challenge.challengeToken)
      .then((res) => {
        if (mounted) {
          setErrorMsg(null);
          setEnrollData({
            qrCodeDataUrl: res.qrCodeDataUrl,
            manualEntryKey: res.manualEntryKey,
          });
        }
      })
      .catch((err) => {
        if (mounted) setErrorMsg(getApiErrorMessage(err, 'Failed to initialize 2FA setup. Please log in again.'));
      })
      .finally(() => {
        if (mounted) setIsLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [challenge.challengeToken, challenge.mode]);

  const handleVerifyMandatoryEnroll = async (code: string) => {
    try {
      setIsLoading(true);
      setErrorMsg(null);
      const res = await authService.verifyChallengeEnrollment(challenge.challengeToken, code);
      setGeneratedCodes(Array.isArray(res.recoveryCodes) ? res.recoveryCodes : []);
      setPendingAuthResponse(res);
      setSubMode('ENROLL_CODES');
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Invalid authenticator OTP. Please try again.'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(otp)) {
      setErrorMsg('Enter the 6-digit code from Google Authenticator.');
      return;
    }
    try {
      setIsLoading(true);
      setErrorMsg(null);
      const res = await authService.verifyChallengeOtp(challenge.challengeToken, otp);
      onAuthenticated(res);
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Invalid or expired OTP code.'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyRecoverySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recoveryCode.trim()) {
      setErrorMsg('Enter one of your saved recovery codes.');
      return;
    }
    try {
      setIsLoading(true);
      setErrorMsg(null);
      const res = await authService.verifyChallengeRecoveryCode(challenge.challengeToken, recoveryCode.trim());
      onAuthenticated(res);
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Invalid or already used recovery code.'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmitLostPhoneRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lostPassword || lostReason.trim().length < 5) {
      setErrorMsg('Enter your password and a brief reason (minimum 5 characters).');
      return;
    }
    try {
      setIsLoading(true);
      setErrorMsg(null);
      const res = await authService.submitRecoveryRequest({
        identifier: challenge.identifier,
        password: lostPassword,
        tenantSlug: challenge.tenantSlug,
        reason: lostReason.trim(),
      });
      setRecoverySubmittedMsg(
        res.message || 'Recovery request submitted. An authorized administrator will review it.',
      );
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Unable to submit recovery request.'));
    } finally {
      setIsLoading(false);
    }
  };

  if (challenge.mode === 'ENROLL_REQUIRED') {
    if (subMode === 'ENROLL_CODES' && pendingAuthResponse) {
      return (
        <div className="space-y-4">
          <RecoveryCodesDisplay
            codes={generatedCodes}
            confirmLabel="Complete Sign In to Dashboard"
            onConfirmSaved={() => onAuthenticated(pendingAuthResponse)}
          />
        </div>
      );
    }

    return (
      <div className="space-y-4">
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
          <strong>Mandatory Security Policy:</strong> School Administrators must configure Google Authenticator before accessing the ERP dashboard.
        </div>

        {enrollData ? (
          <TwoFactorSetupCard
            qrCodeDataUrl={enrollData.qrCodeDataUrl}
            manualEntryKey={enrollData.manualEntryKey}
            onVerifyOtp={handleVerifyMandatoryEnroll}
            canCancel={false}
            isSubmitting={isLoading}
            errorMsg={errorMsg}
          />
        ) : (
          <div className="py-8 flex flex-col items-center gap-2 text-xs text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
            Generating secure 2FA enrollment...
          </div>
        )}

        <Button
          type="button"
          variant="ghost"
          onClick={onBackToLogin}
          className="w-full h-9 text-xs text-slate-600 gap-1.5"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Login
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="p-3.5 rounded-xl bg-indigo-50/70 border border-indigo-200 flex items-start gap-2.5">
        <ShieldCheck className="h-5 w-5 text-indigo-600 shrink-0 mt-0.5" />
        <div className="text-xs text-indigo-950">
          <p className="font-bold">Two-Factor Verification Required</p>
          <p className="text-indigo-800 mt-0.5">
            {subMode === 'OTP'
              ? 'Open Google Authenticator and enter the current 6-digit verification code.'
              : subMode === 'RECOVERY'
                ? 'Enter one of your single-use 2FA recovery codes.'
                : 'Submit an audited 2FA reset request if you lost both your phone and recovery codes.'}
          </p>
        </div>
      </div>

      {subMode === 'OTP' && (
        <form onSubmit={handleVerifyOtpSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="login-totp-otp" className="text-xs font-semibold text-slate-700">
              Authenticator 6-Digit Code
            </Label>
            <Input
              id="login-totp-otp"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder="000000"
              value={otp}
              onChange={(e) => {
                setOtp(e.target.value.replace(/\D/g, '').slice(0, 6));
                setErrorMsg(null);
              }}
              className="h-12 text-center font-mono text-xl tracking-[0.45em]"
            />
          </div>

          {errorMsg && (
            <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <Button
            type="submit"
            disabled={isLoading || otp.length !== 6}
            className="w-full h-11 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold gap-2"
          >
            {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
            Verify &amp; Sign In
          </Button>
        </form>
      )}

      {subMode === 'RECOVERY' && (
        <form onSubmit={handleVerifyRecoverySubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="login-recovery-code" className="text-xs font-semibold text-slate-700">
              Single-Use Recovery Code
            </Label>
            <Input
              id="login-recovery-code"
              placeholder="XXXX-XXXX-XX"
              value={recoveryCode}
              onChange={(e) => {
                setRecoveryCode(e.target.value.toUpperCase());
                setErrorMsg(null);
              }}
              className="h-11 text-center font-mono text-sm tracking-widest uppercase"
            />
          </div>

          {errorMsg && (
            <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <Button
            type="submit"
            disabled={isLoading || !recoveryCode.trim()}
            className="w-full h-11 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold gap-2"
          >
            {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
            Verify Recovery Code
          </Button>
        </form>
      )}

      {subMode === 'LOST_PHONE' && (
        <form onSubmit={handleSubmitLostPhoneRequest} className="space-y-3">
          {recoverySubmittedMsg ? (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>{recoverySubmittedMsg}</span>
            </div>
          ) : (
            <>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-700">Confirm Account Password</Label>
                <Input
                  type="password"
                  placeholder="Enter your password"
                  value={lostPassword}
                  onChange={(e) => setLostPassword(e.target.value)}
                  className="h-10 text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-700">Reason for 2FA Reset</Label>
                <Input
                  placeholder="e.g. Lost phone and recovery codes unavailable"
                  value={lostReason}
                  onChange={(e) => setLostReason(e.target.value)}
                  className="h-10 text-xs"
                />
              </div>
              {errorMsg && (
                <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}
              <Button
                type="submit"
                disabled={isLoading}
                className="w-full h-10 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold gap-1.5"
              >
                {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <LifeBuoy className="h-4 w-4" />}
                Submit Authorized Recovery Request
              </Button>
            </>
          )}
        </form>
      )}

      <div className="flex flex-col gap-1.5 pt-1 border-t border-slate-100">
        {subMode !== 'RECOVERY' && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setSubMode('RECOVERY');
              setErrorMsg(null);
            }}
            className="text-xs text-indigo-600 hover:text-indigo-700"
          >
            Use a recovery code instead
          </Button>
        )}
        {subMode !== 'OTP' && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setSubMode('OTP');
              setErrorMsg(null);
            }}
            className="text-xs text-indigo-600 hover:text-indigo-700"
          >
            Back to Authenticator OTP
          </Button>
        )}
        {subMode !== 'LOST_PHONE' && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setSubMode('LOST_PHONE');
              setErrorMsg(null);
            }}
            className="text-xs text-amber-700 hover:text-amber-800"
          >
            Lost your phone &amp; recovery codes?
          </Button>
        )}
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onBackToLogin}
          className="text-xs text-slate-500 gap-1.5"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Login
        </Button>
      </div>
    </div>
  );
}
