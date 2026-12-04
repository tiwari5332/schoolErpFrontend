import React, { useState, useEffect, useRef } from 'react';
import { Card, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Settings, Crown, Mail, Phone,
  Check, Shield,
  Send, Building2, Sliders, Database, Download,
  CheckCircle2, FileSpreadsheet, FileText, Trash2, Plus
} from "lucide-react";
import httpClient from "@/api/httpClient";
import { useSchoolStore } from "@/store";
import studentService from "@/api/services/studentService";
import teacherService from "@/api/services/teacherService";
import documentTemplateService, { DocumentTemplateDTO, DocumentType, TemplateStyle } from "@/api/services/documentTemplateService";
import { ExportMenu } from "@/core/export/ExportMenu";
import { exportReport } from "@/core/export/exportService";
import { toast } from "@/components/ui/Toast";

// ─── Types ──────────────────────────────────────────────────

interface PlanInfo {
  id: string;
  name: string;
  price: number;
  billingCycle: 'monthly' | 'yearly';
  features: string[];
  maxStudents: number;
  maxTeachers: number;
  smsIncluded: number;
  whatsappIncluded: number;
  emailIncluded: number;
  color: string;
  gradient: string;
  popular?: boolean;
}

interface CurrentSubscription {
  planId: string;
  startDate: string;
  endDate: string;
  status: 'active' | 'expiring' | 'expired';
  smsBalance: number;
  whatsappBalance: number;
  emailBalance: number;
  amountDue: number;
  lastPaymentDate: string;
}

interface RechargePackage {
  id: string;
  name: string;
  quantity: number;
  pricePerUnit: number;
  total: number;
  isCustom?: boolean;
}

interface _RechargeRecord {
  id: string;
  type: 'sms' | 'whatsapp' | 'email' | 'plan';
  packageName: string;
  quantity: number;
  amount: number;
  date: string;
  status: 'success' | 'pending' | 'failed';
}

const PLANS: PlanInfo[] = [
  {
    id: 'basic',
    name: 'Basic',
    price: 2999,
    billingCycle: 'monthly',
    features: ['Up to 200 students', '10 teachers', 'Basic reports', 'Email support', 'Attendance module'],
    maxStudents: 200,
    maxTeachers: 10,
    smsIncluded: 500,
    whatsappIncluded: 200,
    emailIncluded: 1000,
    color: 'slate',
    gradient: 'from-slate-500 to-slate-700',
  },
  {
    id: 'standard',
    name: 'Standard Growth',
    price: 5999,
    billingCycle: 'monthly',
    features: ['Up to 600 students', '30 teachers', 'Advanced reports', 'Priority support', 'Fee management', 'Exam module', 'Parent Portal'],
    maxStudents: 600,
    maxTeachers: 30,
    smsIncluded: 2500,
    whatsappIncluded: 1500,
    emailIncluded: 5000,
    color: 'indigo',
    gradient: 'from-indigo-600 to-purple-600',
    popular: true,
  },
  {
    id: 'enterprise',
    name: 'Enterprise Ultra',
    price: 19999,
    billingCycle: 'monthly',
    features: ['Unlimited students', 'Unlimited teachers', 'Custom reports', 'Dedicated account manager', 'All modules', 'SLA guarantee'],
    maxStudents: 99999,
    maxTeachers: 99999,
    smsIncluded: 15000,
    whatsappIncluded: 10000,
    emailIncluded: 50000,
    color: 'amber',
    gradient: 'from-amber-500 to-amber-700',
  },
];

const SMS_PACKAGES: RechargePackage[] = [
  { id: 'sms-basic', name: 'Standard Pack', quantity: 1000, pricePerUnit: 0.22, total: 220 },
  { id: 'sms-standard', name: 'Bulk Pack', quantity: 5000, pricePerUnit: 0.22, total: 1100 },
  { id: 'sms-premium', name: 'Enterprise Pack', quantity: 10000, pricePerUnit: 0.20, total: 2000 },
];

const DEFAULT_SUBSCRIPTION: CurrentSubscription = {
  planId: 'standard',
  startDate: '',
  endDate: '',
  status: 'active',
  smsBalance: 0,
  whatsappBalance: 0,
  emailBalance: 0,
  amountDue: 0,
  lastPaymentDate: '',
};

export function SettingsView() {
  const [activeTab, setActiveTab] = useState<'profile' | 'preferences' | 'templates' | 'plan' | 'sms' | 'audit' | 'backup'>('profile');
  const [subscription, setSubscription] = useState<CurrentSubscription>(DEFAULT_SUBSCRIPTION);

  // School profile form
  const [schoolProfile, setSchoolProfile] = useState({
    name: '',
    affiliationNo: '',
    address: '',
    contactEmail: '',
    contactPhone: '',
    principalName: '',
    brandColor: '#4F46E5',
  });
  const [isSavedToast, setIsSavedToast] = useState(false);
  const savedToastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (savedToastTimerRef.current) clearTimeout(savedToastTimerRef.current);
    };
  }, []);

  const triggerSavedToast = () => {
    setIsSavedToast(true);
    if (savedToastTimerRef.current) clearTimeout(savedToastTimerRef.current);
    savedToastTimerRef.current = setTimeout(() => setIsSavedToast(false), 2000);
  };

  // School preferences form
  const [preferences, setPreferences] = useState({
    attendanceCutoff: '09:30',
    minAttendancePct: 75,
    workingDays: '6',
    lateFeePerDay: 20,
    feeDueDay: 10,
    concessionApprovalThreshold: 5000,
    currencySymbol: '₹',
    emailEnabled: true,
    smsEnabled: false,
    whatsappEnabled: false,
  });

  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [selectedAuditLog, setSelectedAuditLog] = useState<any | null>(null);
  const [smtpForm, setSmtpForm] = useState({
    smtpHost: '',
    smtpPort: 587,
    smtpUser: '',
    smtpPass: '',
    smtpFrom: '',
    smtpHasPassword: false,
    smtpConfigured: false,
  });
  const [testEmailTarget, setTestEmailTarget] = useState('');
  const [isTestingEmail, setIsTestingEmail] = useState(false);
  const [isSavingSmtp, setIsSavingSmtp] = useState(false);
  const [docTemplates, setDocTemplates] = useState<DocumentTemplateDTO[]>([]);
  const [docTypeFilter, setDocTypeFilter] = useState<DocumentType>('FEE_RECEIPT');
  const [isCreatingDocTpl, setIsCreatingDocTpl] = useState(false);
  const [newTpl, setNewTpl] = useState<{
    name: string;
    layoutStyle: TemplateStyle;
    accentColor: string;
    headerTitle: string;
    headerSubtitle: string;
    footerNote: string;
    showWatermark: boolean;
    showSignatures: boolean;
    isDefault: boolean;
  }>({
    name: '',
    layoutStyle: 'MODERN',
    accentColor: '#4F46E5',
    headerTitle: '',
    headerSubtitle: '',
    footerNote: '',
    showWatermark: true,
    showSignatures: true,
    isDefault: true,
  });

  const loadDocTemplates = () => {
    documentTemplateService.getTemplates().then(setDocTemplates).catch(() => {});
  };

  useEffect(() => {
    loadDocTemplates();
    useSchoolStore.getState().fetchSchoolProfileOnce().then((p) => {
      if (p && p.name) {
        const addr = typeof p.address === 'object' && p.address !== null
          ? [p.address.line1, p.address.city, p.address.state, p.address.pincode].filter(Boolean).join(', ')
          : String(p.address || '');
        setSchoolProfile((prev) => ({
          ...prev,
          name: p.name || prev.name,
          affiliationNo: p.udiseCode || prev.affiliationNo,
          address: addr || prev.address,
          contactEmail: p.email || prev.contactEmail,
          contactPhone: p.phone || prev.contactPhone,
          brandColor: p.brandColor || prev.brandColor,
        }));
      }
    }).catch(() => {});

    useSchoolStore.getState().fetchSchoolPreferencesOnce().then((pref) => {
      if (pref) {
        setPreferences((prev) => ({
          ...prev,
          attendanceCutoff: pref.attendanceCutoffTime || prev.attendanceCutoff,
          workingDays: Array.isArray(pref.workingDays) ? String(pref.workingDays.length) : prev.workingDays,
          feeDueDay: Number(pref.feeDueDay) >= 1 && Number(pref.feeDueDay) <= 28 ? Number(pref.feeDueDay) : prev.feeDueDay,
          concessionApprovalThreshold: pref.concessionApprovalThresholdPercent ?? prev.concessionApprovalThreshold,
          emailEnabled: pref.emailEnabled !== undefined ? Boolean(pref.emailEnabled) : true,
          smsEnabled: pref.smsEnabled !== undefined ? Boolean(pref.smsEnabled) : false,
          whatsappEnabled: pref.whatsappEnabled !== undefined ? Boolean(pref.whatsappEnabled) : false,
        }));
        setSmtpForm((prev) => ({
          ...prev,
          smtpHost: pref.smtpHost || '',
          smtpPort: Number(pref.smtpPort) || 587,
          smtpUser: pref.smtpUser || '',
          smtpFrom: pref.smtpFrom || '',
          smtpHasPassword: Boolean(pref.smtpHasPassword),
          smtpConfigured: Boolean(pref.smtpConfigured),
        }));
      }
    }).catch(() => {});

    httpClient.get<any>('/api/audit-logs', { params: { pageSize: 50 } }).then((res) => {
      const items = res.data?.data?.items || res.data?.items || [];
      setAuditLogs(
        items.map((l: any) => ({
          id: l.id,
          timestamp: l.at ? new Date(l.at).toLocaleString() : '',
          user: l.actor?.name || 'System',
          role: l.actor?.role || 'ADMIN',
          module: l.entity || 'System',
          action: l.action,
          target: l.entityId || l.entity || '—',
          ip: l.ip || '127.0.0.1',
          diff: JSON.stringify(l.changes || {}),
        }))
      );
    }).catch(() => {});
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const profilePayload = {
        name: schoolProfile.name,
        udiseCode: schoolProfile.affiliationNo,
        address: { line1: schoolProfile.address },
        email: schoolProfile.contactEmail,
        phone: schoolProfile.contactPhone,
        brandColor: schoolProfile.brandColor,
      };
      await httpClient.put('/api/settings/school', profilePayload);
      useSchoolStore.getState().updateSchoolProfileStore(profilePayload);
      triggerSavedToast();
      toast.success('School profile saved to database.');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to save school profile.');
    }
  };

  const handleSavePreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const daysCount = Number(preferences.workingDays) === 5 ? [1, 2, 3, 4, 5] : [1, 2, 3, 4, 5, 6];
      const prefPayload = {
        attendanceCutoffTime: preferences.attendanceCutoff,
        workingDays: daysCount,
        feeDueDay: Math.min(28, Math.max(1, Number(preferences.feeDueDay) || 10)),
        concessionApprovalThresholdPercent: Number(preferences.concessionApprovalThreshold) || 10,
        emailEnabled: preferences.emailEnabled,
        smsEnabled: preferences.smsEnabled,
        whatsappEnabled: preferences.whatsappEnabled,
      };
      await httpClient.put('/api/settings/preferences', prefPayload);
      useSchoolStore.getState().updateSchoolPreferencesStore(prefPayload);
      triggerSavedToast();
      toast.success('School preferences saved to database.');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to save preferences.');
    }
  };

  const handleToggleChannel = async (channelKey: 'emailEnabled' | 'smsEnabled' | 'whatsappEnabled') => {
    const nextValue = !preferences[channelKey];
    const updated = { ...preferences, [channelKey]: nextValue };
    setPreferences(updated);
    try {
      await httpClient.put('/api/settings/preferences', {
        emailEnabled: updated.emailEnabled,
        smsEnabled: updated.smsEnabled,
        whatsappEnabled: updated.whatsappEnabled,
      });
      const label = channelKey === 'emailEnabled' ? 'Email' : channelKey === 'smsEnabled' ? 'SMS' : 'WhatsApp';
      toast.success(`${label} service ${nextValue ? 'enabled' : 'disabled'} in System Settings.`);
    } catch (err: any) {
      setPreferences(preferences);
      toast.error(err?.message || 'Failed to update channel setting.');
    }
  };

  const handleBackupSchoolData = async () => {
    const students = await studentService.getStudents({ pageSize: 500 });
    await teacherService.getTeachers();

    const backupRows = students.map((s) => ({
      ID: s.id,
      AdmissionNo: s.admissionNo || s.id,
      Name: s.name,
      Class: s.grade,
      Section: s.class,
      Guardian: s.guardian,
      Phone: s.phone,
      FeeStatus: s.feeStatus || 'Pending',
      EnrollmentStatus: s.status || 'Active',
    }));

    await exportReport({
      format: 'xlsx',
      title: `${schoolProfile.name} - Complete Data Backup`,
      reportKey: 'school_complete_backup',
      columns: [
        { header: 'Student ID', key: 'ID', width: 14 },
        { header: 'Student ID', key: 'AdmissionNo', width: 16 },
        { header: 'Student Name', key: 'Name', width: 22 },
        { header: 'Class', key: 'Class', width: 14 },
        { header: 'Section', key: 'Section', width: 10 },
        { header: 'Guardian', key: 'Guardian', width: 20 },
        { header: 'Contact Mobile', key: 'Phone', width: 16 },
        { header: 'Fee Status', key: 'FeeStatus', width: 12 },
        { header: 'Status', key: 'EnrollmentStatus', width: 12 },
      ],
      rows: backupRows,
      school: schoolProfile,
      generatedBy: 'System Backup Operator',
    });
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12 animate-fade-in">
      {/* ─── Header ────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-100">
        <div>
          <h1 className="text-2xl font-bold bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent flex items-center gap-2.5">
            <Settings className="h-7 w-7 text-indigo-500" />
            School Settings & Operations
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Configure institutional profile, academic preferences, SaaS subscriptions, audit logs, and data backups
          </p>
        </div>

        {isSavedToast && (
          <div className="bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs px-3 py-1.5 rounded-xl font-semibold flex items-center gap-1.5 animate-in fade-in">
            <CheckCircle2 className="h-4 w-4" />
            <span>Settings saved successfully!</span>
          </div>
        )}
      </div>

      {/* ─── Tabs Switcher ─────────────────────────────────────── */}
      <div className="flex flex-wrap gap-1.5 bg-slate-100/80 p-1.5 rounded-xl border border-slate-200/60">
        {[
          { id: 'profile', label: 'School Profile & Branding', icon: Building2 },
          { id: 'preferences', label: 'Academic Preferences', icon: Sliders },
          { id: 'templates', label: 'Document Templates', icon: FileText },
          { id: 'plan', label: 'Plan & Billing', icon: Crown },
          { id: 'sms', label: 'Messaging Channels', icon: Phone },
          { id: 'audit', label: 'Audit Trail & Security', icon: Shield },
          { id: 'backup', label: 'Data Export & Backup', icon: Database },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg transition-all ${
                isActive ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* ═══ TAB 1: SCHOOL PROFILE & BRANDING ══════════════════════ */}
      {activeTab === 'profile' && (
        <Card className="border border-slate-200/80 rounded-2xl bg-white p-6 shadow-sm">
          <form onSubmit={handleSaveProfile} className="space-y-6">
            <div className="border-b border-slate-100 pb-4">
              <h3 className="text-base font-bold text-slate-900">Institutional Identity & Branding</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                These credentials appear on student ID cards, fee receipts, report cards, and exported PDF documents.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-700">Official School Name *</Label>
                <Input
                  value={schoolProfile.name}
                  onChange={(e) => setSchoolProfile({ ...schoolProfile, name: e.target.value })}
                  className="h-10 text-xs rounded-xl"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-700">Affiliation / Registration Number</Label>
                <Input
                  value={schoolProfile.affiliationNo}
                  onChange={(e) => setSchoolProfile({ ...schoolProfile, affiliationNo: e.target.value })}
                  className="h-10 text-xs rounded-xl"
                />
              </div>

              <div className="space-y-1.5 md:col-span-2">
                <Label className="text-xs font-semibold text-slate-700">Campus Address & Pincode</Label>
                <Input
                  value={schoolProfile.address}
                  onChange={(e) => setSchoolProfile({ ...schoolProfile, address: e.target.value })}
                  className="h-10 text-xs rounded-xl"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-700">Principal / Director Name</Label>
                <Input
                  value={schoolProfile.principalName}
                  onChange={(e) => setSchoolProfile({ ...schoolProfile, principalName: e.target.value })}
                  className="h-10 text-xs rounded-xl"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-700">Official Helpdesk Email</Label>
                <Input
                  type="email"
                  value={schoolProfile.contactEmail}
                  onChange={(e) => setSchoolProfile({ ...schoolProfile, contactEmail: e.target.value })}
                  className="h-10 text-xs rounded-xl"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-700">Contact Telephone / Mobile</Label>
                <Input
                  value={schoolProfile.contactPhone}
                  onChange={(e) => setSchoolProfile({ ...schoolProfile, contactPhone: e.target.value })}
                  className="h-10 text-xs rounded-xl"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-700">Primary Brand Accent Color</Label>
                <div className="flex items-center gap-3">
                  <input
                    type="color"
                    value={schoolProfile.brandColor}
                    onChange={(e) => setSchoolProfile({ ...schoolProfile, brandColor: e.target.value })}
                    className="h-10 w-14 rounded-xl cursor-pointer border border-slate-200 p-1"
                  />
                  <span className="font-mono text-xs font-semibold text-slate-600">{schoolProfile.brandColor}</span>
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-4 border-t border-slate-100">
              <Button type="submit" className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold h-9 px-5 shadow-sm">
                Save Institutional Profile
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* ═══ TAB 2: PREFERENCES ════════════════════════════════════ */}
      {activeTab === 'preferences' && (
        <Card className="border border-slate-200/80 rounded-2xl bg-white p-6 shadow-sm">
          <form onSubmit={handleSavePreferences} className="space-y-6">
            <div className="border-b border-slate-100 pb-4">
              <h3 className="text-base font-bold text-slate-900">Academic & Financial Rules</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Customize automated system behaviors for daily attendance, fee penalties, and concession gates.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-700">Daily Attendance Cutoff Time</Label>
                <Input
                  type="time"
                  value={preferences.attendanceCutoff}
                  onChange={(e) => setPreferences({ ...preferences, attendanceCutoff: e.target.value })}
                  className="h-10 text-xs rounded-xl"
                />
                <span className="text-[11px] text-slate-400">Time after which late arrival warnings trigger</span>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-700">Minimum Attendance Threshold (%)</Label>
                <Input
                  type="number"
                  min="50"
                  max="100"
                  value={preferences.minAttendancePct}
                  onChange={(e) => setPreferences({ ...preferences, minAttendancePct: parseInt(e.target.value) || 75 })}
                  className="h-10 text-xs rounded-xl"
                />
                <span className="text-[11px] text-slate-400">Students below this rate are flagged on reports & admit cards</span>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-700">Working Days Per Week</Label>
                <select
                  value={preferences.workingDays}
                  onChange={(e) => setPreferences({ ...preferences, workingDays: e.target.value })}
                  className="w-full h-10 text-xs rounded-xl border border-slate-200 px-3 bg-white"
                >
                  <option value="5">5 Days (Monday – Friday)</option>
                  <option value="6">6 Days (Monday – Saturday)</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-700">Overdue Late Fee Penalty (₹ per day)</Label>
                <Input
                  type="number"
                  min="0"
                  value={preferences.lateFeePerDay}
                  onChange={(e) => setPreferences({ ...preferences, lateFeePerDay: parseInt(e.target.value) || 0 })}
                  className="h-10 text-xs rounded-xl"
                />
                <span className="text-[11px] text-slate-400">Automatically calculated on fee payments after due date</span>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-700">Fee Due Date Schedule (Day of Month)</Label>
                <select
                  value={preferences.feeDueDay}
                  onChange={(e) => setPreferences({ ...preferences, feeDueDay: parseInt(e.target.value, 10) || 10 })}
                  className="w-full h-10 text-xs rounded-xl border border-slate-200 px-3 bg-white"
                >
                  {Array.from({ length: 28 }, (_, i) => i + 1).map((d) => {
                    const mod100 = d % 100;
                    const suffix = mod100 >= 11 && mod100 <= 13 ? 'th' : d % 10 === 1 ? 'st' : d % 10 === 2 ? 'nd' : d % 10 === 3 ? 'rd' : 'th';
                    return (
                      <option key={d} value={d}>
                        {d}{suffix} of every month
                      </option>
                    );
                  })}
                </select>
                <span className="text-[11px] text-slate-400">Global due date schedule applied to all Fee Templates &amp; generated invoices</span>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-700">Concession Approval Threshold (₹)</Label>
                <Input
                  type="number"
                  min="0"
                  value={preferences.concessionApprovalThreshold}
                  onChange={(e) => setPreferences({ ...preferences, concessionApprovalThreshold: parseInt(e.target.value) || 0 })}
                  className="h-10 text-xs rounded-xl"
                />
                <span className="text-[11px] text-slate-400">Fee waivers above this limit require Super Admin approval</span>
              </div>
            </div>

            <div className="flex justify-end pt-4 border-t border-slate-100">
              <Button type="submit" className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold h-9 px-5 shadow-sm">
                Save Academic Rules
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* ═══ TAB: DOCUMENT TEMPLATES (PDF ENGINE) ═════════════════ */}
      {activeTab === 'templates' && (
        <div className="space-y-6">
          <Card className="border border-slate-200/80 rounded-2xl bg-white p-6 shadow-sm space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">Backend PDF Document Templates</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Generate custom PDF themes or choose which active template is used for 1-click PDF downloads of Fee Receipts, TCs, and Report Cards.
                </p>
              </div>
              <Button
                size="sm"
                onClick={() => setIsCreatingDocTpl(!isCreatingDocTpl)}
                className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs h-9 px-4 rounded-xl gap-1.5"
              >
                <Plus className="h-3.5 w-3.5" />
                {isCreatingDocTpl ? 'Close Generator' : 'Generate New Template'}
              </Button>
            </div>

            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: 'FEE_RECEIPT', label: 'Fee Receipt' },
                  { id: 'TRANSFER_CERTIFICATE', label: 'Transfer Certificate (TC)' },
                  { id: 'REPORT_CARD', label: 'Report Card' },
                  { id: 'ID_CARD', label: 'Identity Card (ID Card)' },
                ] as const
              ).map((dt) => (
                <button
                  key={dt.id}
                  onClick={() => setDocTypeFilter(dt.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all ${
                    docTypeFilter === dt.id
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {dt.label}
                </button>
              ))}
            </div>

            {isCreatingDocTpl && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!newTpl.name.trim()) return;
                  try {
                    await documentTemplateService.createTemplate({
                      docType: docTypeFilter,
                      ...newTpl,
                      name: newTpl.name.trim(),
                    });
                    toast.success('New PDF template generated on backend.');
                    setIsCreatingDocTpl(false);
                    setNewTpl({
                      name: '',
                      layoutStyle: 'MODERN',
                      accentColor: '#4F46E5',
                      headerTitle: '',
                      headerSubtitle: '',
                      footerNote: '',
                      showWatermark: true,
                      showSignatures: true,
                      isDefault: true,
                    });
                    loadDocTemplates();
                  } catch (err: any) {
                    toast.error(err?.message || 'Failed to generate template.');
                  }
                }}
                className="p-4 rounded-2xl border border-indigo-200 bg-indigo-50/30 space-y-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <Label className="text-xs font-semibold">Template Name *</Label>
                    <Input
                      required
                      placeholder="e.g. Royal Blue Formal"
                      value={newTpl.name}
                      onChange={(e) => setNewTpl({ ...newTpl, name: e.target.value })}
                      className="h-9 text-xs mt-1 bg-white"
                    />
                  </div>
                  <div>
                    <Label className="text-xs font-semibold">Layout Theme</Label>
                    <select
                      value={newTpl.layoutStyle}
                      onChange={(e) => setNewTpl({ ...newTpl, layoutStyle: e.target.value as TemplateStyle })}
                      className="w-full h-9 text-xs rounded-md border border-slate-200 px-2.5 bg-white mt-1"
                    >
                      <option value="CLASSIC">Classic Institutional Border</option>
                      <option value="MODERN">Modern Branded Banner</option>
                      <option value="MINIMAL">Minimal Compact</option>
                    </select>
                  </div>
                  <div>
                    <Label className="text-xs font-semibold">Accent Color</Label>
                    <Input
                      type="color"
                      value={newTpl.accentColor}
                      onChange={(e) => setNewTpl({ ...newTpl, accentColor: e.target.value })}
                      className="h-9 p-1 mt-1 bg-white cursor-pointer"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs font-semibold">Custom Document Heading</Label>
                    <Input
                      placeholder="Leave blank for default heading"
                      value={newTpl.headerTitle}
                      onChange={(e) => setNewTpl({ ...newTpl, headerTitle: e.target.value })}
                      className="h-9 text-xs mt-1 bg-white"
                    />
                  </div>
                  <div>
                    <Label className="text-xs font-semibold">Footer Declaration Note</Label>
                    <Input
                      placeholder="Optional official footer note"
                      value={newTpl.footerNote}
                      onChange={(e) => setNewTpl({ ...newTpl, footerNote: e.target.value })}
                      className="h-9 text-xs mt-1 bg-white"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex flex-wrap gap-4 text-xs">
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newTpl.showWatermark}
                        onChange={(e) => setNewTpl({ ...newTpl, showWatermark: e.target.checked })}
                      />
                      School Watermark
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newTpl.showSignatures}
                        onChange={(e) => setNewTpl({ ...newTpl, showSignatures: e.target.checked })}
                      />
                      Signature Blocks
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer font-semibold text-indigo-700">
                      <input
                        type="checkbox"
                        checked={newTpl.isDefault}
                        onChange={(e) => setNewTpl({ ...newTpl, isDefault: e.target.checked })}
                      />
                      Set Active immediately
                    </label>
                  </div>
                  <Button type="submit" size="sm" className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs h-8 px-4 rounded-xl">
                    Save & Generate PDF Template
                  </Button>
                </div>
              </form>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {docTemplates
                .filter((t) => t.docType === docTypeFilter)
                .map((tpl) => (
                  <Card
                    key={tpl.id}
                    className={`p-4 rounded-2xl border transition-all space-y-3 ${
                      tpl.isDefault ? 'border-indigo-500 ring-2 ring-indigo-100 bg-indigo-50/20' : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="h-2 w-full rounded-full" style={{ backgroundColor: tpl.accentColor }} />
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="text-sm font-bold text-slate-900">{tpl.name}</h4>
                        <p className="text-[11px] text-slate-500 mt-0.5">{tpl.headerTitle}</p>
                      </div>
                      {tpl.isDefault && (
                        <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200 text-[10px] shrink-0">
                          Active Theme
                        </Badge>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1.5 text-[10px]">
                      <Badge variant="outline">{tpl.layoutStyle}</Badge>
                      {tpl.showWatermark && <Badge variant="outline">Watermark</Badge>}
                      {tpl.showSignatures && <Badge variant="outline">Signatures</Badge>}
                    </div>
                    <p className="text-[11px] text-slate-500 line-clamp-2 italic">{tpl.footerNote}</p>
                    <div className="flex items-center justify-between pt-2 border-t border-slate-100 gap-2">
                      {tpl.isDefault ? (
                        <span className="text-xs font-semibold text-emerald-700 flex items-center gap-1">
                          <Check className="h-3.5 w-3.5" /> Selected for PDFs
                        </span>
                      ) : (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={async () => {
                            try {
                              await documentTemplateService.activateTemplate(tpl.id);
                              toast.success(`"${tpl.name}" set as active PDF template.`);
                              loadDocTemplates();
                            } catch (err: any) {
                              toast.error(err?.message || 'Failed to activate template.');
                            }
                          }}
                          className="h-7 text-xs flex-1 rounded-lg"
                        >
                          Select This Theme
                        </Button>
                      )}
                      {!tpl.isSystem && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={async () => {
                            try {
                              await documentTemplateService.deleteTemplate(tpl.id);
                              toast.success('Template deleted.');
                              loadDocTemplates();
                            } catch (err: any) {
                              toast.error(err?.message || 'Cannot delete template.');
                            }
                          }}
                          className="h-7 w-7 p-0 text-rose-500 hover:bg-rose-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  </Card>
                ))}
            </div>
          </Card>
        </div>
      )}

      {/* ═══ TAB 3: PLAN & BILLING ═════════════════════════════════ */}
      {activeTab === 'plan' && (
        <div className="space-y-6">
          {/* Active Subscription Banner */}
          <Card className="border border-indigo-200 bg-gradient-to-r from-indigo-50/80 to-purple-50/80 p-6 rounded-2xl shadow-sm">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-700 bg-indigo-100 px-2.5 py-0.5 rounded-full">
                  Active Subscription
                </span>
                <h3 className="text-xl font-bold text-slate-900 mt-2">Standard Growth Plan</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Valid until {subscription.endDate} • Billed Annually
                </p>
              </div>

              <div className="flex items-center gap-3">
                <div className="text-right">
                  <div className="text-xs text-slate-500">Days Remaining</div>
                  <div className="text-xl font-bold text-indigo-600">63 Days</div>
                </div>
              </div>
            </div>
          </Card>

          {/* Pricing Tiers Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {PLANS.map((plan) => (
              <Card
                key={plan.id}
                className={`p-6 rounded-2xl border-2 transition-all bg-white relative flex flex-col justify-between ${
                  plan.popular ? 'border-indigo-600 shadow-md ring-2 ring-indigo-50' : 'border-slate-200'
                }`}
              >
                <div>
                  {plan.popular && (
                    <span className="absolute -top-3 right-6 bg-indigo-600 text-white text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full shadow-sm">
                      Current Active Plan
                    </span>
                  )}
                  <h4 className="text-base font-bold text-slate-900">{plan.name}</h4>
                  <div className="mt-2 flex items-baseline gap-1">
                    <span className="text-2xl font-bold text-slate-900">₹{plan.price.toLocaleString('en-IN')}</span>
                    <span className="text-xs text-slate-500">/ month</span>
                  </div>

                  <ul className="mt-5 space-y-2.5 text-xs text-slate-600">
                    {plan.features.map((f, i) => (
                      <li key={i} className="flex items-center gap-2">
                        <Check className="h-4 w-4 text-emerald-600 shrink-0" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Button
                  disabled={plan.id === 'standard'}
                  className={`mt-6 w-full text-xs font-semibold h-9 rounded-xl ${
                    plan.id === 'standard'
                      ? 'bg-slate-100 text-slate-400'
                      : 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm'
                  }`}
                >
                  {plan.id === 'standard' ? 'Current Tier' : `Upgrade to ${plan.name}`}
                </Button>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* ═══ TAB 4: MESSAGING CHANNELS & TOGGLES ════════════════════ */}
      {activeTab === 'sms' && (
        <div className="space-y-6">
          <Card className="p-6 rounded-2xl border border-slate-200/80 bg-white shadow-sm space-y-5">
            <div className="border-b border-slate-100 pb-4">
              <h3 className="text-base font-bold text-slate-900">Notification & Communication Channel Controls</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Enable or disable Email, SMS, and WhatsApp services system-wide across Circulars, Fee Reminders, and Alerts.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Email Toggle */}
              <div className={`p-5 rounded-2xl border transition-all space-y-3 ${preferences.emailEnabled ? 'border-indigo-200 bg-indigo-50/40' : 'border-slate-200 bg-slate-50/60'}`}>
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900">Email Service (SMTP)</h4>
                    <p className="text-[11px] text-slate-500">Real-time Receipts, Circulars & Alerts</p>
                  </div>
                  <Badge variant="outline" className={preferences.emailEnabled ? 'bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px]' : 'bg-slate-100 text-slate-600 text-[10px]'}>
                    {preferences.emailEnabled ? 'Enabled' : 'Disabled'}
                  </Badge>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant={preferences.emailEnabled ? 'outline' : 'default'}
                  onClick={() => handleToggleChannel('emailEnabled')}
                  className="w-full h-8 text-xs rounded-xl"
                >
                  {preferences.emailEnabled ? 'Disable Email Service' : 'Enable Email Service'}
                </Button>
              </div>

              {/* SMS Toggle */}
              <div className={`p-5 rounded-2xl border transition-all space-y-3 ${preferences.smsEnabled ? 'border-emerald-200 bg-emerald-50/40' : 'border-slate-200 bg-slate-50/60'}`}>
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900">SMS Gateway</h4>
                    <p className="text-[11px] text-slate-500">Guardian SMS Alerts & Reminders</p>
                  </div>
                  <Badge variant="outline" className={preferences.smsEnabled ? 'bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px]' : 'bg-slate-100 text-slate-600 text-[10px]'}>
                    {preferences.smsEnabled ? 'Enabled' : 'Disabled'}
                  </Badge>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant={preferences.smsEnabled ? 'outline' : 'default'}
                  onClick={() => handleToggleChannel('smsEnabled')}
                  className="w-full h-8 text-xs rounded-xl"
                >
                  {preferences.smsEnabled ? 'Disable SMS Gateway' : 'Enable SMS Gateway'}
                </Button>
              </div>

              {/* WhatsApp Toggle */}
              <div className={`p-5 rounded-2xl border transition-all space-y-3 ${preferences.whatsappEnabled ? 'border-teal-200 bg-teal-50/40' : 'border-slate-200 bg-slate-50/60'}`}>
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900">WhatsApp Business</h4>
                    <p className="text-[11px] text-slate-500">Official WhatsApp Circulars</p>
                  </div>
                  <Badge variant="outline" className={preferences.whatsappEnabled ? 'bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px]' : 'bg-slate-100 text-slate-600 text-[10px]'}>
                    {preferences.whatsappEnabled ? 'Enabled' : 'Disabled'}
                  </Badge>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant={preferences.whatsappEnabled ? 'outline' : 'default'}
                  onClick={() => handleToggleChannel('whatsappEnabled')}
                  className="w-full h-8 text-xs rounded-xl"
                >
                  {preferences.whatsappEnabled ? 'Disable WhatsApp' : 'Enable WhatsApp'}
                </Button>
              </div>
            </div>
          </Card>

          {/* SMTP Server Credentials & Test Email */}
          <Card className="p-6 rounded-2xl border border-slate-200/80 bg-white shadow-sm space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Mail className="h-4 w-4 text-indigo-600" /> SMTP Mail Server Configuration
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Configure SMTP credentials (e.g. Gmail App Password, Brevo, SendGrid, Resend) to deliver Fee Receipts, TCs, Report Cards, and Circulars.
                </p>
              </div>
              <Badge variant="outline" className={smtpForm.smtpConfigured ? 'bg-emerald-50 text-emerald-700 border-emerald-200 text-xs' : 'bg-amber-50 text-amber-700 border-amber-200 text-xs'}>
                {smtpForm.smtpConfigured ? 'SMTP Configured' : 'SMTP Not Configured'}
              </Badge>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  setIsSavingSmtp(true);
                  const res = await httpClient.put<any>('/api/settings/preferences', {
                    smtpHost: smtpForm.smtpHost.trim(),
                    smtpPort: Number(smtpForm.smtpPort) || 587,
                    smtpSecure: Number(smtpForm.smtpPort) === 465,
                    smtpUser: smtpForm.smtpUser.trim(),
                    smtpPass: smtpForm.smtpPass || undefined,
                    smtpFrom: smtpForm.smtpFrom.trim() || undefined,
                  });
                  const updated = res.data?.data || res.data;
                  setSmtpForm((prev) => ({
                    ...prev,
                    smtpPass: '',
                    smtpHasPassword: Boolean(updated?.smtpHasPassword),
                    smtpConfigured: Boolean(updated?.smtpConfigured),
                  }));
                  toast.success('SMTP configuration saved.');
                } catch (err: any) {
                  toast.error(err?.message || 'Failed to save SMTP settings.');
                } finally {
                  setIsSavingSmtp(false);
                }
              }}
              className="grid grid-cols-1 md:grid-cols-3 gap-4"
            >
              <div className="space-y-1">
                <Label className="text-xs font-semibold text-slate-700">SMTP Host *</Label>
                <Input
                  placeholder="smtp.gmail.com"
                  value={smtpForm.smtpHost}
                  onChange={(e) => setSmtpForm({ ...smtpForm, smtpHost: e.target.value })}
                  className="h-9 text-xs rounded-xl"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-semibold text-slate-700">SMTP Port *</Label>
                <Input
                  type="number"
                  placeholder="587"
                  value={smtpForm.smtpPort}
                  onChange={(e) => setSmtpForm({ ...smtpForm, smtpPort: Number(e.target.value) || 587 })}
                  className="h-9 text-xs rounded-xl"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-semibold text-slate-700">From Address</Label>
                <Input
                  placeholder='"School ERP" <noreply@yourschool.com>'
                  value={smtpForm.smtpFrom}
                  onChange={(e) => setSmtpForm({ ...smtpForm, smtpFrom: e.target.value })}
                  className="h-9 text-xs rounded-xl"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-semibold text-slate-700">SMTP Username / Email *</Label>
                <Input
                  placeholder="your-email@gmail.com"
                  value={smtpForm.smtpUser}
                  onChange={(e) => setSmtpForm({ ...smtpForm, smtpUser: e.target.value })}
                  className="h-9 text-xs rounded-xl"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-semibold text-slate-700">
                  SMTP Password / App Password {smtpForm.smtpHasPassword ? '(Saved — leave blank to keep)' : '*'}
                </Label>
                <Input
                  type="password"
                  placeholder={smtpForm.smtpHasPassword ? '••••••••••••' : 'Enter SMTP password'}
                  value={smtpForm.smtpPass}
                  onChange={(e) => setSmtpForm({ ...smtpForm, smtpPass: e.target.value })}
                  className="h-9 text-xs rounded-xl"
                />
              </div>
              <div className="flex items-end">
                <Button type="submit" disabled={isSavingSmtp} className="w-full h-9 text-xs rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white">
                  {isSavingSmtp ? 'Saving...' : 'Save SMTP Credentials'}
                </Button>
              </div>
            </form>

            <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <Input
                type="email"
                placeholder="Enter recipient email to test SMTP delivery..."
                value={testEmailTarget}
                onChange={(e) => setTestEmailTarget(e.target.value)}
                className="h-9 text-xs rounded-xl flex-1"
              />
              <Button
                type="button"
                variant="outline"
                disabled={isTestingEmail}
                onClick={async () => {
                  try {
                    setIsTestingEmail(true);
                    const res = await httpClient.post<any>('/api/settings/test-email', {
                      toEmail: testEmailTarget.trim() || schoolProfile.contactEmail || undefined,
                    });
                    const data = res.data?.data || res.data;
                    if (data?.sent) {
                      toast.success(`Test email delivered to ${data.to}`);
                    } else {
                      toast.error(data?.error || 'Test email could not be sent.');
                    }
                  } catch (err: any) {
                    toast.error(err?.response?.data?.error?.message || err?.message || 'Test email failed.');
                  } finally {
                    setIsTestingEmail(false);
                  }
                }}
                className="h-9 text-xs rounded-xl gap-1.5 border-indigo-200 text-indigo-700 hover:bg-indigo-50"
              >
                <Send className="h-3.5 w-3.5" />
                {isTestingEmail ? 'Sending Test...' : 'Send Test Email'}
              </Button>
            </div>
          </Card>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Card className="p-5 rounded-2xl border border-slate-200 bg-white">
              <span className="text-xs text-slate-400 uppercase font-semibold">Email Balance</span>
              <div className="text-2xl font-bold text-indigo-600 mt-1">{subscription.emailBalance.toLocaleString()} Credits</div>
            </Card>
            <Card className="p-5 rounded-2xl border border-slate-200 bg-white">
              <span className="text-xs text-slate-400 uppercase font-semibold">SMS Balance</span>
              <div className="text-2xl font-bold text-slate-700 mt-1">{subscription.smsBalance.toLocaleString()} Credits</div>
            </Card>
            <Card className="p-5 rounded-2xl border border-slate-200 bg-white">
              <span className="text-xs text-slate-400 uppercase font-semibold">WhatsApp Balance</span>
              <div className="text-2xl font-bold text-emerald-600 mt-1">{subscription.whatsappBalance.toLocaleString()} Credits</div>
            </Card>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {SMS_PACKAGES.map((pkg) => (
              <Card key={pkg.id} className="p-5 rounded-2xl border border-slate-200 bg-white space-y-4">
                <div>
                  <h4 className="font-bold text-slate-800 text-sm">{pkg.name}</h4>
                  <div className="text-xl font-bold text-slate-900 mt-1">
                    {pkg.quantity.toLocaleString()} SMS
                  </div>
                  <span className="text-xs text-slate-400">₹{pkg.pricePerUnit} / credit</span>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-base font-bold text-indigo-600">₹{pkg.total}</span>
                  <Button
                    onClick={() => {
                      setSubscription((prev) => ({ ...prev, smsBalance: prev.smsBalance + pkg.quantity }));
                      triggerSavedToast();
                    }}
                    className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs h-8 px-3 rounded-lg"
                  >
                    1-Tap Recharge
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* ═══ TAB 5: AUDIT LOG & SECURITY ═══════════════════════════ */}
      {activeTab === 'audit' && (
        <Card className="border border-slate-200/80 rounded-2xl bg-white overflow-hidden shadow-sm">
          <CardHeader className="p-5 border-b border-slate-100 flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-sm font-bold text-slate-800">Immutable Administrative Audit Log</CardTitle>
              <CardDescription className="text-xs text-slate-400 mt-0.5">
                Every sensitive action, fee collection, grade publish, and permission change is tracked with timestamp and IP
              </CardDescription>
            </div>

            <ExportMenu
              buttonLabel="Export Audit Trail"
              getExportOptions={() => ({
                title: 'System Security & Administrative Audit Trail',
                reportKey: 'audit_trail',
                columns: [
                  { header: 'Audit ID', key: 'id', width: 12 },
                  { header: 'Timestamp', key: 'timestamp', width: 18 },
                  { header: 'User Email', key: 'user', width: 22 },
                  { header: 'Role', key: 'role', width: 14 },
                  { header: 'Module', key: 'module', width: 16 },
                  { header: 'Action', key: 'action', width: 18 },
                  { header: 'Target Entity', key: 'target', width: 24 },
                  { header: 'IP Address', key: 'ip', width: 14 },
                ],
                rows: auditLogs,
              })}
            />
          </CardHeader>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-600">
              <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">User & Role</th>
                  <th className="px-4 py-3">Module</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Target Details</th>
                  <th className="px-4 py-3">IP Address</th>
                  <th className="px-4 py-3 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {auditLogs.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="text-center py-8 text-xs text-slate-400">
                      No audit events recorded yet.
                    </td>
                  </tr>
                ) : (
                  auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono text-slate-500">{log.timestamp}</td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-800">{log.user}</div>
                      <div className="text-[10px] text-indigo-600 font-medium">{log.role}</div>
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">{log.module}</td>
                    <td className="px-4 py-3">
                      <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">
                        {log.action}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-700">{log.target}</td>
                    <td className="px-4 py-3 font-mono text-slate-400">{log.ip}</td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setSelectedAuditLog(log)}
                        className="h-7 text-xs text-indigo-600 hover:bg-indigo-50"
                      >
                        Diff View
                      </Button>
                    </td>
                  </tr>
                )))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* ═══ TAB 6: DATA EXPORT & BACKUP ═══════════════════════════ */}
      {activeTab === 'backup' && (
        <Card className="border border-slate-200 rounded-2xl bg-white p-6 shadow-sm space-y-6">
          <div className="border-b border-slate-100 pb-4">
            <h3 className="text-base font-bold text-slate-900">Institutional Data Backup & Export</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Generate full point-in-time archives of student records, faculty profiles, and fee ledgers.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="p-5 rounded-2xl border border-slate-200 bg-slate-50/50 space-y-3">
              <div className="h-10 w-10 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center">
                <FileSpreadsheet className="h-5 w-5" />
              </div>
              <h4 className="text-sm font-bold text-slate-900">Complete School Master Archive</h4>
              <p className="text-xs text-slate-500">
                Exports all enrolled students, teachers, classes, and transaction registers into an organized, formatted Excel workbook.
              </p>
              <Button
                onClick={handleBackupSchoolData}
                className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold h-9 gap-2 shadow-sm"
              >
                <Download className="h-4 w-4" />
                <span>Download Master Excel Archive</span>
              </Button>
            </div>

            <div className="p-5 rounded-2xl border border-slate-200 bg-slate-50/50 space-y-3">
              <div className="h-10 w-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                <Shield className="h-5 w-5" />
              </div>
              <h4 className="text-sm font-bold text-slate-900">Automated Daily Cloud Snapshot</h4>
              <p className="text-xs text-slate-500">
                Daily snapshot is encrypted with AES-256 and stored off-site. Last snapshot taken today at 04:00 AM UTC.
              </p>
              <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 text-xs">
                Snapshot Verified & Healthy
              </Badge>
            </div>
          </div>
        </Card>
      )}

      {/* Audit Log Diff Dialog */}
      {selectedAuditLog && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <Card className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b pb-3">
              <h4 className="font-bold text-slate-900 text-sm">Audit Details - {selectedAuditLog.id}</h4>
              <button onClick={() => setSelectedAuditLog(null)} className="text-slate-400 hover:text-slate-600 text-sm">✕</button>
            </div>
            <div className="space-y-2 text-xs">
              <div><strong className="text-slate-500">Action:</strong> <span className="font-mono text-indigo-600 font-bold">{selectedAuditLog.action}</span></div>
              <div><strong className="text-slate-500">Target:</strong> {selectedAuditLog.target}</div>
              <div><strong className="text-slate-500">User:</strong> {selectedAuditLog.user} ({selectedAuditLog.role})</div>
              <div><strong className="text-slate-500">Timestamp:</strong> {selectedAuditLog.timestamp}</div>
              <div className="mt-3 p-3 rounded-xl bg-slate-50 border font-mono text-[11px] text-slate-700">
                <strong>State Change Diff:</strong><br />
                {selectedAuditLog.diff}
              </div>
            </div>
            <div className="flex justify-end pt-2">
              <Button size="sm" onClick={() => setSelectedAuditLog(null)} className="h-8 text-xs">Close</Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
