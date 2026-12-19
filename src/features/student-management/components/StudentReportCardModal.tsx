import React, { useEffect, useState } from 'react';
import { Button } from "../../../components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../../../components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../../components/ui/select";
import { Download, Loader2, Mail } from 'lucide-react';
import { Student } from '../constant';
import { EduTrioLogoSimple } from "@/components/EduTrioLogo";
import documentTemplateService, { DocumentTemplateDTO } from '@/api/services/documentTemplateService';
import httpClient from '@/api/httpClient';
import { toast } from '@/components/ui/Toast';

interface SubjectMarkRow {
  subjectName: string;
  maxMarks: number;
  obtained: number;
  grade: string;
}

interface StudentReportCardModalProps {
  student?: Student;
  grades?: {
    math?: number;
    science?: number;
    english?: number;
    total: number;
    gradeLetter: string;
    examId?: string;
    examName?: string;
    subjects?: SubjectMarkRow[];
  };
  isOpen: boolean;
  onClose: () => void;
}

export function StudentReportCardModal({ student, grades, isOpen, onClose }: StudentReportCardModalProps) {
  const [templates, setTemplates] = useState<DocumentTemplateDTO[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('');
  const [isDownloading, setIsDownloading] = useState(false);
  const [isSendingEmail, setIsSendingEmail] = useState(false);
  const [customEmail, setCustomEmail] = useState<{ studentId: string; email: string } | null>(null);
  const [liveReport, setLiveReport] = useState<{
    studentId: string;
    subjects: SubjectMarkRow[];
    totalPct: number;
    grade: string;
    examId?: string;
    examName: string;
  } | null>(null);
  const [reportError, setReportError] = useState<{ studentId: string; message: string } | null>(null);
  const [loadedReportKey, setLoadedReportKey] = useState('');
  const [schoolName, setSchoolName] = useState<string>('Recognized K-12 Institution');

  const defaultStudentEmail = student?.email || (student as any)?.guardianEmail || (student as any)?.guardians?.[0]?.email || '';
  const recipientEmail = customEmail && customEmail.studentId === (student?.id || '') ? customEmail.email : defaultStudentEmail;
  const setRecipientEmail = (email: string) => setCustomEmail({ studentId: student?.id || '', email });

  const matchedLive = liveReport && liveReport.studentId === student?.id ? liveReport : null;
  const liveSubjects = matchedLive ? matchedLive.subjects : (grades?.subjects || []);
  const liveTotalPct = matchedLive ? matchedLive.totalPct : (grades?.total ?? null);
  const liveGrade = matchedLive ? matchedLive.grade : (grades?.gradeLetter ?? null);
  const liveExamId = matchedLive ? matchedLive.examId : grades?.examId;
  const liveExamName = matchedLive ? matchedLive.examName : (grades?.examName || 'Academic Evaluation');

  const reportReqKey = isOpen && student?.id ? `${student.id}:${grades?.examId || 'latest'}` : '';
  const isFetchingReport = Boolean(reportReqKey && (!grades?.subjects || grades.subjects.length === 0) && loadedReportKey !== reportReqKey);
  const activeReportError =
    reportError && reportError.studentId === student?.id ? reportError.message : null;

  useEffect(() => {
    if (!isOpen || !student?.id) return;
    let cancelled = false;
    const reqKey = `${student.id}:${grades?.examId || 'latest'}`;

    documentTemplateService
      .getTemplates('REPORT_CARD')
      .then((list) => {
        if (cancelled) return;
        setTemplates(list);
        const def = list.find((t) => t.isDefault) || list[0];
        if (def) setSelectedTemplateId(def.id);
      })
      .catch(() => {
        if (!cancelled) setTemplates([]);
      });

    import('@/store').then(({ useSchoolStore }) => {
      useSchoolStore.getState().fetchSchoolProfileOnce().then((s) => {
        if (!cancelled && s?.name) setSchoolName(s.name);
      }).catch(() => {});
    });

    // Always try loading latest published report card from backend if subjects not passed
    if (!grades?.subjects || grades.subjects.length === 0) {
      httpClient
        .get<any>(`/api/students/${student.id}/report-card`, {
          params: grades?.examId ? { examId: grades.examId } : undefined,
        })
        .then((res) => {
          if (cancelled) return;
          setReportError(null);
          const d = res.data?.data || res.data;
          if (d && Array.isArray(d.subjects) && d.subjects.length > 0) {
            setLiveReport({
              studentId: student.id,
              subjects: d.subjects.map((sub: any) => ({
                subjectName: sub.subjectName || 'Subject',
                maxMarks: Number(sub.maxMarks || 100),
                obtained: sub.isAbsent ? 0 : Number(sub.marks || 0),
                grade: sub.isAbsent ? 'AB' : (sub.grade || '—'),
              })),
              totalPct: Number(d.percentage || 0),
              grade: d.grade || '—',
              examId: d.exam?.id || grades?.examId,
              examName: d.exam?.name || 'Official Examination',
            });
          }
        })
        .catch((err: any) => {
          if (cancelled) return;
          const msg = err?.response?.data?.error?.message || err?.message || 'Unable to load published report card.';
          setReportError({ studentId: student.id, message: msg });
        })
        .finally(() => {
          if (!cancelled) setLoadedReportKey(reqKey);
        });
    }
    return () => {
      cancelled = true;
    };
  }, [isOpen, student, grades]);

  if (!student || !isOpen) return null;

  const subjectRows: SubjectMarkRow[] =
    liveSubjects.length > 0
      ? liveSubjects
      : grades && (grades.math !== undefined || grades.science !== undefined || grades.english !== undefined)
      ? [
          {
            subjectName: 'Mathematics',
            maxMarks: 100,
            obtained: Number(grades.math || 0),
            grade: Number(grades.math || 0) >= 90 ? 'A' : Number(grades.math || 0) >= 80 ? 'B' : Number(grades.math || 0) >= 70 ? 'C' : 'D',
          },
          {
            subjectName: 'Science',
            maxMarks: 100,
            obtained: Number(grades.science || 0),
            grade: Number(grades.science || 0) >= 90 ? 'A' : Number(grades.science || 0) >= 80 ? 'B' : Number(grades.science || 0) >= 70 ? 'C' : 'D',
          },
          {
            subjectName: 'English',
            maxMarks: 100,
            obtained: Number(grades.english || 0),
            grade: Number(grades.english || 0) >= 90 ? 'A' : Number(grades.english || 0) >= 80 ? 'B' : Number(grades.english || 0) >= 70 ? 'C' : 'D',
          },
        ]
      : [];

  const totalObtained = subjectRows.reduce((s, r) => s + r.obtained, 0);
  const totalMax = subjectRows.reduce((s, r) => s + r.maxMarks, 0);
  const pct = liveTotalPct !== null ? liveTotalPct : totalMax > 0 ? Math.round((totalObtained / totalMax) * 1000) / 10 : 0;
  const displayGrade =
    liveGrade ||
    (pct >= 90 ? 'A1' : pct >= 80 ? 'A2' : pct >= 70 ? 'B1' : pct >= 60 ? 'B2' : pct >= 33 ? 'C' : subjectRows.length > 0 ? 'E' : '—');

  const handleDownloadPdf = async () => {
    try {
      setIsDownloading(true);
      await documentTemplateService.downloadReportCardPdf(student.id, {
        examId: liveExamId,
        templateId: selectedTemplateId || undefined,
        math: liveSubjects.length === 0 ? grades?.math : undefined,
        science: liveSubjects.length === 0 ? grades?.science : undefined,
        english: liveSubjects.length === 0 ? grades?.english : undefined,
      });
      toast.success('Report Card PDF downloaded.');
    } catch (e: any) {
      toast.error(e?.message || 'Failed to download Report Card PDF.');
    } finally {
      setIsDownloading(false);
    }
  };

  const handleSendEmail = async () => {
    try {
      setIsSendingEmail(true);
      const res = await documentTemplateService.emailReportCardPdf(student.id, {
        examId: liveExamId,
        templateId: selectedTemplateId || undefined,
        toEmail: recipientEmail.trim() || undefined,
        math: liveSubjects.length === 0 ? grades?.math : undefined,
        science: liveSubjects.length === 0 ? grades?.science : undefined,
        english: liveSubjects.length === 0 ? grades?.english : undefined,
      });
      if (res.sent) {
        toast.success(`Report Card PDF emailed to ${res.to}`);
      } else {
        toast.error(res.error || 'Email not sent. Configure SMTP under Settings → Messaging Channels.');
      }
    } catch (e: any) {
      toast.error(e?.response?.data?.error?.message || e?.message || 'Failed to send Report Card email.');
    } finally {
      setIsSendingEmail(false);
    }
  };

  const issueDate = new Date().toLocaleDateString('en-IN');
  const nowYear = new Date().getFullYear();

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-3xl bg-white p-0 overflow-hidden">
        <DialogHeader className="p-5 border-b flex flex-col gap-2">
          <div className="flex flex-wrap justify-between items-center gap-2 mr-6">
            <DialogTitle className="text-lg font-semibold text-slate-800">Student Report Card</DialogTitle>
            <div className="flex flex-wrap items-center gap-2">
              {templates.length > 0 && (
                <Select value={selectedTemplateId} onValueChange={setSelectedTemplateId}>
                  <SelectTrigger className="h-8 text-xs rounded-xl w-[175px]">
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
              <Button size="sm" disabled={isDownloading} className="gap-1.5 h-8 text-xs rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white" onClick={handleDownloadPdf}>
                {isDownloading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                Download PDF
              </Button>
              <Button size="sm" disabled={isSendingEmail} className="gap-1.5 h-8 text-xs rounded-xl bg-teal-600 hover:bg-teal-700 text-white" onClick={handleSendEmail}>
                {isSendingEmail ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Mail className="h-3.5 w-3.5" />}
                Send via Email
              </Button>
            </div>
          </div>
          <div className="flex items-center gap-2 mr-6">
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
        <div id="report-card-printable-area" className="p-8 bg-white max-h-[72vh] overflow-y-auto">
          <div className="flex justify-between items-center border-b-2 border-slate-200 pb-5 mb-6">
            <div className="flex items-center gap-4">
              <div className="p-2 bg-indigo-50 rounded-xl">
                <EduTrioLogoSimple size="lg" className="drop-shadow-sm" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-slate-900 tracking-tight">Official Academic Report Card</h1>
                <p className="text-xs text-slate-500">{schoolName} • {liveExamName}</p>
              </div>
            </div>
            <div className="text-right">
              <h2 className="text-2xl font-black text-slate-200 uppercase tracking-widest">Report Card</h2>
              <div className="mt-1">
                <p className="text-xs font-medium text-slate-900">Academic Year: <span className="font-normal text-slate-600">{nowYear}-{String(nowYear + 1).slice(-2)}</span></p>
                <p className="text-xs font-medium text-slate-900">Issue Date: <span className="font-normal text-slate-600">{issueDate}</span></p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-6 mb-6 bg-slate-50 p-5 rounded-xl border border-slate-100">
            <div>
              <p className="text-[10px] text-slate-500 uppercase font-semibold mb-1">Student Profile</p>
              <h3 className="text-base font-bold text-slate-900">{student.name}</h3>
              <p className="text-xs text-slate-600">Student ID: {(student as any).admissionNo || student.id}</p>
              <p className="text-xs text-slate-600">Class: {student.grade} (Section {student.class})</p>
            </div>
            <div className="text-right">
              <p className="text-[10px] text-slate-500 uppercase font-semibold mb-1">Overall Performance</p>
              <h3 className="text-3xl font-black text-indigo-600">{displayGrade}</h3>
              <p className="text-xs font-bold text-slate-700">Score: {pct}%</p>
            </div>
          </div>

          <div className="mb-6">
            <h4 className="text-xs font-semibold text-slate-800 mb-3 border-b pb-2 uppercase tracking-wider">Academic Performance</h4>
            {isFetchingReport ? (
              <div className="p-8 text-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin" /> Loading published examination marks...
              </div>
            ) : activeReportError ? (
              <div className="p-6 text-center text-xs text-rose-700 bg-rose-50 rounded-xl border border-rose-200">
                {activeReportError}
              </div>
            ) : subjectRows.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                No published examination marks recorded yet for this student.
              </div>
            ) : (
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left text-slate-500 border-b border-slate-200 bg-slate-50">
                    <th className="p-3 font-medium rounded-tl-lg">Subject</th>
                    <th className="p-3 font-medium text-center">Max Marks</th>
                    <th className="p-3 font-medium text-center">Marks Obtained</th>
                    <th className="p-3 font-medium text-center rounded-tr-lg">Grade</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {subjectRows.map((row, idx) => (
                    <tr key={idx}>
                      <td className="p-3 text-slate-700 font-medium">{row.subjectName}</td>
                      <td className="p-3 text-center text-slate-500">{row.maxMarks}</td>
                      <td className="p-3 text-center font-medium text-slate-900">{row.obtained}</td>
                      <td className="p-3 text-center">
                        <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-slate-100 font-semibold text-slate-700">
                          {row.grade}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-indigo-50/70 border-t-2 border-indigo-200">
                    <td className="p-3 font-bold text-slate-900">Grand Total</td>
                    <td className="p-3 text-center font-bold text-slate-600">{totalMax}</td>
                    <td className="p-3 text-center font-bold text-indigo-700">{totalObtained}</td>
                    <td className="p-3 text-center font-bold text-indigo-700">{pct}%</td>
                  </tr>
                </tfoot>
              </table>
            )}
          </div>

          <div className="mt-12 flex justify-between items-end border-t border-slate-200 pt-6">
            <div className="text-center w-40">
              <div className="border-b border-slate-400 h-6 mb-1.5"></div>
              <p className="text-xs text-slate-500">Class Teacher</p>
            </div>
            <div className="text-center w-40">
              <div className="border-b border-slate-400 h-6 mb-1.5"></div>
              <p className="text-xs text-slate-500">Principal</p>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
