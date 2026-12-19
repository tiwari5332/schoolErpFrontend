import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, Eye, EyeOff, AlertCircle, ShieldAlert, ArrowRight, LogOut } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import authService from '@/api/services/authService';
import useAppStore, { useSchoolStore } from '@/store';
import { ROUTES } from '@/shared/constants/routes';
import { isFlutterOnlyPortalRole, resolvePostLoginLandingRoute } from '@/shared/utils/permissions';
import { clearAuthSession, getStoredAuthToken, getStoredRefreshToken } from '@/utils/authStorage';
import { getApiErrorMessage } from '@/utils/errorUtils';
import { toast } from '@/components/ui/Toast';

export function ForceChangePasswordForm() {
  const navigate = useNavigate();
  const token = useAppStore((s) => s.token);
  const user = useAppStore((s) => s.user);
  const permissions = useAppStore((s) => s.permissions);
  const passwordChangeDeadline = useAppStore((s) => s.passwordChangeDeadline);
  const setMustChangePassword = useAppStore((s) => s.setMustChangePassword);
  const clearSession = useAppStore((s) => s.clearSession);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!token) {
      navigate(ROUTES.LOGIN, { replace: true });
    }
  }, [token, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!currentPassword) {
      setError('Current temporary password is required.');
      return;
    }
    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword === currentPassword) {
      setError('New password must be different from your temporary password.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }

    try {
      setIsSubmitting(true);
      await authService.changePassword({
        currentPassword,
        newPassword,
      });
      setMustChangePassword(false, null);
      await useSchoolStore.getState().fetchMeOnce(true).catch(() => {});
      const latestState = useAppStore.getState();
      const targetUser = latestState.user || user;
      const targetPermissions = latestState.permissions || permissions;

      if (isFlutterOnlyPortalRole(targetUser, targetPermissions)) {
        const currentToken = getStoredAuthToken() || latestState.token || token;
        const currentRefresh = getStoredRefreshToken();
        await authService.logout(currentRefresh || undefined, currentToken || undefined).catch(() => {});
        clearAuthSession();
        clearSession();
        toast.info(
          'Password updated! Parent and Teacher accounts should now sign in on the EduPulse Flutter App / PWA.',
          6000,
        );
        navigate(ROUTES.LOGIN, { replace: true });
        return;
      }

      toast.success('Password updated successfully. Welcome!');
      navigate(resolvePostLoginLandingRoute(targetUser, targetPermissions), {
        replace: true,
      });
    } catch (err: any) {
      setError(getApiErrorMessage(err, 'Failed to change password. Please verify your current temporary password.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSignOut = () => {
    const currentToken = getStoredAuthToken() || token;
    const currentRefresh = getStoredRefreshToken();
    authService.logout(currentRefresh || undefined, currentToken || undefined).catch(() => {});
    clearAuthSession();
    clearSession();
    navigate(ROUTES.LOGIN, { replace: true });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-2.5 text-xs text-amber-900">
        <ShieldAlert className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-semibold">Temporary Password Change Required</p>
          <p className="text-amber-800 leading-relaxed">
            For your security, please set a new personal password before accessing the portal.
            {passwordChangeDeadline
              ? ` Temporary password deadline: ${new Date(passwordChangeDeadline).toLocaleString()}.`
              : ''}
          </p>
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="force-current-password" className="text-xs font-medium text-slate-700">
          Current / Temporary Password
        </Label>
        <div className="relative">
          <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input
            id="force-current-password"
            type={showCurrent ? 'text' : 'password'}
            placeholder="Enter temporary password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className="pl-10 pr-10"
            autoComplete="current-password"
          />
          <button
            type="button"
            onClick={() => setShowCurrent((v) => !v)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
          >
            {showCurrent ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="force-new-password" className="text-xs font-medium text-slate-700">
          New Password (min 8 characters)
        </Label>
        <div className="relative">
          <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input
            id="force-new-password"
            type={showNew ? 'text' : 'password'}
            placeholder="Create a strong password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="pl-10 pr-10"
            autoComplete="new-password"
          />
          <button
            type="button"
            onClick={() => setShowNew((v) => !v)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
          >
            {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="force-confirm-password" className="text-xs font-medium text-slate-700">
          Confirm New Password
        </Label>
        <div className="relative">
          <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input
            id="force-confirm-password"
            type={showNew ? 'text' : 'password'}
            placeholder="Re-enter new password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="pl-10"
            autoComplete="new-password"
          />
        </div>
      </div>

      {error && (
        <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg flex items-start gap-2 text-xs text-rose-700">
          <AlertCircle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <Button
        type="submit"
        disabled={isSubmitting}
        className="w-full gradient-indigo text-white shadow-colored-indigo"
        size="lg"
      >
        {isSubmitting ? 'Updating Password...' : (
          <>
            <span>Update Password &amp; Continue</span>
            <ArrowRight className="h-4 w-4 ml-2" />
          </>
        )}
      </Button>

      <div className="pt-2 border-t border-slate-100 text-center">
        <button
          type="button"
          onClick={handleSignOut}
          className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-rose-600 font-medium"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign out and switch account
        </button>
      </div>
    </form>
  );
}

export default ForceChangePasswordForm;
