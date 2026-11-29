import httpClient from '../httpClient';
import { useSchoolStore } from '@/store';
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

export interface FeeCategoryDTO {
  id: string;
  name: string;
  code: string;
  description?: string | null;
  categoryType?: 'FIXED' | 'PERCENTAGE' | 'OPTIONAL';
  defaultAmount?: number;
  isOptional?: boolean;
  isRefundable?: boolean;
}

export interface FeeTemplateHeadDTO {
  categoryId: string;
  categoryName?: string;
  calculationType?: 'FIXED' | 'PERCENT_OF_BASE' | 'OPTIONAL';
  amount: number;
  percentage?: number;
  isOptional?: boolean;
  isDiscountable?: boolean;
}

export interface StudentFeePlanDTO {
  templateId?: string | null;
  templateName: string;
  frequency: 'MONTHLY' | 'QUARTERLY' | 'ANNUALLY' | 'ONE_TIME';
  dueDate?: string;
  heads: FeeTemplateHeadDTO[];
  discountType: 'NONE' | 'PERCENT' | 'FIXED';
  discountValue: number;
  discountReason?: string;
  grossAmount: number;
  discountAmount: number;
  netAmount: number;
  isInheritedFromClass?: boolean;
  updatedBy?: string;
  updatedAt?: string;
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

  async getCategories(): Promise<FeeCategoryDTO[]> {
    const res = await httpClient.get<any>('/api/fees/categories');
    return res.data?.data?.items || res.data?.items || [];
  },

  async createCategory(payload: {
    name: string;
    code: string;
    description?: string;
    categoryType?: 'FIXED' | 'PERCENTAGE' | 'OPTIONAL';
    defaultAmount?: number;
    isOptional?: boolean;
    isRefundable?: boolean;
  }): Promise<any> {
    const res = await httpClient.post<any>('/api/fees/categories', payload);
    return res.data?.data || res.data;
  },

  async updateCategory(categoryId: string, payload: Partial<FeeCategoryDTO>): Promise<any> {
    const res = await httpClient.put<any>(`/api/fees/categories/${categoryId}`, payload);
    return res.data?.data || res.data;
  },

  async deleteCategory(categoryId: string): Promise<any> {
    const res = await httpClient.delete<any>(`/api/fees/categories/${categoryId}`);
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
    classId?: string;
    applicableClassIds?: string[];
    frequency?: 'MONTHLY' | 'QUARTERLY' | 'ANNUALLY' | 'ONE_TIME';
    description?: string;
    heads: FeeTemplateHeadDTO[];
    dueDate?: string;
    lateFeePerDay?: number;
    autoGenerateOnAdmission?: boolean;
    isDefault?: boolean;
    generateInvoicesNow?: boolean;
  }): Promise<any> {
    const res = await httpClient.post<any>('/api/fees/structures', payload);
    return res.data?.data || res.data;
  },

  async updateStructure(structureId: string, payload: Partial<{
    name: string;
    classId: string;
    applicableClassIds: string[];
    frequency: 'MONTHLY' | 'QUARTERLY' | 'ANNUALLY' | 'ONE_TIME';
    description: string;
    heads: FeeTemplateHeadDTO[];
    dueDate: string;
    lateFeePerDay: number;
    autoGenerateOnAdmission: boolean;
    isDefault: boolean;
  }>): Promise<any> {
    const res = await httpClient.put<any>(`/api/fees/structures/${structureId}`, payload);
    return res.data?.data || res.data;
  },

  async deleteStructure(structureId: string): Promise<any> {
    const res = await httpClient.delete<any>(`/api/fees/structures/${structureId}`);
    return res.data?.data || res.data;
  },

  async getStudentFeeTemplate(studentId: string): Promise<{
    studentId: string;
    studentName: string;
    classId: string;
    className: string;
    plan: StudentFeePlanDTO;
    availableTemplates: any[];
  }> {
    const res = await httpClient.get<any>(`/api/fees/students/${encodeURIComponent(studentId)}/template`);
    return res.data?.data || res.data;
  },

  async assignStudentFeeTemplate(studentId: string, payload: {
    templateId?: string | null;
    templateName?: string;
    frequency?: 'MONTHLY' | 'QUARTERLY' | 'ANNUALLY' | 'ONE_TIME';
    dueDate?: string;
    heads: FeeTemplateHeadDTO[];
    discountType?: 'NONE' | 'PERCENT' | 'FIXED';
    discountValue?: number;
    discountReason?: string;
  }): Promise<{ studentId: string; plan: StudentFeePlanDTO }> {
    const res = await httpClient.put<any>(`/api/fees/students/${encodeURIComponent(studentId)}/template`, payload);
    return res.data?.data || res.data;
  },

  async generateStudentFeesFromTemplate(studentId: string, payload: {
    period: string;
    dueDate?: string;
    templateId?: string;
  }): Promise<any> {
    const res = await httpClient.post<any>(`/api/fees/students/${encodeURIComponent(studentId)}/generate-from-template`, payload);
    return res.data?.data || res.data;
  },

  async assignStudentFee(studentId: string, payload: { categoryId: string; amount: number; period: string; dueDate?: string }): Promise<any> {
    const res = await httpClient.post<any>(`/api/fees/students/${studentId}/assign`, payload);
    return res.data?.data || res.data;
  },

  async getSchoolFeeSchedule(): Promise<{ feeDueDay: number; scheduleLabel: string }> {
    let feeDueDay = 10;
    try {
      const pref = await useSchoolStore.getState().fetchSchoolPreferencesOnce();
      const parsed = Number(pref?.feeDueDay);
      if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 28) {
        feeDueDay = Math.trunc(parsed);
      }
    } catch {
      // default 10th of every month
    }
    const mod100 = feeDueDay % 100;
    const suffix = mod100 >= 11 && mod100 <= 13 ? 'th' : feeDueDay % 10 === 1 ? 'st' : feeDueDay % 10 === 2 ? 'nd' : feeDueDay % 10 === 3 ? 'rd' : 'th';
    return {
      feeDueDay,
      scheduleLabel: `${feeDueDay}${suffix} of every month`,
    };
  },

  async getStudentLedger(studentId: string): Promise<StudentLedgerDTO> {
    const res = await httpClient.get<any>(`/api/fees/students/${studentId}/ledger`);
    return res.data?.data || res.data;
  },

  async collectFee(payload: {
    studentId: string;
    amount: number;
    discountAmount?: number;
    discountReason?: string;
    lateFee?: number;
    mode: string;
    reference?: string;
    lineAllocations?: Array<{ lineId: string; amount: number }>;
  }): Promise<any> {
    const res = await httpClient.post<any>('/api/fees/payments', {
      studentId: payload.studentId,
      amount: Number(payload.amount || 0),
      discountAmount: Number(payload.discountAmount || 0),
      discountReason: payload.discountReason || undefined,
      lateFee: Number(payload.lateFee || 0),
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
