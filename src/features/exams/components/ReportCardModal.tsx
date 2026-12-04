import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Exam, StudentReportCard } from '../types';
import examService from '../examService';
import studentService, { StudentDTO } from '@/api/services/studentService';
import { Download, Award, Loader2, Mail } from 'lucide-react';
import { EduTrioLogoSimple } from '@/components/EduTrioLogo';
import documentTemplateService, { DocumentTemplateDTO } from '@/api/services/documentTemplateService';
import { toast } from '@/components/ui/Toast';

interface ReportCardModalProps {
  exam: Exam | null;
  studentId?: string;
  isOpen: boolean;
  onClose: () => void;
}

export function ReportCardModal({ exam, studentId: initialStudentId, isOpen, onClose }: ReportCardModalProps) {
  const [students, setStudents] = useState<StudentDTO[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState(initialStudentId || '');
  const [reportCard, setReportCard] = useState<StudentReportCard | null>(null);
  const [loadedReportKey, setLoadedReportKey] = useState('');
  const [templates, setTemplates] = useState<DocumentTemplateDTO[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('');
  const [isDownloading, setIsDownloading] = useState(false);
  const [isSendingEmail, setIsSendingEmail] = useState(false);
  const [customRecipient, setCustomRecipient] = useState<{ studentId: string; email: string } | null>(null);

  const selectedStudent = students.find((s) => s.id === selectedStudentId);
  const defaultStudentEmail = selectedStudent?.email || selectedStudent?.guardians?.[0]?.email || '';
  const recipientEmail = customRecipient && customRecipient.studentId === selectedStudentId ? customRecipient.email : defaultStudentEmail;
  const setRecipientEmail = (email: string) => setCustomRecipient({ studentId: selectedStudentId, email });

  const reportRequestKey = isOpen && exam && selectedStudentId ? `${exam.id}:${selectedStudentId}` : '';
  const isLoading = Boolean(reportRequestKey && loadedReportKey !== reportRequestKey);

  useEffect(() => {
    if (!isOpen || !exam) return;
    let cancelled = false;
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
    studentService.getStudents({ classId: exam.classId || undefined, pageSize: 100 }).then((list) => {
      if (cancelled) return;
      setStudents(list);
      setSelectedStudentId((prev) => {
        if (list.length > 0 && (!prev || !list.some((s) => s.id === prev))) {
          return list[0].id;
        }
        return prev;
      });
    });
    return () => {
      cancelled = true;
    };
  }, [isOpen, exam]);

  useEffect(() => {
    if (!reportRequestKey || !exam || !selectedStudentId) return;
    let cancelled = false;
    examService
      .fetchReportCard(selectedStudentId, exam.id)
      .then((data) => {
        if (!cancelled) setReportCard(data);
      })
      .catch(() => {
        if (!cancelled) setReportCard(null);
      })
      .finally(() => {
        if (!cancelled) setLoadedReportKey(reportRequestKey);
      });
    return () => {
      cancelled = true;
    };
  }, [reportRequestKey, exam, selectedStudentId]);

  if (!exam || !isOpen) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-3xl bg-white rounded-2xl p-0 overflow-hidden border border-slate-200 shadow-2xl">
        <DialogHeader className="p-4 border-b border-slate-100 print:hidden flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2 mr-6">
            <DialogTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Award className="h-5 w-5 text-indigo-600" /> Official Academic Report Card
            </DialogTitle>
            <div className="flex flex-wrap items-center gap-2">
              <Select value={selectedStudentId} onValueChange={setSelectedStudentId}>
                <SelectTrigger className="h-8 text-xs rounded-xl w-[180px]">
                  <SelectValue placeholder="Select Student" />
                </SelectTrigger>
                <SelectContent>
                  {students.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.rollNo ? `#${s.rollNo} ` : ''}{s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {templates.length > 0 && (
                <Select value={selectedTemplateId} onValueChange={setSelectedTemplateId}>
                  <SelectTrigger className="h-8 text-xs rounded-xl w-[160px]">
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
                disabled={!selectedStudentId || isDownloading}
                onClick={async () => {
                  if (!selectedStudentId) return;
                  try {
                    setIsDownloading(true);
                    await documentTemplateService.downloadReportCardPdf(selectedStudentId, {
                      examId: exam.id,
                      templateId: selectedTemplateId || undefined,
                    });
                    toast.success('Report Card PDF downloaded.');
                  } catch (e: any) {
                    toast.error(e?.message || 'Failed to download Report Card PDF.');
                  } finally {
                    setIsDownloading(false);
                  }
                }}
                className="gap-1.5 rounded-xl h-8 text-xs bg-indigo-600 hover:bg-indigo-700 text-white"
              >
                {isDownloading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                Download PDF
              </Button>
              <Button
                size="sm"
                disabled={!selectedStudentId || isSendingEmail}
                onClick={async () => {
                  if (!selectedStudentId) return;
                  try {
                    setIsSendingEmail(true);
                    const res = await documentTemplateService.emailReportCardPdf(selectedStudentId, {
                      examId: exam.id,
                      templateId: selectedTemplateId || undefined,
                      toEmail: recipientEmail.trim() || undefined,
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
                }}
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

        {isLoading ? (
          <div className="p-16 text-center text-xs text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin inline mr-2" /> Generating report card from saved marks...
          </div>
        ) : !reportCard ? (
          <div className="p-16 text-center text-xs text-slate-400">
            Select a student with marks recorded to preview their report card.
          </div>
        ) : (
          <div id="report-card-printable" className="p-8 bg-white max-h-[80vh] overflow-y-auto space-y-6">
            <div className="text-center border-b-2 border-indigo-600 pb-4">
              <div className="flex justify-center mb-2">
                <EduTrioLogoSimple size="lg" />
              </div>
              <h1 className="text-xl font-black text-slate-900 uppercase tracking-wide">
                Academic Progress Report
              </h1>
              <div className="mt-2 inline-block px-4 py-1 bg-indigo-50 border border-indigo-200 rounded-full text-indigo-800 text-xs font-bold uppercase tracking-wider">
                {exam.title}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs">
              <div className="space-y-1.5">
                <p><span className="font-bold text-slate-700">Student Name:</span> {reportCard.studentName}</p>
                <p><span className="font-bold text-slate-700">Student ID:</span> {reportCard.admissionNo}</p>
              </div>
              <div className="space-y-1.5">
                <p><span className="font-bold text-slate-700">Roll Number:</span> {reportCard.rollNo || '—'}</p>
                <p><span className="font-bold text-slate-700">Class & Section:</span> {reportCard.className} ({reportCard.section})</p>
              </div>
            </div>

            <table className="w-full text-xs border border-slate-200 rounded-xl overflow-hidden">
              <thead className="bg-indigo-50/80 text-indigo-950 font-bold border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3 text-left">Subject</th>
                  <th className="py-2.5 px-3 text-center">Max Marks</th>
                  <th className="py-2.5 px-3 text-center">Marks Obtained</th>
                  <th className="py-2.5 px-3 text-center">Grade</th>
                  <th className="py-2.5 px-3 text-left">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reportCard.scholasticResults.map((res) => (
                  <tr key={res.subjectName}>
                    <td className="py-2 px-3 font-semibold text-slate-900">{res.subjectName}</td>
                    <td className="py-2 px-3 text-center text-slate-600">{res.maxMarks}</td>
                    <td className="py-2 px-3 text-center font-bold text-slate-900">{res.marksObtained}</td>
                    <td className="py-2 px-3 text-center font-bold text-indigo-600">{res.grade}</td>
                    <td className="py-2 px-3 text-slate-500 text-[11px]">{res.remarks}</td>
                  </tr>
                ))}
                <tr className="bg-slate-50 font-bold text-slate-900 border-t-2 border-slate-200">
                  <td className="py-2.5 px-3">Grand Total</td>
                  <td className="py-2.5 px-3 text-center">{reportCard.maxTotalMarks}</td>
                  <td className="py-2.5 px-3 text-center text-indigo-700 font-black">{reportCard.totalMarks}</td>
                  <td className="py-2.5 px-3 text-center text-indigo-700">{reportCard.overallGrade}</td>
                  <td className="py-2.5 px-3 text-emerald-700">{reportCard.percentage}% ({reportCard.resultStatus})</td>
                </tr>
              </tbody>
            </table>

            <div className="pt-8 flex justify-between text-center text-xs text-slate-600">
              <div><div className="w-28 border-b border-slate-400 mb-1" />Class Teacher</div>
              <div><div className="w-28 border-b border-slate-400 mb-1" />Exam Controller</div>
              <div><div className="w-28 border-b border-slate-400 mb-1" />Principal</div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
