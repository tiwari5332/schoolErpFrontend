import { useState, useMemo } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '../../../api/queryKeys';
import { FeeRecord } from '../Constants';
import { useFeesList } from '../../../api/queries/useFeesQuery';
import { useUIFilters } from '../../../store';
import feeService from '../../../api/services/feeService';
import { toast } from '@/components/ui/Toast';

export function useFeeManagement() {
  const queryClient = useQueryClient();
  const { searchQuery, setSearchQuery } = useUIFilters();
  const [selectedStatus, setSelectedStatus] = useState('all');
  const [selectedClass, setSelectedClass] = useState('all');
  const [selectedMonth, setSelectedMonth] = useState('all');

  const { fees, isLoading, refetch } = useFeesList();

  const [isPaymentFormOpen, setIsPaymentFormOpen] = useState(false);
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState<FeeRecord | undefined>(undefined);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const safeFees = useMemo(() => (Array.isArray(fees) ? (fees as unknown as FeeRecord[]) : []), [fees]);

  const filteredRecords = useMemo(() => {
    return safeFees.filter((record) => {
      if (!record) return false;
      const studentName = record.studentName || '';
      const studentId = record.studentId || '';
      const query = (searchQuery || '').toLowerCase();

      const matchesSearch =
        studentName.toLowerCase().includes(query) ||
        studentId.toLowerCase().includes(query);
      const matchesStatus = selectedStatus === 'all' || record.status === selectedStatus;
      const matchesClass =
        selectedClass === 'all' ||
        record.classId === selectedClass ||
        record.className.toLowerCase().includes(selectedClass.toLowerCase());
      const matchesMonth =
        selectedMonth === 'all' ||
        (record.dueDate ? new Date(record.dueDate).getMonth() + 1 === parseInt(selectedMonth, 10) : false);

      return matchesSearch && matchesStatus && matchesClass && matchesMonth;
    });
  }, [safeFees, searchQuery, selectedStatus, selectedClass, selectedMonth]);

  const handleToggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((selectedId) => selectedId !== id) : [...prev, id],
    );
  };

  const handleToggleSelectAll = () => {
    if (selectedIds.length === filteredRecords.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredRecords.map((r) => r.id));
    }
  };

  const handleBulkRemind = async () => {
    if (selectedIds.length === 0) return;
    try {
      const res = await feeService.sendReminders(selectedIds);
      toast.success(
        `Email reminders processed for ${res?.sent ?? selectedIds.length} student(s) (${res?.delivered ?? 0} delivered).`,
      );
      setSelectedIds([]);
    } catch (e: any) {
      toast.error(e?.message || 'Failed to send fee email reminders.');
    }
  };

  const handleRecordPayment = (record: FeeRecord) => {
    setSelectedRecord(record);
    setIsPaymentFormOpen(true);
  };

  const handleViewReceipt = (record: FeeRecord) => {
    setSelectedRecord(record);
    setIsReceiptModalOpen(true);
  };

  const handleSendReminder = async (record: FeeRecord) => {
    try {
      const res = await feeService.sendReminders([record.studentId]);
      toast.success(
        `Fee reminder email processed for ${record.studentName}'s guardian (${res?.delivered ?? 0} delivered).`,
      );
    } catch (e: any) {
      toast.error(e?.message || 'Failed to send email reminder.');
    }
  };

  const refreshFeeQueries = async () => {
    await queryClient.invalidateQueries({ queryKey: queryKeys.fees.lists() });
    await queryClient.invalidateQueries({ queryKey: queryKeys.students.lists() });
    await refetch();
  };

  const handleSavePayment = async (updatedRecord: FeeRecord) => {
    try {
      const latestTrx = updatedRecord.transactions?.[updatedRecord.transactions.length - 1];
      const prevPaid = selectedRecord?.amountPaid || 0;
      const deltaPaid = Math.max(0, updatedRecord.amountPaid - prevPaid);
      const discountDelta = Math.max(
        0,
        (updatedRecord.breakdown?.discount || 0) - (selectedRecord?.breakdown?.discount || 0),
      );

      if (discountDelta > 0) {
        await feeService.applyConcession({
          studentId: updatedRecord.studentId,
          amount: discountDelta,
          reason: latestTrx?.remarks || 'Fee concession applied during collection',
        });
      }

      if (deltaPaid > 0) {
        const res = await feeService.collectFee({
          studentId: updatedRecord.studentId,
          amount: deltaPaid,
          mode: latestTrx?.method || 'CASH',
          reference: latestTrx?.remarks,
        });
        const receiptNo = res?.receipt?.receiptNo || res?.payment?.receiptNo || '';
        const emailNote = res?.receipt?.emailSent ? ' (receipt emailed to guardian)' : '';
        toast.success(`Payment collected${receiptNo ? ` • Receipt ${receiptNo}` : ''}${emailNote}`);
      } else if (discountDelta > 0) {
        toast.success('Fee concession applied.');
      }

      await refreshFeeQueries();
      setIsPaymentFormOpen(false);
      setSelectedRecord(undefined);
    } catch (e: any) {
      toast.error(e?.message || 'Failed to record payment.');
    }
  };

  const handleRefundPayment = async (paymentId: string, reason: string) => {
    try {
      await feeService.refundPayment(paymentId, reason);
      toast.success('Payment refunded and student fee balance restored.');
      await refreshFeeQueries();
    } catch (e: any) {
      toast.error(e?.message || 'Failed to refund payment.');
    }
  };

  return {
    records: safeFees,
    filteredRecords,
    isLoading,
    searchTerm: searchQuery,
    setSearchTerm: setSearchQuery,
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
    refetchFees: refetch,
  };
}
