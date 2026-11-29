import React, { useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Mail,
  Eye,
  EyeOff,
  Lock,
  ArrowRight,
  AlertCircle,
  School,
  Search,
  ChevronDown,
  Check,
  Loader2,
} from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Button } from '@/components/ui/button';
import { ROUTES } from '@/shared/constants/routes';
import { useLoginForm } from '../hooks/useLoginForm';
import { AUTH_TEXT } from '../constants/text';
import { LoginTwoFactorStep } from './LoginTwoFactorStep';

export function LoginForm() {
  const navigate = useNavigate();
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  const {
    formData,
    setFormData,
    errors,
    setErrors,
    showPassword,
    setShowPassword,
    isLoading,
    handleSubmit,
    authChallenge,
    setAuthChallenge,
    completeTwoFactorLogin,
    // Tenant dropdown and debounced search bindings
    filteredTenants,
    selectedTenant,
    selectTenant,
    isLoadingTenants,
    tenantSearchQuery,
    setTenantSearchQuery,
    isTenantDropdownOpen,
    setIsTenantDropdownOpen,
  } = useLoginForm();

  // Close dropdown on click outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsTenantDropdownOpen(false);
      }
    }
    if (isTenantDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isTenantDropdownOpen, setIsTenantDropdownOpen]);

  if (authChallenge) {
    return (
      <LoginTwoFactorStep
        challenge={authChallenge}
        onAuthenticated={completeTwoFactorLogin}
        onBackToLogin={() => setAuthChallenge(null)}
      />
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* ─── Tenant / School Search Dropdown (Debounced) ───────── */}
      <div className="space-y-2" ref={dropdownRef}>
        <Label htmlFor="tenant-dropdown" className="text-sm font-medium text-slate-700">
          School / Organization
        </Label>

        <div className="relative">
          {/* Trigger button */}
          <button
            type="button"
            id="tenant-dropdown"
            onClick={() => setIsTenantDropdownOpen(!isTenantDropdownOpen)}
            className={`w-full h-10 px-3 py-2 text-left bg-white border rounded-md shadow-sm flex items-center justify-between text-sm transition-colors ${
              errors.tenantId
                ? 'border-rose-500 focus:border-rose-500 ring-1 ring-rose-500'
                : 'border-slate-300 hover:border-slate-400 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500'
            }`}
          >
            <div className="flex items-center gap-2.5 truncate">
              <School className="h-4 w-4 text-indigo-600 shrink-0" />
              {selectedTenant ? (
                <span className="font-medium text-slate-800 truncate">{selectedTenant.name}</span>
              ) : (
                <span className="text-slate-400 truncate">Select your school / organization...</span>
              )}
            </div>
            <ChevronDown
              className={`h-4 w-4 text-slate-400 transition-transform duration-200 shrink-0 ${
                isTenantDropdownOpen ? 'rotate-180 text-indigo-600' : ''
              }`}
            />
          </button>

          {/* Search Dropdown Popover */}
          {isTenantDropdownOpen && (
            <div className="absolute z-50 left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden animate-in fade-in-50 zoom-in-95 duration-150">
              {/* Search Input Header */}
              <div className="p-2.5 border-b border-slate-100 bg-slate-50/70">
                <div className="relative">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="text"
                    autoFocus
                    placeholder="Search school name..."
                    value={tenantSearchQuery}
                    onChange={(e) => setTenantSearchQuery(e.target.value)}
                    className="w-full h-8 pl-8 pr-8 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 text-slate-800 placeholder-slate-400"
                  />
                  {isLoadingTenants && (
                    <Loader2 className="absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-indigo-500 animate-spin" />
                  )}
                </div>
              </div>

              {/* Tenants Results List (Shows only name) */}
              <div className="max-h-56 overflow-y-auto divide-y divide-slate-100">
                {filteredTenants.length > 0 ? (
                  filteredTenants.map((tenant) => {
                    const isSelected = formData.tenantId === tenant.id;
                    return (
                      <button
                        key={tenant.id}
                        type="button"
                        onClick={() => selectTenant(tenant)}
                        className={`w-full px-3 py-2.5 text-left flex items-center justify-between transition-colors ${
                          isSelected
                            ? 'bg-indigo-50 text-indigo-900 font-medium'
                            : 'hover:bg-slate-50 text-slate-700'
                        }`}
                      >
                        <span className="text-xs font-medium truncate pr-2">
                          {tenant.name}
                        </span>
                        {isSelected && <Check className="h-4 w-4 text-indigo-600 shrink-0" />}
                      </button>
                    );
                  })
                ) : (
                  <div className="p-4 text-center">
                    <p className="text-xs text-slate-500">
                      {isLoadingTenants
                        ? 'Loading schools...'
                        : 'No schools found matching your search.'}
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {errors.tenantId && (
          <div className="flex items-center gap-1 text-xs text-rose-600">
            <AlertCircle className="h-3 w-3 shrink-0" />
            <span>{errors.tenantId}</span>
          </div>
        )}
      </div>

      {/* ─── Mobile Number / User ID ─────────────────────────── */}
      <div className="space-y-2">
        <Label htmlFor="email">{AUTH_TEXT.LOGIN.ID_EMAIL_LABEL}</Label>
        <div className="relative">
          <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input
            id="email"
            type="text"
            placeholder={AUTH_TEXT.LOGIN.ID_EMAIL_PLACEHOLDER}
            value={formData.email}
            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
            className={`pl-10 ${errors.email || errors.submit ? 'border-rose-500 focus:border-rose-500 focus:ring-rose-500' : ''}`}
          />
        </div>
        {errors.email && (
          <div className="flex items-center gap-1 text-xs text-rose-600">
            <AlertCircle className="h-3 w-3 shrink-0" />
            <span>{errors.email}</span>
          </div>
        )}
      </div>

      {/* ─── Password ────────────────────────────────────────── */}
      <div className="space-y-2">
        <Label htmlFor="password">{AUTH_TEXT.LOGIN.PASSWORD_LABEL}</Label>
        <div className="relative">
          <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input
            id="password"
            type={showPassword ? 'text' : 'password'}
            placeholder={AUTH_TEXT.LOGIN.PASSWORD_PLACEHOLDER}
            value={formData.password}
            onChange={(e) => setFormData({ ...formData, password: e.target.value })}
            className={`pl-10 pr-10 ${errors.password || errors.submit ? 'border-rose-500 focus:border-rose-500 focus:ring-rose-500' : ''}`}
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
          >
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
        {errors.password && (
          <div className="flex items-center gap-1 text-xs text-rose-600">
            <AlertCircle className="h-3 w-3 shrink-0" />
            <span>{errors.password}</span>
          </div>
        )}
      </div>

      {/* ─── Remember Me & Forgot Password ───────────────────── */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Checkbox
              id="remember"
              checked={formData.rememberMe}
              onCheckedChange={(checked) =>
                setFormData({ ...formData, rememberMe: checked as boolean })
              }
            />
            <Label htmlFor="remember" className="text-sm cursor-pointer select-none">
              {AUTH_TEXT.LOGIN.REMEMBER_ME}
            </Label>
          </div>
          <button
            type="button"
            onClick={() => {
              setErrors({});
              navigate(ROUTES.FORGOT_PASSWORD);
            }}
            className="text-sm text-indigo-600 hover:text-indigo-700"
          >
            {AUTH_TEXT.LOGIN.FORGOT_PASSWORD}
          </button>
        </div>
      </div>

      {/* ─── Submit Button ───────────────────────────────────── */}
      <Button
        type="submit"
        disabled={isLoading}
        className="w-full gradient-indigo text-white shadow-colored-indigo hover:scale-[1.02] transition-all duration-200"
        size="lg"
      >
        {isLoading ? (
          <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></div>
        ) : (
          <>
            <span>{AUTH_TEXT.LOGIN.SIGN_IN_BTN}</span>
            <ArrowRight className="h-4 w-4 ml-2" />
          </>
        )}
      </Button>

      {/* ─── Global Error Banner ─────────────────────────────── */}
      {errors.submit && (
        <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg flex items-start gap-2 text-xs text-rose-700 mt-2">
          <AlertCircle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
          <span>{errors.submit}</span>
        </div>
      )}
    </form>
  );
}

export default LoginForm;
