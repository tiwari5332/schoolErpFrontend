import React, { useEffect, useState } from 'react';
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FeeRecord } from '../Constants';
import { Download, Loader2, Mail } from 'lucide-react';
import { EduTrioLogoSimple } from "@/components/EduTrioLogo";
import feeService, { StudentLedgerDTO } from '@/api/services/feeService';
import documentTemplateService, { DocumentTemplateDTO } from '@/api/services/documentTemplateService';
import { toast } from '@/components/ui/Toast';

interface FeeReceiptModalProps {
  record?: FeeRecord;
  isOpen: boolean;
  onClose: () => void;
}

interface SchoolHeaderInfo {
  name: string;
  addressText: string;
  phone: string;
  email: string;
}

export function FeeReceiptModal({ record, isOpen, onClose }: FeeReceiptModalProps) {
  const [schoolInfo, setSchoolInfo] = useState<SchoolHeaderInfo>({
    name: 'School Administration',
    addressText: '',
    phone: '',
    email: '',
  });
  const [ledger, setLedger] = useState<StudentLedgerDTO | null>(null);
  const [templates, setTemplates] = useState<DocumentTemplateDTO[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('');
  const [isDownloading, setIsDownloading] = useState(false);
  const [isSendingEmail, setIsSendingEmail] = useState(false);
  const [customRecipient, setCustomRecipient] = useState<{ studentId: string; email: string } | null>(null);
  const defaultLedgerEmail = (ledger as any)?.student?.guardians?.[0]?.email || (ledger as any)?.student?.email || '';
  const recipientEmail =
    customRecipient && customRecipient.studentId === (record?.studentId || '')
      ? customRecipient.email
      : defaultLedgerEmail;
  const setRecipientEmail = (email: string) => setCustomRecipient({ studentId: record?.studentId || '', email });

  useEffect(() => {
    if (!isOpen || !record) return;
    let cancelled = false;
    import('@/store').then(({ useSchoolStore }) => {
      useSchoolStore.getState().fetchSchoolProfileOnce().then((s) => {
        if (!cancelled && s) {
          const addr = s.address
            ? [s.address.line1, s.address.city, s.address.state, s.address.pincode].filter(Boolean).join(', ')
            : '';
          setSchoolInfo({
            name: s.name || 'School Administration',
            addressText: addr,
            phone: s.phone || '',
            email: s.email || '',
          });
        }
      }).catch(() => { });
    });

    feeService
      .getStudentLedger(record.studentId)
      .then((data) => {
        if (!cancelled) setLedger(data);
      })
      .catch(() => {
        if (!cancelled) setLedger(null);
      });

    documentTemplateService
      .getTemplates('FEE_RECEIPT')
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
  }, [isOpen, record]);

  if (!record) return null;

  const activeTemplate = templates.find((t) => t.id === selectedTemplateId);
  const latestTrx = record.transactions?.[0];
  const receiptDate = latestTrx?.date
    ? new Date(latestTrx.date).toLocaleDateString()
    : new Date().toLocaleDateString();
  const receiptNo = latestTrx?.receiptNo || latestTrx?.id || record.studentId;
  const linesToDisplay = ledger?.lines || [];
  const totalBilled = ledger?.summary?.totalBilled ?? record.totalAmount;
  const totalConcession = ledger?.summary?.totalConcession ?? (record.breakdown?.discount || 0);
  const totalPaid = ledger?.summary?.totalPaid ?? record.amountPaid;
  const balance = ledger?.summary?.outstanding ?? record.balance;

  const handleDownloadPdf = async () => {
    try {
      setIsDownloading(true);
      await documentTemplateService.downloadFeeReceiptPdf(record.studentId, {
        paymentId: latestTrx?.paymentId,
        templateId: selectedTemplateId || undefined,
        receiptNo,
      });
      toast.success(`Downloaded PDF receipt (${receiptNo})`);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to download receipt PDF.');
    } finally {
      setIsDownloading(false);
    }
  };

  const handleSendEmail = async () => {
    try {
      setIsSendingEmail(true);
      const res = await documentTemplateService.emailFeeReceiptPdf(record.studentId, {
        paymentId: latestTrx?.paymentId,
        templateId: selectedTemplateId || undefined,
        toEmail: recipientEmail.trim() || undefined,
      });
      if (res.sent) {
        toast.success(`Fee Receipt PDF emailed to ${res.to}`);
      } else {
        toast.error(res.error || 'Email not sent. Configure SMTP under Settings → Messaging Channels.');
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.error?.message || err?.message || 'Failed to send fee receipt email.');
    } finally {
      setIsSendingEmail(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl bg-white rounded-2xl p-0 overflow-hidden border border-slate-200/80 shadow-2xl">
        <DialogHeader className="p-4 border-b border-slate-100 flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2 mr-6">
            <DialogTitle className="text-base font-bold text-slate-900">Fee Receipt Preview</DialogTitle>
            <div className="flex flex-wrap items-center gap-2">
              {templates.length > 0 && (
                <Select value={selectedTemplateId} onValueChange={setSelectedTemplateId}>
                  <SelectTrigger className="h-8 text-xs rounded-xl w-[180px]">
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
                disabled={isDownloading}
                onClick={handleDownloadPdf}
                className="gap-1.5 rounded-xl h-8 text-xs bg-emerald-600 hover:bg-emerald-700 text-white"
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
              placeholder="Guardian/parent email (auto-resolved if left blank)"
              className="flex-1 text-xs border border-slate-200 rounded-lg px-2.5 py-1 bg-slate-50/70"
            />
          </div>
        </DialogHeader>

        {/* Preview Area */}
        <div
          className="p-8 bg-white max-h-[75vh] overflow-y-auto"
          style={activeTemplate ? { borderTop: `4px solid ${activeTemplate.accentColor}` } : undefined}
        >
          <div className="flex justify-between items-center border-b-2 border-slate-200 pb-5 mb-6">
            <div className="flex items-center gap-4">
              <div className="p-2 bg-indigo-50 rounded-xl">
                <EduTrioLogoSimple size="lg" className="drop-shadow-sm" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-slate-900 tracking-tight">{schoolInfo.name}</h1>
                {schoolInfo.addressText && <p className="text-xs text-slate-500">{schoolInfo.addressText}</p>}
                {(schoolInfo.phone || schoolInfo.email) && (
                  <p className="text-xs text-slate-500">
                    {[schoolInfo.phone ? `Phone: ${schoolInfo.phone}` : '', schoolInfo.email ? `Email: ${schoolInfo.email}` : '']
                      .filter(Boolean)
                      .join(' | ')}
                  </p>
                )}
              </div>
            </div>
            <div className="text-right">
              <h2 className="text-lg font-extrabold uppercase tracking-wider" style={{ color: activeTemplate?.accentColor || '#1E293B' }}>
                {activeTemplate?.headerTitle || 'Receipt'}
              </h2>
              <div className="mt-1">
                <p className="text-xs font-semibold text-slate-900">
                  Receipt No: <span className="font-normal text-slate-600">{receiptNo}</span>
                </p>
                <p className="text-xs font-semibold text-slate-900">
                  Date: <span className="font-normal text-slate-600">{receiptDate}</span>
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-6 mb-6 bg-slate-50 p-4 rounded-xl border border-slate-100">
            <div>
              <p className="text-[10px] text-slate-500 uppercase font-bold tracking-wider mb-0.5">Student Details</p>
              <h3 className="text-base font-bold text-slate-900">{record.studentName}</h3>
              <p className="text-xs text-slate-600">Student ID: {ledger?.student?.admissionNo || record.studentId}</p>
              <p className="text-xs text-slate-600">Class: {record.className}</p>
            </div>
            <div className="text-right">
              <p className="text-[10px] text-slate-500 uppercase font-bold tracking-wider mb-0.5">Fee Status</p>
              <h3 className={`text-base font-bold ${balance === 0 ? 'text-emerald-600' : 'text-amber-600'}`}>
                {balance === 0 ? 'Fully Paid' : 'Balance Pending'}
              </h3>
              <p className="text-xs text-slate-600">Total Billed: ₹{totalBilled.toLocaleString()}</p>
            </div>
          </div>

          <div className="mb-6">
            <h4 className="text-xs font-bold text-slate-800 mb-2 border-b border-slate-100 pb-1.5 uppercase tracking-wider">
              Fee Breakdown
            </h4>
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-slate-500 border-b border-slate-200">
                  <th className="pb-2 font-semibold">Description</th>
                  <th className="pb-2 font-semibold text-right">Amount (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {linesToDisplay.length > 0 ? (
                  linesToDisplay.map((line) => (
                    <tr key={line.id}>
                      <td className="py-2.5 text-slate-700">
                        {line.categoryName} {line.period ? `(${line.period})` : ''}
                      </td>
                      <td className="py-2.5 text-right font-medium text-slate-900">
                        {Number(line.amount || 0).toLocaleString()}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td className="py-2.5 text-slate-700">Consolidated Fee Charges</td>
                    <td className="py-2.5 text-right font-medium text-slate-900">{totalBilled.toLocaleString()}</td>
                  </tr>
                )}
                {totalConcession > 0 && (
                  <tr>
                    <td className="py-2.5 text-emerald-600 font-semibold">Discount / Concession</td>
                    <td className="py-2.5 text-right font-semibold text-emerald-600">-{totalConcession.toLocaleString()}</td>
                  </tr>
                )}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-slate-800">
                  <td className="py-2.5 font-bold text-slate-900">Total Billed</td>
                  <td className="py-2.5 text-right font-bold text-slate-900">₹{totalBilled.toLocaleString()}</td>
                </tr>
              </tfoot>
            </table>
          </div>

          {record.transactions && record.transactions.length > 0 && (
            <div className="mb-6">
              <h4 className="text-xs font-bold text-slate-800 mb-2 border-b border-slate-100 pb-1.5 uppercase tracking-wider">
                Payment History
              </h4>
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left text-slate-500 border-b border-slate-200">
                    <th className="pb-2 font-semibold">Receipt #</th>
                    <th className="pb-2 font-semibold">Date</th>
                    <th className="pb-2 font-semibold">Method</th>
                    <th className="pb-2 font-semibold text-right">Amount (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {record.transactions.map((trx) => (
                    <tr key={trx.id}>
                      <td className="py-2 text-slate-700 font-mono">{trx.receiptNo || trx.id}</td>
                      <td className="py-2 text-slate-700">{new Date(trx.date).toLocaleDateString()}</td>
                      <td className="py-2 text-slate-700">{trx.method}</td>
                      <td className="py-2 text-right font-semibold text-emerald-600">
                        {trx.status === 'REFUNDED' ? '(Refunded) ' : '+'}₹{trx.amount.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="flex justify-end pt-3 border-t-2 border-slate-200">
            <div className="w-64 space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-slate-600">Total Amount:</span>
                <span className="font-semibold text-slate-900">₹{totalBilled.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-slate-600">Total Paid:</span>
                <span className="font-semibold text-emerald-600">₹{totalPaid.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-sm font-bold pt-2 border-t border-slate-200">
                <span className="text-slate-900">Balance Due:</span>
                <span className="text-rose-600">₹{balance.toLocaleString()}</span>
              </div>
            </div>
          </div>

          {activeTemplate?.footerNote && (
            <p className="mt-6 text-center text-[11px] text-slate-400 italic">{activeTemplate.footerNote}</p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
