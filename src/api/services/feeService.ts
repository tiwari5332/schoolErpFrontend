import httpClient from '../httpClient';
import studentService from './studentService';

export interface FeeRecordDTO {
  id: string;
  studentId: string;
  studentName: string;
  className: string;
  classId?: string;
  totalAmount: number;
  amountPaid: number;
  balance: number;
  status: 'Paid' | 'Partial' | 'Pending' | 'Overdue';
  dueDate: string;
  lastPaymentDate?: string;
  avatar?: string;
  breakdown: {
    tuition: number;
    transport: number;
    library: number;
    exam: number;
    lateFee: number;
    discount: number;
  };
  transactions?: Array<{
    id: string;
    paymentId?: string;
    receiptNo?: string;
    date: string;
    amount: number;
    method: string;
    remarks: string;
    status?: 'SUCCESS' | 'REFUNDED';
    refundReason?: string | null;
  }>;
  [key: string]: any;
}

export interface StudentLedgerDTO {
  student: {
    id: string;
    name: string;
    admissionNo: string;
    className: string;
    sectionName: string;
  };
  summary: {
    totalBilled: number;
    totalPaid: number;
    totalConcession: number;
    outstanding: number;
  };
  lines: Array<{
    id: string;
    period: string;
    categoryName: string;
    dueDate: string;
    amount: number;
    concession: number;
    lateFee: number;
    paid: number;
    balance: number;
    status: string;
  }>;
  payments: Array<{
    id: string;
    receiptNo: string;
    amount: number;
    mode: string;
    paidAt: string;
    collectedBy: string;
  }>;
}

function mapModeToApi(mode: string): 'CASH' | 'UPI' | 'CARD' | 'NET_BANKING' | 'CHEQUE' {
  const m = String(mode || '').toUpperCase();
  if (m.includes('UPI')) return 'UPI';
  if (m.includes('CARD')) return 'CARD';
  if (m.includes('NET') || m.includes('BANK')) return 'NET_BANKING';
  if (m.includes('CHEQUE')) return 'CHEQUE';
  return 'CASH';
}

export const feeService = {
  async getFees(params: Record<string, any> = {}): Promise<FeeRecordDTO[]> {
    const [students, paymentsRes, duesRes] = await Promise.all([
      studentService.getStudents({ pageSize: 250 }),
      httpClient.get<any>('/api/fees/payments', { params: { pageSize: 250 } }).catch(() => null),
      httpClient.get<any>('/api/fees/dues', { params: { pageSize: 250 } }).catch(() => null),
    ]);

    const payments = paymentsRes?.data?.data?.items || paymentsRes?.data?.items || [];
    const duesItems = duesRes?.data?.data?.items || duesRes?.data?.items || [];
    const oldestDueByStudent = new Map<string, string>();
    for (const d of duesItems) {
      if (d.studentId && d.oldestDueDate) {
        oldestDueByStudent.set(d.studentId, d.oldestDueDate);
      }
    }

    const paymentsByStudent: Record<string, any[]> = {};
    for (const p of payments) {
      if (!paymentsByStudent[p.studentId]) paymentsByStudent[p.studentId] = [];
      paymentsByStudent[p.studentId].push({
        id: p.receiptNo || p.id,
        paymentId: p.id,
        receiptNo: p.receiptNo,
        date: p.paidAt,
        amount: Number(p.amount || 0),
        method: p.mode || 'CASH',
        remarks: p.reference ? `Ref: ${p.reference}` : `Receipt ${p.receiptNo}`,
        status: p.status || 'SUCCESS',
        refundReason: p.refundReason || null,
      });
    }

    const today = new Date().toISOString().split('T')[0];

    return students.map((s) => {
      const trxs = paymentsByStudent[s.id] || [];
      const paid = trxs
        .filter((t) => t.status !== 'REFUNDED')
        .reduce((sum, t) => sum + Number(t.amount || 0), 0);
      const balance = Number(s.feeDue || 0);
      const total = paid + balance;
      const dueDate = oldestDueByStudent.get(s.id) || today;
      const isOverdue = balance > 0 && oldestDueByStudent.has(s.id) && dueDate < today;
      const status: FeeRecordDTO['status'] =
        balance <= 0 ? 'Paid' : isOverdue ? 'Overdue' : paid > 0 ? 'Partial' : 'Pending';

      return {
        id: s.id,
        studentId: s.id,
        studentName: s.name,
        className: s.grade && s.class ? `${s.grade} - ${s.class}` : (s.grade || 'Class'),
        classId: s.classId,
        totalAmount: total,
        amountPaid: paid,
        balance,
        status,
        dueDate,
        lastPaymentDate: trxs[0]?.date,
        avatar: s.avatar || '',
        breakdown: {
          tuition: total,
          transport: 0,
          library: 0,
          exam: 0,
          lateFee: 0,
          discount: 0,
        },
        transactions: trxs,
      };
    });
  },

  async createFeeRecord(record: any): Promise<any> {
    return this.assignStudentFee(record.studentId, record);
  },

  async getCategories(): Promise<Array<{ id: string; name: string; code: string; description?: string | null }>> {
    const res = await httpClient.get<any>('/api/fees/categories');
    return res.data?.data?.items || res.data?.items || [];
  },

  async createCategory(payload: { name: string; code: string; description?: string }): Promise<any> {
    const res = await httpClient.post<any>('/api/fees/categories', payload);
    return res.data?.data || res.data;
  },

  async getStructures(classId?: string): Promise<any[]> {
    const res = await httpClient.get<any>('/api/fees/structures', {
      params: classId ? { classId } : undefined,
    });
    return res.data?.data?.items || res.data?.items || [];
  },

  async createStructure(payload: {
    name: string;
    classId: string;
    frequency?: 'MONTHLY' | 'QUARTERLY' | 'ANNUALLY' | 'ONE_TIME';
    heads: Array<{ categoryId: string; amount: number }>;
    dueDate?: string;
  }): Promise<any> {
    const res = await httpClient.post<any>('/api/fees/structures', payload);
    return res.data?.data || res.data;
  },

  async updateStructure(structureId: string, payload: Partial<{
    name: string;
    frequency: 'MONTHLY' | 'QUARTERLY' | 'ANNUALLY' | 'ONE_TIME';
    dueDate: string;
  }>): Promise<any> {
    const res = await httpClient.put<any>(`/api/fees/structures/${structureId}`, payload);
    return res.data?.data || res.data;
  },

  async assignStudentFee(studentId: string, payload: { categoryId: string; amount: number; period: string; dueDate: string }): Promise<any> {
    const res = await httpClient.post<any>(`/api/fees/students/${studentId}/assign`, payload);
    return res.data?.data || res.data;
  },

  async getStudentLedger(studentId: string): Promise<StudentLedgerDTO> {
    const res = await httpClient.get<any>(`/api/fees/students/${studentId}/ledger`);
    return res.data?.data || res.data;
  },

  async collectFee(payload: {
    studentId: string;
    amount: number;
    mode: string;
    reference?: string;
    lineAllocations?: Array<{ lineId: string; amount: number }>;
  }): Promise<any> {
    const res = await httpClient.post<any>('/api/fees/payments', {
      studentId: payload.studentId,
      amount: Number(payload.amount),
      mode: mapModeToApi(payload.mode),
      reference: payload.reference || undefined,
      lineAllocations: payload.lineAllocations,
    });
    return res.data?.data || res.data;
  },

  async refundPayment(paymentId: string, reason: string): Promise<any> {
    const res = await httpClient.post<any>(`/api/fees/payments/${paymentId}/refund`, { reason });
    return res.data?.data || res.data;
  },

  async applyConcession(payload: { studentId: string; lineId?: string; amount: number; reason: string }): Promise<any> {
    const res = await httpClient.post<any>('/api/fees/concessions', payload);
    return res.data?.data || res.data;
  },

  async sendReminders(studentIds: string[], channel: 'EMAIL' | 'SMS' | 'WHATSAPP' = 'EMAIL'): Promise<any> {
    const res = await httpClient.post<any>('/api/fees/reminders', {
      studentIds,
      channel,
    });
    return res.data?.data || res.data;
  },

  async getSummary(): Promise<any> {
    const res = await httpClient.get<any>('/api/fees/summary');
    return res.data?.data || res.data;
  },
};

export default feeService;
