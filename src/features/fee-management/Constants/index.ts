export interface FeeTransaction {
  id: string;
  paymentId?: string;
  receiptNo?: string;
  date: string;
  amount: number;
  method: string;
  remarks: string;
  status?: 'SUCCESS' | 'REFUNDED';
  refundReason?: string | null;
}

export interface FeeBreakdown {
  tuition: number;
  transport: number;
  library: number;
  exam: number;
  discount: number;
  lateFee: number;
}

export interface FeeRecord {
  id: string;
  studentId: string;
  studentName: string;
  className: string;
  classId?: string;
  totalAmount: number;
  amountPaid: number;
  balance: number;
  dueDate: string;
  lastPaymentDate?: string;
  status: 'Paid' | 'Partial' | 'Pending' | 'Overdue';
  avatar: string;
  breakdown: FeeBreakdown;
  transactions: FeeTransaction[];
}

export const FEE_STATUSES = ['Paid', 'Partial', 'Pending', 'Overdue'];
export const MONTHS = [
  { value: '1', label: 'January' },
  { value: '2', label: 'February' },
  { value: '3', label: 'March' },
  { value: '4', label: 'April' },
  { value: '5', label: 'May' },
  { value: '6', label: 'June' },
  { value: '7', label: 'July' },
  { value: '8', label: 'August' },
  { value: '9', label: 'September' },
  { value: '10', label: 'October' },
  { value: '11', label: 'November' },
  { value: '12', label: 'December' },
];
