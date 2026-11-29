import React, { useState, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FeeRecord, FeeTransaction } from '../Constants';

interface FeePaymentFormProps {
  record?: FeeRecord;
  isOpen: boolean;
  onClose: () => void;
  onSave: (record: FeeRecord & { collectDiscount?: number; discountReason?: string; collectLateFee?: number }) => void;
}

export function FeePaymentForm({ record, isOpen, onClose, onSave }: FeePaymentFormProps) {
  const [paymentAmount, setPaymentAmount] = useState<string>('');
  const [isAmountManuallyEdited, setIsAmountManuallyEdited] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<string>('Cash');
  const [remarks, setRemarks] = useState<string>('');
  const [discountType, setDiscountType] = useState<'FIXED' | 'PERCENT'>('FIXED');
  const [applyDiscount, setApplyDiscount] = useState<string>('0');
  const [discountReason, setDiscountReason] = useState<string>('');
  const [applyLateFee, setApplyLateFee] = useState<string>('0');

  const currentBalance = record ? Number(record.balance || 0) : 0;
  const rawDiscountVal = Math.max(0, Number(applyDiscount) || 0);
  const lateFeeAmount = Math.max(0, Number(applyLateFee) || 0);
  const maxDiscountable = currentBalance + lateFeeAmount;

  const discountRupees =
    discountType === 'PERCENT'
      ? Math.min(maxDiscountable, Math.round((maxDiscountable * Math.min(100, rawDiscountVal)) / 100))
      : Math.min(maxDiscountable, rawDiscountVal);

  const effectiveDues = Math.max(0, maxDiscountable - discountRupees);

  useEffect(() => {
    if (isOpen && record) {
      setDiscountType('FIXED');
      setApplyDiscount('0');
      setDiscountReason('');
      setApplyLateFee('0');
      setPaymentAmount(record.balance > 0 ? String(record.balance) : '0');
      setIsAmountManuallyEdited(false);
      setPaymentMethod('Cash');
      setRemarks('');
    }
  }, [isOpen, record]);

  useEffect(() => {
    if (!isAmountManuallyEdited && isOpen && record) {
      setPaymentAmount(String(effectiveDues));
    }
  }, [effectiveDues, isAmountManuallyEdited, isOpen, record]);

  const enteredPay = Math.max(0, Number(paymentAmount) || 0);
  const canSubmit = Boolean(
    record &&
      (enteredPay > 0 || discountRupees > 0) &&
      enteredPay <= effectiveDues,
  );

  const handleSave = () => {
    if (!record || !canSubmit) return;

    const amount = enteredPay;
    const newTotalAmount = Math.max(0, record.totalAmount - discountRupees + lateFeeAmount);
    const newAmountPaid = record.amountPaid + amount;
    const newBalance = Math.max(0, effectiveDues - amount);

    const newStatus = newBalance === 0 ? 'Paid' : (new Date() > new Date(record.dueDate) ? 'Overdue' : 'Pending');

    const newTransaction: FeeTransaction = {
      id: `TRX-${Date.now()}`,
      date: new Date().toISOString(),
      amount,
      method: paymentMethod,
      remarks: remarks || (discountRupees > 0 ? `Discount applied: ₹${discountRupees}` : 'Payment received'),
    };

    const updatedRecord: FeeRecord & { collectDiscount?: number; discountReason?: string; collectLateFee?: number } = {
      ...record,
      totalAmount: newTotalAmount,
      amountPaid: newAmountPaid,
      balance: newBalance,
      status: newStatus as 'Paid' | 'Pending' | 'Overdue',
      breakdown: {
        ...record.breakdown,
        discount: (record.breakdown?.discount || 0) + discountRupees,
        lateFee: (record.breakdown?.lateFee || 0) + lateFeeAmount,
      },
      transactions: [...(record.transactions || []), newTransaction],
      collectDiscount: discountRupees,
      discountReason: discountReason.trim() || undefined,
      collectLateFee: lateFeeAmount,
    };

    onSave(updatedRecord);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-md bg-white rounded-2xl p-6 border border-slate-200/80 shadow-xl space-y-4">
        <DialogHeader className="pb-2 border-b border-slate-100">
          <DialogTitle className="text-base font-bold text-slate-900">
            Record Fee Payment &amp; Discount
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-500">
            {record ? `${record.studentName} (${record.studentId}) • ${record.className}` : 'Select a student to record payment'}
          </DialogDescription>
        </DialogHeader>
        {record && (
          <div className="space-y-3.5 py-1">
            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200/60 flex flex-col gap-1.5">
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-500">Current Balance:</span>
                <span className="font-semibold text-slate-900">₹{currentBalance.toLocaleString()}</span>
              </div>
              {lateFeeAmount > 0 && (
                <div className="flex justify-between items-center text-xs text-rose-500">
                  <span>Late Fee Added:</span>
                  <span className="font-medium">+₹{lateFeeAmount.toLocaleString()}</span>
                </div>
              )}
              {discountRupees > 0 && (
                <div className="flex justify-between items-center text-xs text-emerald-600">
                  <span>Collection Discount Applied:</span>
                  <span className="font-semibold">-₹{discountRupees.toLocaleString()}</span>
                </div>
              )}
              <div className="flex justify-between items-center pt-2 border-t border-slate-200/80 mt-1">
                <p className="text-xs font-bold text-slate-700">Effective Net Payable</p>
                <p className="text-base font-extrabold text-indigo-700">₹{effectiveDues.toLocaleString()}</p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div className="space-y-1">
                <Label className="text-xs font-semibold text-emerald-700">Discount Mode</Label>
                <Select value={discountType} onValueChange={(v) => setDiscountType(v as 'FIXED' | 'PERCENT')}>
                  <SelectTrigger className="h-9 text-xs rounded-xl border-slate-200">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="FIXED">Flat (₹)</SelectItem>
                    <SelectItem value="PERCENT">Percent (%)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="discount" className="text-xs font-semibold text-emerald-700">
                  Discount ({discountType === 'PERCENT' ? '%' : '₹'})
                </Label>
                <Input
                  id="discount"
                  type="number"
                  min="0"
                  placeholder="0"
                  className="h-9 text-xs rounded-xl border-slate-200 focus:border-emerald-500"
                  value={applyDiscount}
                  onChange={(e) => setApplyDiscount(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="lateFee" className="text-xs font-semibold text-rose-500">Late Fee (₹)</Label>
                <Input
                  id="lateFee"
                  type="number"
                  min="0"
                  placeholder="0"
                  className="h-9 text-xs rounded-xl border-slate-200 focus:border-rose-500"
                  value={applyLateFee}
                  onChange={(e) => setApplyLateFee(e.target.value)}
                />
              </div>
            </div>

            {discountRupees > 0 && (
              <div className="space-y-1">
                <Label htmlFor="discountReason" className="text-xs font-semibold text-slate-700">Discount / Concession Reason</Label>
                <Input
                  id="discountReason"
                  placeholder="e.g. Sibling concession, Merit waiver, Staff ward"
                  className="h-9 text-xs rounded-xl border-slate-200"
                  value={discountReason}
                  onChange={(e) => setDiscountReason(e.target.value)}
                />
              </div>
            )}

            <div className="space-y-3">
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <Label htmlFor="amount" className="text-xs font-semibold text-slate-700">
                    Amount Collected Now (₹)
                  </Label>
                  <button
                    type="button"
                    onClick={() => {
                      setIsAmountManuallyEdited(false);
                      setPaymentAmount(String(effectiveDues));
                    }}
                    className="text-[11px] font-semibold text-indigo-600 hover:text-indigo-700"
                  >
                    Fill Net Dues (₹{effectiveDues.toLocaleString()})
                  </button>
                </div>
                <Input
                  id="amount"
                  type="number"
                  min="0"
                  placeholder={`Max: ₹${effectiveDues}`}
                  className="h-9 text-xs rounded-xl border-slate-200 focus:border-indigo-500"
                  value={paymentAmount}
                  onChange={(e) => {
                    setIsAmountManuallyEdited(true);
                    setPaymentAmount(e.target.value);
                  }}
                  max={effectiveDues}
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="method" className="text-xs font-semibold text-slate-700">Payment Method *</Label>
                <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                  <SelectTrigger className="h-9 text-xs rounded-xl border-slate-200 focus:border-indigo-500">
                    <SelectValue placeholder="Select method" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Cash">Cash</SelectItem>
                    <SelectItem value="UPI">UPI</SelectItem>
                    <SelectItem value="Card">Credit/Debit Card</SelectItem>
                    <SelectItem value="Net Banking">Net Banking</SelectItem>
                    <SelectItem value="Cheque">Cheque</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label htmlFor="remarks" className="text-xs font-semibold text-slate-700">Reference / Remarks</Label>
                <Textarea
                  id="remarks"
                  placeholder="Enter transaction reference or notes..."
                  rows={2}
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  className="text-xs rounded-xl border-slate-200 focus:border-indigo-500"
                />
              </div>
            </div>
          </div>
        )}
        <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
          <Button variant="outline" onClick={onClose} className="rounded-xl h-9 text-xs">
            Cancel
          </Button>
          <Button
            onClick={handleSave}
            className="gradient-emerald text-white shadow-colored-emerald rounded-xl h-9 text-xs font-semibold px-4"
            disabled={!canSubmit}
          >
            {enteredPay === 0 && discountRupees > 0 ? 'Apply 100% Discount Waiver' : 'Record Payment'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
