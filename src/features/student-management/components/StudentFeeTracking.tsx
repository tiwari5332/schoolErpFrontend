import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "../../../components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../../components/ui/table";
import { Input } from "../../../components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "../../../components/ui/avatar";
import { Badge } from "../../../components/ui/badge";
import { Button } from "../../../components/ui/button";
import { Search, IndianRupee, Bell, Receipt, Loader2 } from "lucide-react";
import { Student } from '../constant';
import feeService, { FeeRecordDTO } from '@/api/services/feeService';
import { FeeReceiptModal } from '@/features/fee-management/Components/FeeReceiptModal';
import { FeePaymentForm } from '@/features/fee-management/Components/FeePaymentForm';
import { FeeRecord } from '@/features/fee-management/Constants';
import { toast } from '@/components/ui/Toast';

interface StudentFeeTrackingProps {
  students: Student[];
}

export function StudentFeeTracking({ students = [] }: StudentFeeTrackingProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [feeRecordsByStudent, setFeeRecordsByStudent] = useState<Map<string, FeeRecordDTO>>(new Map());
  const [isSendingReminders, setIsSendingReminders] = useState(false);
  const [remindingId, setRemindingId] = useState<string | null>(null);
  const [receiptRecord, setReceiptRecord] = useState<FeeRecord | undefined>(undefined);
  const [isReceiptOpen, setIsReceiptOpen] = useState(false);
  const [payRecord, setPayRecord] = useState<FeeRecord | undefined>(undefined);
  const [isPayOpen, setIsPayOpen] = useState(false);

  const loadFees = () => {
    feeService
      .getFees()
      .then((list) => {
        const m = new Map<string, FeeRecordDTO>();
        for (const r of list) {
          m.set(r.studentId, r);
        }
        setFeeRecordsByStudent(m);
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadFees();
  }, [students]);

  const safeStudents = Array.isArray(students) ? students : [];

  const filteredStudents = safeStudents.filter((student) => {
    if (!student) return false;
    const name = student.name || '';
    const id = student.id || '';
    const adm = (student as any).admissionNo || '';
    const query = (searchTerm || '').toLowerCase();
    return name.toLowerCase().includes(query) || id.toLowerCase().includes(query) || adm.toLowerCase().includes(query);
  });

  const buildFeeRecord = (student: Student): FeeRecord => {
    const live = feeRecordsByStudent.get(student.id);
    if (live) return live as unknown as FeeRecord;
    const balance = Number((student as any).feeDue || 0);
    return {
      id: student.id,
      studentId: student.id,
      studentName: student.name,
      className: `${student.grade} - ${student.class}`,
      totalAmount: balance,
      amountPaid: 0,
      balance,
      status: balance <= 0 ? 'Paid' : 'Pending',
      dueDate: new Date().toISOString().split('T')[0],
      breakdown: { tuition: balance, transport: 0, library: 0, exam: 0, lateFee: 0, discount: 0 },
      transactions: [],
    };
  };

  const handleRemindDefaulters = async () => {
    const defaulterIds = filteredStudents
      .filter((s) => buildFeeRecord(s).balance > 0)
      .map((s) => s.id);
    if (defaulterIds.length === 0) {
      toast.info('No fee defaulters found.');
      return;
    }
    try {
      setIsSendingReminders(true);
      await feeService.sendReminders(defaulterIds, 'EMAIL');
      toast.success(`Email reminders queued/sent for ${defaulterIds.length} student(s).`);
    } catch (e: any) {
      toast.error(e?.response?.data?.error?.message || e?.message || 'Failed to send fee reminders.');
    } finally {
      setIsSendingReminders(false);
    }
  };

  const handleSendSingleReminder = async (studentId: string) => {
    try {
      setRemindingId(studentId);
      await feeService.sendReminders([studentId], 'EMAIL');
      toast.success('Fee reminder email sent.');
    } catch (e: any) {
      toast.error(e?.response?.data?.error?.message || e?.message || 'Failed to send reminder.');
    } finally {
      setRemindingId(null);
    }
  };

  const handleSavePayment = async (updatedRecord: FeeRecord) => {
    const latest = updatedRecord.transactions?.[0];
    if (!latest) return;
    try {
      await feeService.collectFee({
        studentId: updatedRecord.studentId,
        amount: latest.amount,
        mode: latest.method,
        reference: latest.remarks,
      });
      toast.success('Payment recorded and receipt generated.');
      setIsPayOpen(false);
      loadFees();
    } catch (e: any) {
      toast.error(e?.message || 'Failed to collect fee.');
    }
  };

  const formatCurrency = (amount: number) =>
    new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount);

  return (
    <Card className="border-0 shadow-xl hover-lift glass-card">
      <CardHeader className="pb-4">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <CardTitle className="text-lg font-semibold bg-gradient-to-r from-emerald-600 to-teal-600 bg-clip-text text-transparent">
              Fee Tracking Overview
            </CardTitle>
            <CardDescription className="text-sm text-slate-500">
              Live student fee ledger, receipts &amp; email reminders
            </CardDescription>
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Search student..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 h-10 w-full sm:w-[210px] border-2 border-slate-200 focus:border-emerald-300"
              />
            </div>
            <Button
              disabled={isSendingReminders}
              onClick={handleRemindDefaulters}
              className="gap-2 bg-emerald-600 hover:bg-emerald-700 text-white shadow-md shadow-emerald-200"
            >
              {isSendingReminders ? <Loader2 className="h-4 w-4 animate-spin" /> : <Bell className="h-4 w-4" />}
              Remind Defaulters
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="border-slate-100">
                <TableHead className="font-medium text-slate-600 pl-6">Student Info</TableHead>
                <TableHead className="font-medium text-slate-600 text-right">Total Fee</TableHead>
                <TableHead className="font-medium text-slate-600 text-right">Paid</TableHead>
                <TableHead className="font-medium text-slate-600 text-right">Balance</TableHead>
                <TableHead className="font-medium text-slate-600 text-center">Status</TableHead>
                <TableHead className="font-medium text-slate-600 text-right pr-6">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredStudents.slice(0, 15).map((student) => {
                const fees = buildFeeRecord(student);

                return (
                  <TableRow key={student.id} className="border-slate-100 hover:bg-slate-50/50 transition-colors">
                    <TableCell className="pl-6">
                      <div className="flex items-center gap-3">
                        <Avatar className="h-9 w-9 ring-1 ring-slate-200">
                          <AvatarImage src={student.avatar} />
                          <AvatarFallback className="gradient-emerald text-white font-medium text-xs">
                            {(student.name || 'S').split(' ').filter(Boolean).map((n) => n[0]).join('')}
                          </AvatarFallback>
                        </Avatar>
                        <div className="space-y-0.5">
                          <div className="font-medium text-slate-900">{student.name}</div>
                          <div className="text-xs text-slate-500">{(student as any).admissionNo || student.id} • {student.grade}</div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <span className="font-medium text-slate-700">{formatCurrency(fees.totalAmount)}</span>
                    </TableCell>
                    <TableCell className="text-right">
                      <span className="font-medium text-emerald-600">{formatCurrency(fees.amountPaid)}</span>
                    </TableCell>
                    <TableCell className="text-right">
                      <span className="font-bold text-rose-600">{formatCurrency(fees.balance)}</span>
                    </TableCell>
                    <TableCell className="text-center">
                      <Badge
                        variant="outline"
                        className={
                          fees.status === 'Paid'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : fees.status === 'Pending' || fees.status === 'Partial'
                            ? 'bg-amber-50 text-amber-700 border-amber-200'
                            : 'bg-rose-50 text-rose-700 border-rose-200'
                        }
                      >
                        {fees.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right pr-6">
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 w-8 p-0 hover:bg-rose-50 text-rose-600"
                          disabled={fees.balance <= 0 || remindingId === student.id}
                          onClick={() => handleSendSingleReminder(student.id)}
                          title="Send Fee Reminder Email"
                        >
                          {remindingId === student.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Bell className="h-4 w-4" />}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 w-8 p-0 hover:bg-emerald-50 text-emerald-600"
                          disabled={fees.balance <= 0}
                          onClick={() => {
                            setPayRecord(fees);
                            setIsPayOpen(true);
                          }}
                          title="Record Payment"
                        >
                          <IndianRupee className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 w-8 p-0 hover:bg-cyan-50 text-cyan-600"
                          onClick={() => {
                            setReceiptRecord(fees);
                            setIsReceiptOpen(true);
                          }}
                          title="View & Download/Email Receipt"
                        >
                          <Receipt className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>

          {filteredStudents.length === 0 && (
            <div className="p-8 text-center text-slate-400 text-xs">No students found.</div>
          )}
        </div>
      </CardContent>

      <FeeReceiptModal
        record={receiptRecord}
        isOpen={isReceiptOpen}
        onClose={() => setIsReceiptOpen(false)}
      />

      <FeePaymentForm
        record={payRecord}
        isOpen={isPayOpen}
        onClose={() => setIsPayOpen(false)}
        onSave={handleSavePayment}
      />
    </Card>
  );
}
