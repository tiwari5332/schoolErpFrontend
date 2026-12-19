import React from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { ShieldAlert, ArrowLeft, LogOut, Smartphone } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import AuthPageSkelton from '@/components/Loaders/AuthPageSkelton';
import { ROUTES } from '@/shared/constants/routes';
import { usePermission } from '@/shared/hooks/usePermission';
import { isFlutterOnlyPortalRole, resolvePostLoginLandingRoute } from '@/shared/utils/permissions';
import authService from '@/api/services/authService';
import { clearAuthSession, getStoredAuthToken, getStoredRefreshToken } from '@/utils/authStorage';
import useAppStore, { useSchoolStore } from '@/store';

interface RequirePermissionProps {
  anyOf?: readonly string[];
  allOf?: readonly string[];
  redirectToResolved?: boolean;
  children: React.ReactNode;
}

export function RequirePermission({ anyOf, allOf, redirectToResolved = false, children }: RequirePermissionProps) {
  const navigate = useNavigate();
  const token = useAppStore((s) => s.token);
  const mustChangePassword = useAppStore((s) => s.mustChangePassword);
  const meLoaded = useSchoolStore((s) => s.meLoaded);
  const { canAny, canAll, isSuperAdmin, permissions, roleName, user } = usePermission();

  if (!token) {
    return <Navigate to={ROUTES.LOGIN} replace />;
  }

  if (isFlutterOnlyPortalRole(user, permissions)) {
    const handleSignOut = () => {
      const currentToken = getStoredAuthToken() || token;
      const currentRefresh = getStoredRefreshToken();
      authService.logout(currentRefresh || undefined, currentToken || undefined).catch(() => {});
      clearAuthSession();
      useAppStore.getState().clearSession();
      navigate(ROUTES.LOGIN, { replace: true });
    };

    return (
      <div className="min-h-[60vh] flex items-center justify-center p-6">
        <Card className="max-w-md w-full border border-indigo-200/80 shadow-lg rounded-2xl bg-white">
          <CardContent className="p-8 text-center space-y-4">
            <div className="h-14 w-14 rounded-2xl bg-indigo-50 text-indigo-600 border border-indigo-100 flex items-center justify-center mx-auto">
              <Smartphone className="h-7 w-7" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-lg font-bold text-slate-900">EduPulse Flutter App / PWA Only</h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                Parent and Teacher portals are available exclusively on the EduPulse Flutter Mobile / PWA App. Web access is reserved for School Administration.
              </p>
            </div>
            <Button
              onClick={handleSignOut}
              className="gap-2 bg-rose-600 hover:bg-rose-700 text-white text-xs rounded-xl"
            >
              <LogOut className="h-4 w-4" />
              Sign Out
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (mustChangePassword) {
    return <Navigate to={ROUTES.CHANGE_PASSWORD} replace />;
  }

  if (!meLoaded && permissions.length === 0 && !isSuperAdmin) {
    return <AuthPageSkelton />;
  }

  const allowed =
    anyOf && anyOf.length > 0
      ? canAny(anyOf)
      : allOf && allOf.length > 0
        ? canAll(allOf)
        : true;

  if (!allowed) {
    const landingRoute = resolvePostLoginLandingRoute(user, permissions);
    if (redirectToResolved && landingRoute !== ROUTES.ADMIN_DASHBOARD) {
      return <Navigate to={landingRoute} replace />;
    }
    return (
      <div className="min-h-[60vh] flex items-center justify-center p-6">
        <Card className="max-w-md w-full border border-rose-200/80 shadow-lg rounded-2xl bg-white">
          <CardContent className="p-8 text-center space-y-4">
            <div className="h-14 w-14 rounded-2xl bg-rose-50 text-rose-600 border border-rose-100 flex items-center justify-center mx-auto">
              <ShieldAlert className="h-7 w-7" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-lg font-bold text-slate-900">Access Restricted</h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                Your current role (<span className="font-semibold text-slate-800">{roleName}</span>) does not include permission to open this workspace.
              </p>
            </div>
            <Button
              onClick={() => navigate(landingRoute, { replace: true })}
              className="gap-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs rounded-xl"
            >
              <ArrowLeft className="h-4 w-4" />
              Go to Permitted Workspace
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return <>{children}</>;
}

export default RequirePermission;
