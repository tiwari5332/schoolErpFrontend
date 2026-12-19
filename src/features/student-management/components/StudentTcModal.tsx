import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Student } from '../constant';
import { Download, FileText, AlertTriangle, CheckCircle2, Loader2, ShieldAlert, Mail } from 'lucide-react';
import { EduTrioLogoSimple } from '@/components/EduTrioLogo';
import httpClient from '@/api/httpClient';
import documentTemplateService, { DocumentTemplateDTO } from '@/api/services/documentTemplateService';
import { queryClient } from '@/api/queryClient';
import { queryKeys } from '@/api/queryKeys';
import { syncAfterMutation } from '@/api/crossModuleSync';
import { useAppStore, useSchoolStore } from '@/store';
import { usePermission } from '@/shared/hooks/usePermission';
import { toast } from '@/components/ui/Toast';

interface StudentTcModalProps {
  student: Student | null;
  isOpen: boolean;
  onClose: () => void;
  onIssued?: () => void;
}

interface ClearanceData {
  feeDue: number;
  unpaidLinesCount: number;
  cleared: boolean;
  attendancePercent: number;
  admissionNo?: string;
  admissionDate?: string;
  className?: string;
  sectionName?: string;
  guardians?: any[];
}

export function StudentTcModal({ student, isOpen, onClose, onIssued }: StudentTcModalProps) {
  const { can } = usePermission();
  const canIssueTc = can('students.update');
  const authSchoolName = useAppStore((s) => s.user?.schoolName);
  const cachedSchoolName = useSchoolStore((s) => s.profile?.name);
  const [loadedSchoolName, setLoadedSchoolName] = useState<string | null>(null);
  const schoolName = loadedSchoolName || cachedSchoolName || authSchoolName || 'School Administration';

  const [certType, setCertType] = useState<'TC' | 'BONAFIDE'>('TC');
  const [clearanceState, setClearanceState] = useState<{ reqKey: string; data: ClearanceData | null; guardianEmail?: string }>({
    reqKey: '',
    data: null,
  });
  const [overrideState, setOverrideState] = useState<{ reqKey: string; val: boolean }>({ reqKey: '', val: false });
  const [issuedState, setIssuedState] = useState<{ reqKey: string; tcNo: string | null }>({ reqKey: '', tcNo: null });
  const [isIssuing, setIsIssuing] = useState(false);
  const [isSendingEmail, setIsSendingEmail] = useState(false);
  const [customEmail, setCustomEmail] = useState<{ reqKey: string; email: string } | null>(null);
  const [reason, setReason] = useState('Parent relocated / Academic progression');
  const [templates, setTemplates] = useState<DocumentTemplateDTO[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('');

  const reqKey = isOpen && student?.id ? `${student.id}` : '';
  const clearance = clearanceState.reqKey === reqKey ? clearanceState.data : null;
  const isLoadingClearance = Boolean(reqKey && clearanceState.reqKey !== reqKey);
  const overrideDues = overrideState.reqKey === reqKey ? overrideState.val : false;
  const setOverrideDues = (val: boolean) => setOverrideState({ reqKey, val });
  const issuedTcNo = issuedState.reqKey === reqKey ? issuedState.tcNo : null;
  const setIssuedTcNo = (tcNo: string | null) => setIssuedState({ reqKey, tcNo });
  const defaultEmail =
    (clearanceState.reqKey === reqKey ? clearanceState.guardianEmail : undefined) ||
    student?.email ||
    (student as any)?.guardians?.[0]?.email ||
    '';
  const recipientEmail = customEmail && customEmail.reqKey === reqKey ? customEmail.email : defaultEmail;
  const setRecipientEmail = (email: string) => setCustomEmail({ reqKey, email });

  useEffect(() => {
    if (!reqKey || !student?.id) return;
    let cancelled = false;
    useSchoolStore
      .getState()
      .fetchSchoolProfileOnce()
      .then((s) => {
        if (!cancelled && s?.name) setLoadedSchoolName(s.name);
      })
      .catch(() => {});
    documentTemplateService
      .getTemplates('TRANSFER_CERTIFICATE')
      .then((list) => {
        if (cancelled) return;
        setTemplates(list);
        const def = list.find((t) => t.isDefault) || list[0];
        if (def) setSelectedTemplateId(def.id);
      })
      .catch(() => {
        if (!cancelled) setTemplates([]);
      });
    httpClient
      .get(`/api/students/${student.id}/clearance`)
      .then((res) => {
        if (cancelled) return;
        const data = res.data?.data || res.data;
        const gEmail = data?.guardians?.[0]?.email;
        setClearanceState({ reqKey, data, guardianEmail: gEmail });
      })
      .catch(() => {
        if (cancelled) return;
        const due = Number((student as any).feeDue || 0);
        setClearanceState({
          reqKey,
          data: {
            feeDue: due,
            unpaidLinesCount: due > 0 ? 1 : 0,
            cleared: due <= 0,
            attendancePercent: Number((student as any).attendancePercent || 0),
          },
        });
      });
    return () => {
      cancelled = true;
    };
  }, [reqKey, student]);

  if (!student || !isOpen) return null;

  const isCleared = clearance ? clearance.cleared : true;
  const canPrintTc = certType === 'BONAFIDE' || isCleared || overrideDues;

  const handleIssueAndPrint = async () => {
    let activeTcNo = issuedTcNo;
    try {
      setIsIssuing(true);
      if (certType === 'TC' && !activeTcNo) {
        const res = await httpClient.post(`/api/students/${student.id}/transfer-certificate`, {
          reason,
          leavingDate: new Date().toISOString().split('T')[0],
          overrideDues,
        });
        const data = res.data?.data || res.data;
        if (data?.tcNumber) {
          activeTcNo = data.tcNumber;
          setIssuedTcNo(data.tcNumber);
          queryClient.invalidateQueries({ queryKey: queryKeys.students.all });
          syncAfterMutation('STUDENT');
          onIssued?.();
          toast.success(`Transfer Certificate ${data.tcNumber} issued!`);
        }
      }
      await documentTemplateService.downloadTcPdf(student.id, {
        certType,
        reason,
        tcNumber: activeTcNo || tcNumber,
        templateId: selectedTemplateId || undefined,
      });
      toast.success(`${certType === 'TC' ? 'Transfer Certificate' : 'Bonafide Certificate'} PDF downloaded.`);
    } catch (e: any) {
      toast.error(e?.message || 'Failed to generate certificate PDF.');
    } finally {
      setIsIssuing(false);
    }
  };

  const handleSendEmail = async () => {
    try {
      setIsSendingEmail(true);
      // Issue TC first if not already issued
      let activeTcNo = issuedTcNo;
      if (certType === 'TC' && !activeTcNo) {
        const res = await httpClient.post(`/api/students/${student.id}/transfer-certificate`, {
          reason,
          leavingDate: new Date().toISOString().split('T')[0],
          overrideDues,
        });
        const data = res.data?.data || res.data;
        if (data?.tcNumber) {
          activeTcNo = data.tcNumber;
          setIssuedTcNo(data.tcNumber);
          queryClient.invalidateQueries({ queryKey: queryKeys.students.all });
          syncAfterMutation('STUDENT');
          onIssued?.();
        }
      }
      const result = await documentTemplateService.emailTcPdf(student.id, {
        certType,
        reason,
        tcNumber: activeTcNo || tcNumber,
        templateId: selectedTemplateId || undefined,
        toEmail: recipientEmail.trim() || undefined,
      });
      if (result.sent) {
        toast.success(`Certificate emailed to ${result.to}`);
      } else {
        toast.error(result.error || 'Email not sent. Configure SMTP under Settings → Messaging Channels.');
      }
    } catch (e: any) {
      toast.error(e?.response?.data?.error?.message || e?.message || 'Failed to send certificate via email.');
    } finally {
      setIsSendingEmail(false);
    }
  };

  const primaryGuardian =
    (clearance?.guardians && clearance.guardians[0]?.name) ||
    student.guardian ||
    'Parent / Legal Guardian';

  const displayClass = clearance?.className || student.grade || '—';
  const displaySection = clearance?.sectionName || student.class || '—';
  const certPrefix = certType === 'BONAFIDE' ? 'BON' : 'TC';
  const tcNumber = issuedTcNo || `${certPrefix}-${new Date().getFullYear()}-${student.id.replace(/\D/g, '').slice(-4).padStart(4, '0')}`;
  const issueDate = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl bg-white rounded-2xl p-0 overflow-hidden border border-slate-200 shadow-2xl">
        <DialogHeader className="p-4 border-b border-slate-100 print:hidden flex flex-col gap-3">
          <div className="flex items-center justify-between pr-6">
            <DialogTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
              <FileText className="h-5 w-5 text-indigo-600" /> Official School Certificates
            </DialogTitle>
            <div className="flex items-center gap-1.5">
              <Button
                size="sm"
                variant={certType === 'TC' ? 'default' : 'outline'}
                onClick={() => setCertType('TC')}
                className="h-7 text-xs rounded-lg"
              >
                Transfer Certificate (TC)
              </Button>
              <Button
                size="sm"
                variant={certType === 'BONAFIDE' ? 'default' : 'outline'}
                onClick={() => setCertType('BONAFIDE')}
                className="h-7 text-xs rounded-lg"
              >
                Bonafide Certificate
              </Button>
            </div>
          </div>

          {/* Live No-Dues Clearance Check */}
          {isLoadingClearance ? (
            <div className="flex items-center gap-2 text-xs text-slate-500 bg-slate-50 p-2.5 rounded-xl border border-slate-200">
              <Loader2 className="h-3.5 w-3.5 animate-spin" /> Checking student fee & attendance clearance...
            </div>
          ) : clearance && !clearance.cleared ? (
            <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 space-y-2">
              <div className="flex items-start gap-2 text-xs text-rose-800">
                <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">No-Dues Clearance Blocked — Pending Fee Dues: ₹{clearance.feeDue.toLocaleString('en-IN')}</p>
                  <p className="text-[11px] text-rose-700">
                    {clearance.unpaidLinesCount} unpaid fee item(s) exist. Clear fee dues before issuing a Transfer Certificate.
                  </p>
                </div>
              </div>
              {certType === 'TC' && (
                <label className="flex items-center gap-2 text-xs font-semibold text-rose-900 cursor-pointer pt-1">
                  <Checkbox checked={overrideDues} onCheckedChange={(c) => setOverrideDues(Boolean(c))} />
                  <ShieldAlert className="h-3.5 w-3.5 text-rose-600" />
                  Principal Override: Issue TC despite pending dues
                </label>
              )}
            </div>
          ) : (
            <div className="flex items-center justify-between bg-emerald-50 border border-emerald-200 rounded-xl p-2.5 text-xs text-emerald-800">
              <span className="flex items-center gap-1.5 font-semibold">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                No-Dues Cleared (All fee obligations settled)
              </span>
              <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200 text-[10px]">Verified</Badge>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            {certType === 'TC' && (
              <input
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Reason for leaving..."
                className="flex-1 min-w-[160px] text-xs border border-slate-200 rounded-lg px-2.5 py-1.5"
              />
            )}
            {templates.length > 0 && (
              <Select value={selectedTemplateId} onValueChange={setSelectedTemplateId}>
                <SelectTrigger className="h-8 text-xs rounded-xl w-[185px]">
                  <SelectValue placeholder="Choose PDF template" />
                </SelectTrigger>
                <SelectContent>
                  {templates.map((t) => (
                    <SelectItem key={t.id} value={t.id} className="text-xs">
                      {t.name} {t.isDefault ? '(Default)' : ''}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            <Button
              size="sm"
              disabled={!canPrintTc || isIssuing || (certType === 'TC' && !issuedTcNo && !canIssueTc)}
              onClick={handleIssueAndPrint}
              className="gap-1.5 rounded-xl h-8 text-xs bg-indigo-600 hover:bg-indigo-700 text-white"
            >
              {isIssuing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
              {certType === 'TC' && !issuedTcNo ? 'Issue Official TC & Download PDF' : 'Download PDF'}
            </Button>
            <Button
              size="sm"
              disabled={!canPrintTc || isSendingEmail || (certType === 'TC' && !issuedTcNo && !canIssueTc)}
              onClick={handleSendEmail}
              className="gap-1.5 rounded-xl h-8 text-xs bg-teal-600 hover:bg-teal-700 text-white"
            >
              {isSendingEmail ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Mail className="h-3.5 w-3.5" />}
              Send via Email
            </Button>
          </div>
          <div className="flex items-center gap-2 pr-6">
            <span className="text-[11px] font-medium text-slate-500 whitespace-nowrap">Recipient Email:</span>
            <input
              type="email"
              value={recipientEmail}
              onChange={(e) => setRecipientEmail(e.target.value)}
              placeholder="Guardian/student email (auto-resolved if left blank)"
              className="flex-1 text-xs border border-slate-200 rounded-lg px-2.5 py-1 bg-slate-50/70"
            />
          </div>
        </DialogHeader>

        {/* Printable Certificate */}
        <div id="tc-printable" className="p-8 bg-white max-h-[70vh] overflow-y-auto space-y-5">
          <div className="text-center border-b-2 border-slate-900 pb-3">
            <div className="flex justify-center mb-1">
              <EduTrioLogoSimple size="md" />
            </div>
            <h1 className="text-xl font-black text-slate-900 uppercase tracking-wide">
              {schoolName}
            </h1>
            <p className="text-xs text-slate-600">Official School Certificate</p>
            <div className="mt-2 inline-block px-4 py-0.5 bg-slate-900 text-white rounded text-xs font-bold uppercase tracking-widest">
              {certType === 'TC' ? 'Transfer Certificate' : 'Bonafide Student Certificate'}
            </div>
          </div>

          <div className="flex justify-between text-xs font-semibold text-slate-800 border-b border-slate-200 pb-2">
            <span>Certificate No: <span className="font-bold text-slate-900">{tcNumber}</span></span>
            <span>Student ID: <span className="font-bold text-slate-900">{clearance?.admissionNo || student.id}</span></span>
            <span>Date of Issue: <span className="font-bold text-slate-900">{issueDate}</span></span>
          </div>

          {certType === 'TC' ? (
            <div className="text-xs text-slate-800 space-y-2.5 leading-relaxed">
              <p>1. Name of the Pupil: <span className="font-bold text-slate-900 uppercase ml-2">{student.name}</span></p>
              <p>2. Father&apos;s / Guardian&apos;s Name: <span className="font-semibold text-slate-900 ml-2">{primaryGuardian}</span></p>
              <p>3. Date of Admission in the School: <span className="font-semibold text-slate-900 ml-2">{clearance?.admissionDate || student.admissionDate || '—'}</span></p>
              <p>4. Class Last Studied: <span className="font-bold text-slate-900 ml-2">{displayClass} (Section {displaySection})</span></p>
              <p>5. Fee Clearance Status: <span className={`font-bold ml-2 ${isCleared ? 'text-emerald-700' : 'text-amber-700'}`}>
                {isCleared ? 'All Dues Cleared' : `Approved with Principal Override (₹${clearance?.feeDue} balance)`}
              </span></p>
              <p>6. Attendance Percentage Recorded: <span className="font-semibold text-slate-900 ml-2">{clearance?.attendancePercent ?? 0}%</span></p>
              <p>7. General Conduct: <span className="font-bold text-emerald-800 ml-2">Good / Satisfactory</span></p>
              <p>8. Reason for Leaving School: <span className="font-semibold text-slate-900 ml-2">{reason}</span></p>
            </div>
          ) : (
            <div className="text-sm text-slate-800 space-y-4 leading-relaxed py-4">
              <p>
                This is to certify that <strong className="uppercase">{student.name}</strong>, S/D/W of{' '}
                <strong>{primaryGuardian}</strong>, bearing Student ID{' '}
                <strong>{clearance?.admissionNo || student.id}</strong>, is a bonafide student of this institution
                currently studying in <strong>{displayClass} (Section {displaySection})</strong>.
              </p>
              <p>
                This certificate is issued on request for official verification purposes as of{' '}
                <strong>{issueDate}</strong>.
              </p>
            </div>
          )}

          <div className="pt-10 flex justify-between text-center text-xs text-slate-700">
            <div>
              <div className="w-32 border-b border-slate-400 mb-1"></div>
              <p>Prepared By (Clerk)</p>
            </div>
            <div>
              <div className="w-32 border-b border-slate-400 mb-1"></div>
              <p>Checked By (Coordinator)</p>
            </div>
            <div>
              <div className="w-32 border-b border-slate-400 mb-1"></div>
              <p className="font-bold text-slate-900">Principal (Seal &amp; Sign)</p>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
