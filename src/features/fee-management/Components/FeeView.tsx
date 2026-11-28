import React, { useState, useMemo, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  Download,
  Plus,
  TrendingUp,
  Calendar as CalendarIcon,
  ArrowRight,
  IndianRupee,
  Clock,
  AlertCircle,
  CheckCircle,
  FileText,
  ShieldCheck,
  Sparkles,
  Layers,
  RotateCcw,
  Printer,
  Mail,
} from "lucide-react";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';

import { FeeRecord, FEE_STATUSES } from '../Constants';
import { useFeeManagement } from '../hooks/useFeeManagement';
import { FeeStats } from './FeeStats';
import { FeeFilters } from './FeeFilters';
import { FeeTable } from './FeeTable';
import { FeePaymentForm } from './FeePaymentForm';
import { FeeReceiptModal } from './FeeReceiptModal';
import feeService, { StudentLedgerDTO } from '../../../api/services/feeService';
import { useClassesQuery } from '../../../api/queries/useAcademicQuery';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { toast } from '@/components/ui/Toast';
import { useAppStore } from '@/store';

export function FeeView() {
  const {
    records,
    filteredRecords,
    isLoading,
    searchTerm,
    setSearchTerm,
    selectedStatus,
    setSelectedStatus,
    selectedClass,
    setSelectedClass,
    selectedMonth,
    setSelectedMonth,
    isPaymentFormOpen,
    setIsPaymentFormOpen,
    isReceiptModalOpen,
    setIsReceiptModalOpen,
    selectedRecord,
    selectedIds,
    handleToggleSelect,
    handleToggleSelectAll,
    handleBulkRemind,
    handleRecordPayment,
    handleViewReceipt,
    handleSendReminder,
    handleSavePayment,
    handleRefundPayment,
    refetchFees,
  } = useFeeManagement();

  const user = useAppStore((s) => s.user);
  const currentRole = String(user?.role || 'ADMIN').toUpperCase();
  const canManageFees = currentRole === 'ADMIN' || currentRole === 'ACCOUNTANT' || currentRole === 'SUPER_ADMIN';

  const { classes: academicClasses } = useClassesQuery();
  const [activeTab, setActiveTab] = useState<string>('dashboard');

  // Fee Categories & Structures state
  const [categories, setCategories] = useState<Array<{ id: string; name: string; code: string; description?: string | null }>>([]);
  const [structures, setStructures] = useState<any[]>([]);
  const [isStructureOpen, setIsStructureOpen] = useState(false);
  const [structName, setStructName] = useState('');
  const [structClassId, setStructClassId] = useState('');
  const [structCategoryId, setStructCategoryId] = useState('');
  const [structAmount, setStructAmount] = useState('2500');
  const [structFrequency, setStructFrequency] = useState<'MONTHLY' | 'QUARTERLY' | 'ANNUALLY' | 'ONE_TIME'>('MONTHLY');

  // New Category form state
  const [isCategoryOpen, setIsCategoryOpen] = useState(false);
  const [catName, setCatName] = useState('');
  const [catCode, setCatCode] = useState('');
  const [catDesc, setCatDesc] = useState('');

  // Custom Student Fee Assign modal
  const [isAssignFeeOpen, setIsAssignFeeOpen] = useState(false);
  const [assignStudentId, setAssignStudentId] = useState('');
  const [assignCategoryId, setAssignCategoryId] = useState('');
  const [assignAmount, setAssignAmount] = useState('');
  const [assignPeriod, setAssignPeriod] = useState(new Date().toISOString().slice(0, 7));
  const [assignDueDate, setAssignDueDate] = useState(new Date().toISOString().split('T')[0]);

  // Ledger Modal state
  const [isLedgerOpen, setIsLedgerOpen] = useState(false);
  const [ledgerData, setLedgerData] = useState<StudentLedgerDTO | null>(null);
  const [ledgerLoading, setLedgerLoading] = useState(false);

  // Refund Dialog state
  const [refundTarget, setRefundTarget] = useState<{ paymentId: string; receiptNo: string; amount: number } | null>(null);
  const [refundReason, setRefundReason] = useState('');

  // Dashboard filter states
  const [dashboardDate, setDashboardDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [dashboardClass, setDashboardClass] = useState<string>('all');
  const [dashboardStatus, setDashboardStatus] = useState<string>('all');

  const loadCategoriesAndStructures = () => {
    feeService
      .getCategories()
      .then((cats) => {
        setCategories(cats);
        if (cats.length > 0 && !structCategoryId) setStructCategoryId(cats[0].id);
        if (cats.length > 0 && !assignCategoryId) setAssignCategoryId(cats[0].id);
      })
      .catch(() => {});
    feeService.getStructures().then(setStructures).catch(() => {});
  };

  useEffect(() => {
    loadCategoriesAndStructures();
  }, []);

  const handleOpenLedger = async (record: FeeRecord) => {
    setIsLedgerOpen(true);
    setLedgerLoading(true);
    try {
      const data = await feeService.getStudentLedger(record.studentId);
      setLedgerData(data);
    } catch (e: any) {
      toast.error(e?.message || 'Failed to load student ledger.');
      setLedgerData(null);
    } finally {
      setLedgerLoading(false);
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim() || !catCode.trim()) return;
    try {
      await feeService.createCategory({
        name: catName.trim(),
        code: catCode.trim().toUpperCase(),
        description: catDesc.trim() || undefined,
      });
      toast.success('Fee category created.');
      setIsCategoryOpen(false);
      setCatName('');
      setCatCode('');
      setCatDesc('');
      loadCategoriesAndStructures();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to create category.');
    }
  };

  const handleCreateStructure = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!structName.trim() || !structClassId || !structCategoryId) return;
    try {
      await feeService.createStructure({
        name: structName.trim(),
        classId: structClassId,
        frequency: structFrequency,
        heads: [{ categoryId: structCategoryId, amount: Number(structAmount) || 0 }],
      });
      toast.success('Fee structure created and billed to enrolled students!');
      setIsStructureOpen(false);
      setStructName('');
      loadCategoriesAndStructures();
      refetchFees?.();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to create fee structure.');
    }
  };

  const handleAssignCustomFee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignStudentId || !assignCategoryId || !assignAmount) return;
    try {
      await feeService.assignStudentFee(assignStudentId, {
        categoryId: assignCategoryId,
        amount: Number(assignAmount),
        period: assignPeriod,
        dueDate: assignDueDate,
      });
      toast.success('Custom fee line assigned to student ledger.');
      setIsAssignFeeOpen(false);
      setAssignAmount('');
      refetchFees?.();
      if (isLedgerOpen && ledgerData?.student?.id === assignStudentId) {
        const refreshed = await feeService.getStudentLedger(assignStudentId);
        setLedgerData(refreshed);
      }
    } catch (err: any) {
      toast.error(err?.message || 'Failed to assign custom fee.');
    }
  };

  const handleConfirmRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refundTarget || !refundReason.trim()) return;
    await handleRefundPayment(refundTarget.paymentId, refundReason.trim());
    setRefundTarget(null);
    setRefundReason('');
  };

  const handleRemindAllPending = async () => {
    const pendingStudentIds = records.filter((r) => r.balance > 0).map((r) => r.studentId);
    if (pendingStudentIds.length === 0) {
      toast.info('No pending fee balances found.');
      return;
    }
    try {
      const res = await feeService.sendReminders(pendingStudentIds);
      toast.success(`Email reminders processed for ${res?.sent ?? pendingStudentIds.length} students (${res?.delivered ?? 0} delivered).`);
    } catch (e: any) {
      toast.error(e?.message || 'Failed to dispatch reminders.');
    }
  };

  const handleExportCsv = () => {
    const headers = ['Student ID', 'Student Name', 'Class', 'Total Billed', 'Paid', 'Balance', 'Due Date', 'Status'];
    const rows = records.map((r) => [
      r.studentId,
      `"${r.studentName.replace(/"/g, '""')}"`,
      `"${r.className.replace(/"/g, '""')}"`,
      r.totalAmount,
      r.amountPaid,
      r.balance,
      r.dueDate,
      r.status,
    ]);
    const csv = [headers.join(','), ...rows.map((row) => row.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `fee_statement_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success('Fee report CSV downloaded.');
  };

  // Filtered dashboard records
  const dashboardFilteredRecords = useMemo(() => {
    return records.filter((r) => {
      const matchesCls =
        dashboardClass === 'all' ||
        r.classId === dashboardClass ||
        r.className.toLowerCase().includes(dashboardClass.toLowerCase());
      const matchesStatus = dashboardStatus === 'all' || r.status === dashboardStatus;
      return matchesCls && matchesStatus;
    });
  }, [records, dashboardClass, dashboardStatus]);

  // Fee Analytics Stats
  const dashboardStats = useMemo(() => {
    const totalBilling = dashboardFilteredRecords.reduce((sum, r) => sum + r.totalAmount, 0);
    const totalCollected = dashboardFilteredRecords.reduce((sum, r) => sum + r.amountPaid, 0);
    const totalDues = dashboardFilteredRecords.reduce((sum, r) => sum + r.balance, 0);
    const paidCount = dashboardFilteredRecords.filter((r) => r.status === 'Paid').length;
    const partialCount = dashboardFilteredRecords.filter((r) => r.status === 'Partial').length;
    const pendingCount = dashboardFilteredRecords.filter((r) => r.status === 'Pending').length;
    const overdueCount = dashboardFilteredRecords.filter((r) => r.status === 'Overdue').length;
    const totalRecords = dashboardFilteredRecords.length;

    const collectionRate = totalBilling > 0 ? ((totalCollected / totalBilling) * 100).toFixed(1) : '0.0';

    return {
      totalBilling,
      totalCollected,
      totalDues,
      paidCount,
      partialCount,
      pendingCount,
      overdueCount,
      totalRecords,
      collectionRate,
    };
  }, [dashboardFilteredRecords]);

  const pieData = [
    { name: 'Paid Accounts', value: dashboardStats.paidCount, color: '#10b981' },
    { name: 'Partial Payments', value: dashboardStats.partialCount, color: '#0ea5e9' },
    { name: 'Pending Dues', value: dashboardStats.pendingCount, color: '#f59e0b' },
    { name: 'Overdue Notices', value: dashboardStats.overdueCount, color: '#f43f5e' },
  ].filter((d) => d.value > 0);

  const allTransactions = useMemo(() => {
    const trxs: Array<{
      trxId: string;
      paymentId?: string;
      receiptNo?: string;
      date: string;
      studentName: string;
      studentId: string;
      className: string;
      amount: number;
      method: string;
      remarks: string;
      status?: 'SUCCESS' | 'REFUNDED';
    }> = [];

    records.forEach((r) => {
      (r.transactions || []).forEach((t) => {
        trxs.push({
          trxId: t.id,
          paymentId: t.paymentId,
          receiptNo: t.receiptNo,
          date: t.date,
          studentName: r.studentName,
          studentId: r.studentId,
          className: r.className,
          amount: t.amount,
          method: t.method,
          remarks: t.remarks,
          status: t.status || 'SUCCESS',
        });
      });
    });

    return trxs.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [records]);

  const formattedToday = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    weekday: 'long',
  });

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row gap-4 justify-between items-start sm:items-center print:hidden">
        <div>
          <h2 className="text-2xl font-bold bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600 bg-clip-text text-transparent">
            Fee Management
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Manage class fee structures, student ledgers, real-time collections, refunds, and email reminders
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canManageFees && (
            <>
              <Button
                variant="outline"
                onClick={handleRemindAllPending}
                className="gap-2 border-slate-200 hover:border-indigo-300 hover:bg-indigo-50 text-xs rounded-xl h-10 px-4 transition-all"
              >
                <Mail className="h-4 w-4 text-indigo-600" />
                Email All Defaulters
              </Button>
              <Button
                variant="outline"
                onClick={() => setIsStructureOpen(true)}
                className="gap-2 border-slate-200 hover:border-emerald-300 hover:bg-emerald-50 text-xs rounded-xl h-10 px-4 transition-all"
              >
                <Layers className="h-4 w-4 text-emerald-600" />
                Create Fee Structure
              </Button>
              <Button
                onClick={() => {
                  const firstDue = records.find((r) => r.balance > 0) || records[0];
                  if (firstDue) handleRecordPayment(firstDue);
                  else toast.info('No student accounts found to collect payment.');
                }}
                className="gap-2 gradient-emerald text-white shadow-colored-emerald hover:scale-[1.02] transition-all duration-200 h-10 px-4 rounded-xl text-xs font-semibold"
              >
                <Plus className="h-4 w-4" />
                Collect Payment
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex border-b border-slate-200 gap-6 overflow-x-auto scrollbar-hide print:hidden">
        {[
          { id: 'dashboard', label: 'Dashboard' },
          { id: 'fee-records', label: 'Fee Records & Ledgers' },
          { id: 'structures', label: 'Structures & Categories' },
          { id: 'payment-history', label: 'Payment History & Refunds' },
          { id: 'reports', label: 'Reports & Export' },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`pb-3 text-xs font-bold transition-all relative whitespace-nowrap ${
              activeTab === tab.id ? 'text-emerald-600 border-b-2 border-emerald-600' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: DASHBOARD */}
      {activeTab === 'dashboard' && (
        <div className="space-y-6">
          <div className="relative overflow-hidden rounded-2xl p-6 text-white shadow-lg bg-gradient-to-r from-emerald-600 via-teal-500 to-cyan-500 transition-all">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-white/90">
                  <TrendingUp className="h-5 w-5" />
                  <span className="font-semibold text-lg">Fee Collection & Financial Analytics Dashboard</span>
                </div>
                <div className="flex items-center gap-2 text-xs text-white/80 mt-2">
                  <CalendarIcon className="h-3.5 w-3.5" />
                  <span>{formattedToday}</span>
                </div>
              </div>
              <Button
                onClick={() => setActiveTab('fee-records')}
                className="bg-white font-medium text-sm text-emerald-700 hover:bg-slate-100 shadow-md transition-all self-start sm:self-auto gap-2 rounded-xl px-5 py-2"
              >
                View Fee Records <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <Card className="border border-slate-200/80 shadow-sm bg-white rounded-2xl">
            <CardContent className="p-4 grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-600 flex items-center gap-1.5">
                  <CalendarIcon className="h-3.5 w-3.5 text-slate-400" /> Reference Date
                </label>
                <Input
                  type="date"
                  value={dashboardDate}
                  onChange={(e) => setDashboardDate(e.target.value)}
                  className="rounded-xl border-slate-200 h-10 text-sm"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-600">Class Filter</label>
                <Select value={dashboardClass} onValueChange={setDashboardClass}>
                  <SelectTrigger className="rounded-xl border-slate-200 h-10 text-sm">
                    <SelectValue placeholder="Select class" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Classes</SelectItem>
                    {academicClasses.map((c) => (
                      <SelectItem key={c.id} value={c.name || c.grade || c.id}>
                        {c.name || c.grade}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-600">Status Filter</label>
                <Select value={dashboardStatus} onValueChange={setDashboardStatus}>
                  <SelectTrigger className="rounded-xl border-slate-200 h-10 text-sm">
                    <SelectValue placeholder="All Fee Statuses" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Statuses</SelectItem>
                    {FEE_STATUSES.map((s) => (
                      <SelectItem key={s} value={s}>{s}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>

          <FeeStats records={dashboardFilteredRecords} />

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <Card className="lg:col-span-2 border border-slate-200/80 shadow-sm rounded-2xl bg-white">
              <CardHeader className="pb-2">
                <CardTitle className="text-center text-lg font-semibold text-slate-800">
                  Fee Settlement & Payment Status Distribution
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col items-center justify-center py-6">
                {pieData.length === 0 ? (
                  <p className="text-xs text-slate-500 py-20">No fee records available yet for distribution chart.</p>
                ) : (
                  <div className="h-64 w-full flex justify-center items-center">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={pieData}
                          cx="50%"
                          cy="50%"
                          innerRadius={60}
                          outerRadius={90}
                          paddingAngle={4}
                          dataKey="value"
                        >
                          {pieData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>

            <div className="grid grid-cols-2 gap-4">
              <Card className="border border-slate-100 shadow-sm rounded-2xl p-4 bg-white flex flex-col justify-between">
                <div className="h-9 w-9 rounded-full bg-emerald-50 flex items-center justify-center">
                  <CheckCircle className="h-5 w-5 text-emerald-600" />
                </div>
                <div className="mt-4">
                  <div className="text-xs text-slate-500">Paid Accounts</div>
                  <div className="text-2xl font-bold text-slate-800">{dashboardStats.paidCount}</div>
                </div>
              </Card>

              <Card className="border border-slate-100 shadow-sm rounded-2xl p-4 bg-white flex flex-col justify-between">
                <div className="h-9 w-9 rounded-full bg-amber-50 flex items-center justify-center">
                  <Clock className="h-5 w-5 text-amber-600" />
                </div>
                <div className="mt-4">
                  <div className="text-xs text-slate-500">Pending Accounts</div>
                  <div className="text-2xl font-bold text-slate-800">{dashboardStats.pendingCount}</div>
                </div>
              </Card>

              <Card className="border border-slate-100 shadow-sm rounded-2xl p-4 bg-white flex flex-col justify-between">
                <div className="h-9 w-9 rounded-full bg-rose-50 flex items-center justify-center">
                  <AlertCircle className="h-5 w-5 text-rose-600" />
                </div>
                <div className="mt-4">
                  <div className="text-xs text-slate-500">Overdue Notices</div>
                  <div className="text-2xl font-bold text-slate-800">{dashboardStats.overdueCount}</div>
                </div>
              </Card>

              <Card className="border border-slate-100 shadow-sm rounded-2xl p-4 bg-white flex flex-col justify-between">
                <div className="h-9 w-9 rounded-full bg-purple-50 flex items-center justify-center">
                  <ShieldCheck className="h-5 w-5 text-purple-600" />
                </div>
                <div className="mt-4">
                  <div className="text-xs text-slate-500">Active Accounts</div>
                  <div className="text-2xl font-bold text-slate-800">{dashboardStats.totalRecords}</div>
                </div>
              </Card>

              <Card className="border border-slate-100 shadow-sm rounded-2xl p-4 bg-white flex flex-col justify-between">
                <div className="h-9 w-9 rounded-full bg-teal-50 flex items-center justify-center">
                  <IndianRupee className="h-5 w-5 text-teal-600" />
                </div>
                <div className="mt-4">
                  <div className="text-xs text-slate-500">Total Billed</div>
                  <div className="text-xl font-bold text-slate-800">₹{dashboardStats.totalBilling.toLocaleString()}</div>
                </div>
              </Card>

              <Card className="border border-emerald-100 shadow-sm rounded-2xl p-4 bg-gradient-to-br from-emerald-500 to-teal-700 text-white flex flex-col justify-between">
                <div className="h-9 w-9 rounded-full bg-white/20 flex items-center justify-center">
                  <Sparkles className="h-5 w-5 text-white" />
                </div>
                <div className="mt-4">
                  <div className="text-xs text-emerald-100">Collection Rate</div>
                  <div className="text-2xl font-bold text-white">{dashboardStats.collectionRate}%</div>
                </div>
              </Card>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: FEE RECORDS */}
      {activeTab === 'fee-records' && (
        <div className="space-y-6">
          <FeeFilters
            searchTerm={searchTerm}
            onSearchChange={setSearchTerm}
            selectedStatus={selectedStatus}
            onStatusChange={setSelectedStatus}
            selectedClass={selectedClass}
            onClassChange={setSelectedClass}
            selectedMonth={selectedMonth}
            onMonthChange={setSelectedMonth}
            classes={academicClasses}
          />

          {isLoading ? (
            <div className="flex justify-center items-center h-64">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-600" />
            </div>
          ) : (
            <FeeTable
              records={filteredRecords}
              onRecordPayment={handleRecordPayment}
              onViewReceipt={handleViewReceipt}
              onSendReminder={handleSendReminder}
              onViewLedger={handleOpenLedger}
              selectedIds={selectedIds}
              onToggleSelect={handleToggleSelect}
              onToggleSelectAll={handleToggleSelectAll}
              onBulkRemind={handleBulkRemind}
            />
          )}
        </div>
      )}

      {/* TAB 3: STRUCTURES & CATEGORIES */}
      {activeTab === 'structures' && (
        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <h3 className="text-sm font-bold text-slate-800">Fee Categories & Class Structures</h3>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => setIsCategoryOpen(true)} className="h-8 text-xs gap-1.5 rounded-xl">
                <Plus className="h-3.5 w-3.5" /> Add Category
              </Button>
              <Button variant="outline" size="sm" onClick={() => setIsAssignFeeOpen(true)} className="h-8 text-xs gap-1.5 rounded-xl">
                <Plus className="h-3.5 w-3.5" /> Assign Custom Fee
              </Button>
              <Button size="sm" onClick={() => setIsStructureOpen(true)} className="h-8 text-xs bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl gap-1.5">
                <Layers className="h-3.5 w-3.5" /> New Class Structure
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <Card className="border border-slate-200/80 shadow-sm bg-white rounded-2xl">
              <CardHeader className="p-4 border-b border-slate-100">
                <CardTitle className="text-sm font-bold text-slate-900">Fee Heads / Categories ({categories.length})</CardTitle>
              </CardHeader>
              <CardContent className="p-4 space-y-2">
                {categories.length === 0 ? (
                  <p className="text-xs text-slate-500">No categories configured.</p>
                ) : (
                  categories.map((cat) => (
                    <div key={cat.id} className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                      <div>
                        <p className="text-xs font-semibold text-slate-900">{cat.name}</p>
                        {cat.description && <p className="text-[11px] text-slate-500">{cat.description}</p>}
                      </div>
                      <Badge variant="outline" className="text-[10px] font-mono">{cat.code}</Badge>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card className="lg:col-span-2 border border-slate-200/80 shadow-sm bg-white rounded-2xl overflow-hidden">
              <CardHeader className="p-4 border-b border-slate-100">
                <CardTitle className="text-sm font-bold text-slate-900">Active Class Fee Structures ({structures.length})</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader className="bg-slate-50">
                    <TableRow>
                      <TableHead className="text-xs">Structure Name</TableHead>
                      <TableHead className="text-xs">Class</TableHead>
                      <TableHead className="text-xs">Frequency</TableHead>
                      <TableHead className="text-xs">Due Schedule</TableHead>
                      <TableHead className="text-xs text-right pr-6">Amount</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {structures.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={5} className="h-32 text-center text-xs text-slate-500">
                          No class fee structures created yet. Create one to auto-bill enrolled students.
                        </TableCell>
                      </TableRow>
                    ) : (
                      structures.map((st) => (
                        <TableRow key={st.id}>
                          <TableCell className="text-xs font-semibold text-slate-900">{st.name}</TableCell>
                          <TableCell><Badge variant="outline" className="text-[11px]">{st.className}</Badge></TableCell>
                          <TableCell className="text-xs text-slate-600">{st.frequency}</TableCell>
                          <TableCell className="text-xs text-slate-500">{st.dueDate || '-'}</TableCell>
                          <TableCell className="text-right pr-6 text-xs font-bold text-emerald-700">₹{Number(st.totalAmount || 0).toLocaleString()}</TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* TAB 4: PAYMENT HISTORY & REFUNDS */}
      {activeTab === 'payment-history' && (
        <div className="space-y-6">
          <Card className="border border-slate-200/80 shadow-sm bg-white rounded-2xl overflow-hidden">
            <CardHeader className="p-5 border-b border-slate-100">
              <CardTitle className="text-base font-bold text-slate-900">Recorded Payment Audit Log</CardTitle>
              <CardDescription className="text-xs text-slate-500">History of all fee collections and processed refunds</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader className="bg-slate-50/80">
                    <TableRow className="border-b border-slate-200/80">
                      <TableHead className="font-semibold text-xs text-slate-700 pl-6">Receipt No</TableHead>
                      <TableHead className="font-semibold text-xs text-slate-700">Date</TableHead>
                      <TableHead className="font-semibold text-xs text-slate-700">Student</TableHead>
                      <TableHead className="font-semibold text-xs text-slate-700">Class</TableHead>
                      <TableHead className="font-semibold text-xs text-slate-700">Method</TableHead>
                      <TableHead className="font-semibold text-xs text-slate-700">Status</TableHead>
                      <TableHead className="font-semibold text-xs text-slate-700 text-right">Amount</TableHead>
                      <TableHead className="font-semibold text-xs text-slate-700 text-right pr-6">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {allTransactions.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={8} className="h-48 text-center text-xs text-slate-500">
                          No payment transactions recorded yet.
                        </TableCell>
                      </TableRow>
                    ) : (
                      allTransactions.map((trx) => (
                        <TableRow key={trx.paymentId || trx.trxId} className="border-b border-slate-100 hover:bg-slate-50/70">
                          <TableCell className="pl-6 text-xs font-mono font-bold text-slate-800">{trx.receiptNo || trx.trxId}</TableCell>
                          <TableCell className="text-xs text-slate-600">{new Date(trx.date).toLocaleString()}</TableCell>
                          <TableCell className="text-xs font-medium text-slate-900">
                            {trx.studentName} <span className="text-[11px] text-slate-400 block">{trx.studentId}</span>
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className="bg-indigo-50 text-indigo-700 border-indigo-200 text-[11px]">
                              {trx.className}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-xs font-medium text-slate-700">{trx.method}</TableCell>
                          <TableCell>
                            <Badge variant="outline" className={trx.status === 'REFUNDED' ? 'bg-rose-50 text-rose-700 border-rose-200 text-[10px]' : 'bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px]'}>
                              {trx.status || 'SUCCESS'}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right text-xs font-bold text-emerald-700">
                            {trx.status === 'REFUNDED' ? '-' : '+'}₹{trx.amount.toLocaleString()}
                          </TableCell>
                          <TableCell className="text-right pr-6">
                            {canManageFees && trx.paymentId && trx.status !== 'REFUNDED' && (
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-7 text-[11px] text-rose-600 hover:bg-rose-50 gap-1"
                                onClick={() => setRefundTarget({ paymentId: trx.paymentId!, receiptNo: trx.receiptNo || trx.trxId, amount: trx.amount })}
                              >
                                <RotateCcw className="h-3 w-3" /> Refund
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* TAB 5: REPORTS & EXPORT */}
      {activeTab === 'reports' && (
        <div className="space-y-6">
          <Card className="border border-slate-200/80 shadow-sm bg-white rounded-2xl p-6 text-center space-y-4">
            <div className="h-12 w-12 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
              <FileText className="h-6 w-6" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Fee Collection & Dues Audit Report</h3>
              <p className="text-xs text-slate-500 mt-1">Export live CSV ledger statements or print official collection reports</p>
            </div>
            <div className="pt-2 flex justify-center gap-3">
              <Button onClick={handleExportCsv} className="gradient-emerald text-white shadow-colored-emerald rounded-xl text-xs font-semibold px-5 h-10 gap-2">
                <Download className="h-4 w-4" /> Export Live CSV Statement
              </Button>
              <Button variant="outline" onClick={() => window.print()} className="rounded-xl text-xs font-semibold px-5 h-10 gap-2">
                <Printer className="h-4 w-4" /> Print Report
              </Button>
            </div>
          </Card>
        </div>
      )}

      {/* Collection & Receipt Modals */}
      <FeePaymentForm
        record={selectedRecord}
        isOpen={isPaymentFormOpen}
        onClose={() => setIsPaymentFormOpen(false)}
        onSave={handleSavePayment}
      />

      <FeeReceiptModal
        record={selectedRecord}
        isOpen={isReceiptModalOpen}
        onClose={() => setIsReceiptModalOpen(false)}
      />

      {/* Student Ledger Modal */}
      <Dialog open={isLedgerOpen} onOpenChange={setIsLedgerOpen}>
        <DialogContent className="sm:max-w-2xl bg-white rounded-2xl p-6 max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">Student Fee Ledger</DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              {ledgerData ? `${ledgerData.student.name} (${ledgerData.student.admissionNo}) • ${ledgerData.student.className}-${ledgerData.student.sectionName}` : 'Loading itemized ledger...'}
            </DialogDescription>
          </DialogHeader>
          {ledgerLoading ? (
            <div className="py-12 flex justify-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-600" />
            </div>
          ) : ledgerData ? (
            <div className="space-y-4">
              <div className="grid grid-cols-4 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-slate-50 border">
                  <span className="text-slate-500 block">Total Billed</span>
                  <span className="font-bold text-slate-900 text-sm">₹{ledgerData.summary.totalBilled.toLocaleString()}</span>
                </div>
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-100">
                  <span className="text-emerald-700 block">Total Paid</span>
                  <span className="font-bold text-emerald-700 text-sm">₹{ledgerData.summary.totalPaid.toLocaleString()}</span>
                </div>
                <div className="p-3 rounded-xl bg-purple-50 border border-purple-100">
                  <span className="text-purple-700 block">Concessions</span>
                  <span className="font-bold text-purple-700 text-sm">₹{ledgerData.summary.totalConcession.toLocaleString()}</span>
                </div>
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-100">
                  <span className="text-rose-700 block">Outstanding</span>
                  <span className="font-bold text-rose-700 text-sm">₹{ledgerData.summary.outstanding.toLocaleString()}</span>
                </div>
              </div>

              <div className="border rounded-xl overflow-hidden">
                <Table>
                  <TableHeader className="bg-slate-50">
                    <TableRow>
                      <TableHead className="text-xs">Fee Head</TableHead>
                      <TableHead className="text-xs">Period</TableHead>
                      <TableHead className="text-xs">Due Date</TableHead>
                      <TableHead className="text-xs text-right">Billed</TableHead>
                      <TableHead className="text-xs text-right">Paid</TableHead>
                      <TableHead className="text-xs text-right">Balance</TableHead>
                      <TableHead className="text-xs">Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {ledgerData.lines.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={7} className="text-center text-xs text-slate-500 py-6">
                          No fee invoice lines assigned to this student yet.
                        </TableCell>
                      </TableRow>
                    ) : (
                      ledgerData.lines.map((line) => (
                        <TableRow key={line.id}>
                          <TableCell className="text-xs font-medium">{line.categoryName}</TableCell>
                          <TableCell className="text-xs text-slate-500">{line.period}</TableCell>
                          <TableCell className="text-xs text-slate-500">{line.dueDate}</TableCell>
                          <TableCell className="text-xs text-right">₹{line.amount.toLocaleString()}</TableCell>
                          <TableCell className="text-xs text-right text-emerald-600">₹{line.paid.toLocaleString()}</TableCell>
                          <TableCell className="text-xs text-right text-rose-600 font-semibold">₹{line.balance.toLocaleString()}</TableCell>
                          <TableCell><Badge variant="outline" className="text-[10px]">{line.status}</Badge></TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
              <div className="flex justify-end gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  className="text-xs"
                  onClick={() => {
                    setAssignStudentId(ledgerData.student.id);
                    setIsAssignFeeOpen(true);
                  }}
                >
                  + Assign Custom Fee Line
                </Button>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* Create Structure Modal */}
      <Dialog open={isStructureOpen} onOpenChange={setIsStructureOpen}>
        <DialogContent className="sm:max-w-md bg-white rounded-2xl p-6">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">Create Class Fee Structure</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateStructure} className="space-y-3 pt-2">
            <div>
              <Label className="text-xs font-semibold">Fee Structure Name *</Label>
              <Input required placeholder="e.g. Monthly Tuition Q3" value={structName} onChange={(e) => setStructName(e.target.value)} className="h-9 text-xs mt-1" />
            </div>
            <div>
              <Label className="text-xs font-semibold">Target Class *</Label>
              <Select value={structClassId} onValueChange={setStructClassId}>
                <SelectTrigger className="h-9 text-xs mt-1"><SelectValue placeholder="Select Class" /></SelectTrigger>
                <SelectContent>
                  {academicClasses.map((c) => <SelectItem key={c.id} value={c.id}>{c.name || c.grade}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs font-semibold">Fee Category</Label>
                <Select value={structCategoryId} onValueChange={setStructCategoryId}>
                  <SelectTrigger className="h-9 text-xs mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {categories.map((cat) => <SelectItem key={cat.id} value={cat.id}>{cat.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs font-semibold">Amount (₹)</Label>
                <Input type="number" required value={structAmount} onChange={(e) => setStructAmount(e.target.value)} className="h-9 text-xs mt-1" />
              </div>
            </div>
            <div>
              <Label className="text-xs font-semibold">Billing Frequency</Label>
              <Select value={structFrequency} onValueChange={(v: any) => setStructFrequency(v)}>
                <SelectTrigger className="h-9 text-xs mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="MONTHLY">Monthly</SelectItem>
                  <SelectItem value="QUARTERLY">Quarterly</SelectItem>
                  <SelectItem value="ANNUALLY">Annually</SelectItem>
                  <SelectItem value="ONE_TIME">One-Time</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setIsStructureOpen(false)} className="h-8 text-xs">Cancel</Button>
              <Button type="submit" className="h-8 text-xs bg-emerald-600 hover:bg-emerald-700 text-white">Save & Generate Invoices</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Create Category Modal */}
      <Dialog open={isCategoryOpen} onOpenChange={setIsCategoryOpen}>
        <DialogContent className="sm:max-w-sm bg-white rounded-2xl p-6">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">Add Fee Category</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateCategory} className="space-y-3 pt-2">
            <div>
              <Label className="text-xs font-semibold">Category Name *</Label>
              <Input required placeholder="e.g. Sports Activity Fee" value={catName} onChange={(e) => setCatName(e.target.value)} className="h-9 text-xs mt-1" />
            </div>
            <div>
              <Label className="text-xs font-semibold">Short Code *</Label>
              <Input required placeholder="e.g. SPT" value={catCode} onChange={(e) => setCatCode(e.target.value)} className="h-9 text-xs mt-1 uppercase" />
            </div>
            <div>
              <Label className="text-xs font-semibold">Description</Label>
              <Input placeholder="Optional note" value={catDesc} onChange={(e) => setCatDesc(e.target.value)} className="h-9 text-xs mt-1" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setIsCategoryOpen(false)} className="h-8 text-xs">Cancel</Button>
              <Button type="submit" className="h-8 text-xs bg-emerald-600 text-white">Create Category</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Assign Custom Student Fee Modal */}
      <Dialog open={isAssignFeeOpen} onOpenChange={setIsAssignFeeOpen}>
        <DialogContent className="sm:max-w-md bg-white rounded-2xl p-6">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">Assign Custom Student Fee</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAssignCustomFee} className="space-y-3 pt-2">
            <div>
              <Label className="text-xs font-semibold">Student *</Label>
              <Select value={assignStudentId} onValueChange={setAssignStudentId}>
                <SelectTrigger className="h-9 text-xs mt-1"><SelectValue placeholder="Select Student" /></SelectTrigger>
                <SelectContent>
                  {records.map((r) => (
                    <SelectItem key={r.studentId} value={r.studentId}>{r.studentName} ({r.className})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs font-semibold">Fee Category *</Label>
                <Select value={assignCategoryId} onValueChange={setAssignCategoryId}>
                  <SelectTrigger className="h-9 text-xs mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {categories.map((cat) => <SelectItem key={cat.id} value={cat.id}>{cat.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs font-semibold">Amount (₹) *</Label>
                <Input type="number" required value={assignAmount} onChange={(e) => setAssignAmount(e.target.value)} className="h-9 text-xs mt-1" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs font-semibold">Period (YYYY-MM)</Label>
                <Input required value={assignPeriod} onChange={(e) => setAssignPeriod(e.target.value)} className="h-9 text-xs mt-1" />
              </div>
              <div>
                <Label className="text-xs font-semibold">Due Date</Label>
                <Input type="date" required value={assignDueDate} onChange={(e) => setAssignDueDate(e.target.value)} className="h-9 text-xs mt-1" />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setIsAssignFeeOpen(false)} className="h-8 text-xs">Cancel</Button>
              <Button type="submit" className="h-8 text-xs bg-emerald-600 text-white">Assign Fee</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Refund Confirmation Modal */}
      <Dialog open={!!refundTarget} onOpenChange={(o) => !o && setRefundTarget(null)}>
        <DialogContent className="sm:max-w-sm bg-white rounded-2xl p-6">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-rose-700">Refund Payment</DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              {refundTarget ? `Refund ₹${refundTarget.amount.toLocaleString()} for receipt ${refundTarget.receiptNo}. This will restore the balance to the student's ledger.` : ''}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleConfirmRefund} className="space-y-3 pt-2">
            <div>
              <Label className="text-xs font-semibold">Refund Reason *</Label>
              <Input required placeholder="e.g. Duplicate payment or fee reversal" value={refundReason} onChange={(e) => setRefundReason(e.target.value)} className="h-9 text-xs mt-1" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setRefundTarget(null)} className="h-8 text-xs">Cancel</Button>
              <Button type="submit" className="h-8 text-xs bg-rose-600 hover:bg-rose-700 text-white">Confirm Refund</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default FeeView;
