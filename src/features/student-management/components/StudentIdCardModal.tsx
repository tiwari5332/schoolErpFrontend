import React, { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Student } from '../constant';
import { Download, Loader2, ShieldCheck, User, Mail } from 'lucide-react';
import { EduTrioLogoSimple } from '@/components/EduTrioLogo';
import documentTemplateService, { DocumentTemplateDTO } from '@/api/services/documentTemplateService';
import { toast } from '@/components/ui/Toast';

interface StudentIdCardModalProps {
  student: Student | null;
  isOpen: boolean;
  onClose: () => void;
}

export function StudentIdCardModal({ student, isOpen, onClose }: StudentIdCardModalProps) {
  const [schoolName, setSchoolName] = useState('School Administration');
  const [templates, setTemplates] = useState<DocumentTemplateDTO[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('');
  const [isDownloading, setIsDownloading] = useState(false);
  const [isSendingEmail, setIsSendingEmail] = useState(false);
  const [customEmail, setCustomEmail] = useState<{ studentId: string; email: string } | null>(null);
  const defaultStudentEmail = student?.email || (student as any)?.guardians?.[0]?.email || '';
  const recipientEmail = customEmail && customEmail.studentId === (student?.id || '') ? customEmail.email : defaultStudentEmail;
  const setRecipientEmail = (email: string) => setCustomEmail({ studentId: student?.id || '', email });

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    import('@/store').then(({ useSchoolStore }) => {
      useSchoolStore.getState().fetchSchoolProfileOnce().then((s) => {
        if (!cancelled && s?.name) setSchoolName(s.name);
      }).catch(() => {});
    });

    documentTemplateService
      .getTemplates('ID_CARD')
      .then((list) => {
        if (cancelled) return;
        setTemplates(list);
        const def = list.find((t) => t.isDefault) || list[0];
        if (def) setSelectedTemplateId(def.id);
      })
      .catch(() => {
        if (!cancelled) setTemplates([]);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, student]);

  if (!student || !isOpen) return null;

  const activeTemplate = templates.find((t) => t.id === selectedTemplateId);
  const accentColor = activeTemplate?.accentColor || '#4F46E5';
  const nowYear = new Date().getFullYear();

  const handleDownloadPdf = async () => {
    try {
      setIsDownloading(true);
      await documentTemplateService.downloadIdCardPdf(student.id, {
        templateId: selectedTemplateId || undefined,
      });
      toast.success(`ID Card PDF downloaded for ${student.name}.`);
    } catch (e: any) {
      toast.error(e?.message || 'Failed to download ID Card PDF.');
    } finally {
      setIsDownloading(false);
    }
  };

  const handleSendEmail = async () => {
    try {
      setIsSendingEmail(true);
      const res = await documentTemplateService.emailIdCardPdf(student.id, {
        templateId: selectedTemplateId || undefined,
        toEmail: recipientEmail.trim() || undefined,
      });
      if (res.sent) {
        toast.success(`ID Card PDF emailed to ${res.to}`);
      } else {
        toast.error(res.error || 'Email not sent. Configure SMTP under Settings → Messaging Channels.');
      }
    } catch (e: any) {
      toast.error(e?.response?.data?.error?.message || e?.message || 'Failed to send ID Card email.');
    } finally {
      setIsSendingEmail(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-xl bg-white rounded-2xl p-0 overflow-hidden border border-slate-200 shadow-2xl">
        <DialogHeader className="p-4 border-b border-slate-100 flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2 mr-6">
            <DialogTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-indigo-600" /> Student ID Card
            </DialogTitle>
            <div className="flex flex-wrap items-center gap-2">
              {templates.length > 0 && (
                <Select value={selectedTemplateId} onValueChange={setSelectedTemplateId}>
                  <SelectTrigger className="h-8 text-xs rounded-xl w-[160px]">
                    <SelectValue placeholder="Choose template" />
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
                disabled={isDownloading}
                onClick={handleDownloadPdf}
                className="gap-1.5 rounded-xl h-8 text-xs bg-indigo-600 hover:bg-indigo-700 text-white"
              >
                {isDownloading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                Download PDF
              </Button>
              <Button
                size="sm"
                disabled={isSendingEmail}
                onClick={handleSendEmail}
                className="gap-1.5 rounded-xl h-8 text-xs bg-teal-600 hover:bg-teal-700 text-white"
              >
                {isSendingEmail ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Mail className="h-3.5 w-3.5" />}
                Send via Email
              </Button>
            </div>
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

        {/* Preview Area */}
        <div className="p-6 flex justify-center bg-slate-100/60">
          <div className="w-[320px] bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden flex flex-col items-center text-center relative">
            <div className="w-full py-3 px-4 text-white" style={{ backgroundColor: accentColor }}>
              <div className="flex items-center justify-center gap-2">
                <EduTrioLogoSimple size="sm" />
                <span className="font-extrabold tracking-wide text-xs uppercase">{schoolName}</span>
              </div>
              <p className="text-[9px] text-white/80 mt-0.5">
                {activeTemplate?.headerTitle || 'STUDENT IDENTITY CARD'} • {nowYear}-{String(nowYear + 1).slice(-2)}
              </p>
            </div>

            <div className="mt-4 relative">
              <div
                className="h-24 w-24 rounded-2xl border-2 overflow-hidden bg-slate-100 flex items-center justify-center"
                style={{ borderColor: accentColor }}
              >
                {student.avatar ? (
                  <img src={student.avatar} alt={student.name} className="h-full w-full object-cover" />
                ) : (
                  <User className="h-12 w-12 text-slate-300" />
                )}
              </div>
            </div>

            <div className="px-4 py-3 w-full space-y-1">
              <h3 className="font-black text-slate-900 text-base">{student.name}</h3>
              <div className="inline-block px-2.5 py-0.5 bg-indigo-50 text-indigo-800 text-xs font-bold rounded-full">
                {student.grade || 'Class'} — {student.class || 'Section'}
              </div>

              <div className="mt-3 text-left text-[11px] text-slate-600 space-y-1 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                <p><span className="font-bold text-slate-700">Student ID:</span> {(student as any).admissionNo || student.id}</p>
                <p><span className="font-bold text-slate-700">Emergency Phone:</span> {student.phone || '—'}</p>
                <p><span className="font-bold text-slate-700">Guardian:</span> {student.guardian || '—'}</p>
                <p><span className="font-bold text-slate-700">Blood Group:</span> <span className="font-bold text-rose-700">{(student as any).bloodGroup || '—'}</span></p>
              </div>
            </div>

            <div className="w-full bg-slate-50 border-t border-slate-200 py-2 px-4 text-center">
              <div className="font-mono text-xs font-black tracking-widest text-slate-800">
                {(student as any).admissionNo || student.id}
              </div>
              <p className="text-[9px] text-slate-400 mt-0.5">
                {activeTemplate?.footerNote || 'Authorized institutional identity card.'}
              </p>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
