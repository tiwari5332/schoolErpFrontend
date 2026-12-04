import React from 'react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Trash2 } from "lucide-react";
import { computeCompensationTotals, SalaryComponentItem } from '@/api/services/teacherService';

interface SalaryComponentsEditorProps {
  baseAmount: number;
  components: SalaryComponentItem[];
  onChange: (next: SalaryComponentItem[]) => void;
}

const formatINR = (amount: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount);

let nextSalaryComponentSeq = 1;
function createSalaryComponentId(): string {
  return `cmp_${Date.now()}_${nextSalaryComponentSeq++}`;
}

export function SalaryComponentsEditor({ baseAmount, components, onChange }: SalaryComponentsEditorProps) {
  const totals = computeCompensationTotals(baseAmount, components);
  const earnings = totals.components.filter((c) => c.type === 'EARNING');
  const deductions = totals.components.filter((c) => c.type === 'DEDUCTION');

  const updateComponent = (id: string, patch: Partial<SalaryComponentItem>) => {
    onChange(components.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  };

  const addComponent = (type: 'EARNING' | 'DEDUCTION') => {
    const id = createSalaryComponentId();
    onChange([
      ...components,
      {
        id,
        name: type === 'EARNING' ? 'Special Allowance' : 'TDS / Recovery',
        type,
        calcType: 'FIXED',
        value: 0,
      },
    ]);
  };

  const removeComponent = (id: string) => {
    onChange(components.filter((c) => c.id !== id));
  };

  const renderSection = (title: string, list: SalaryComponentItem[], type: 'EARNING' | 'DEDUCTION', accent: string) => (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between">
        <Label className={`text-xs font-bold uppercase tracking-wider ${accent}`}>{title}</Label>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => addComponent(type)}
          className="h-7 px-2.5 text-[11px] gap-1"
        >
          <Plus className="h-3 w-3" />
          Add {type === 'EARNING' ? 'Allowance' : 'Deduction'}
        </Button>
      </div>

      {list.length === 0 ? (
        <p className="text-xs text-slate-400 italic py-2 px-3 rounded-lg bg-slate-50 border border-dashed border-slate-200">
          No {type === 'EARNING' ? 'allowances' : 'deductions'} configured. Click Add above if needed.
        </p>
      ) : (
        <div className="space-y-2">
          {list.map((item) => (
            <div
              key={item.id}
              className="grid grid-cols-12 gap-2 items-center p-2 rounded-xl bg-slate-50/80 border border-slate-200/80"
            >
              <div className="col-span-5">
                <Input
                  value={item.name}
                  placeholder="Component name"
                  onChange={(e) => updateComponent(item.id, { name: e.target.value })}
                  className="h-8 text-xs bg-white"
                />
              </div>
              <div className="col-span-3">
                <Select
                  value={item.calcType}
                  onValueChange={(v) => updateComponent(item.id, { calcType: v as 'FIXED' | 'PERCENT_OF_BASIC' })}
                >
                  <SelectTrigger className="h-8 text-[11px] bg-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="FIXED">Fixed ₹</SelectItem>
                    <SelectItem value="PERCENT_OF_BASIC">% Basic</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="col-span-2">
                <Input
                  type="number"
                  min={0}
                  step="0.5"
                  value={item.value}
                  onChange={(e) => updateComponent(item.id, { value: e.target.value === '' ? 0 : Number(e.target.value) })}
                  className="h-8 text-xs bg-white text-right"
                />
              </div>
              <div className="col-span-2 flex items-center justify-end gap-1">
                <span className="text-[11px] font-semibold text-slate-600 truncate">
                  {formatINR(item.computedAmount || 0)}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => removeComponent(item.id)}
                  className="h-7 w-7 text-slate-400 hover:text-rose-600 shrink-0"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-4">
      {renderSection('Earnings & Allowances', earnings, 'EARNING', 'text-emerald-700')}
      {renderSection('Statutory & Other Deductions', deductions, 'DEDUCTION', 'text-rose-700')}

      <div className="grid grid-cols-3 gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
        <div>
          <span className="text-slate-500 block">Gross Salary</span>
          <span className="text-sm font-bold text-slate-900">{formatINR(totals.grossSalary)}</span>
        </div>
        <div>
          <span className="text-slate-500 block">Total Deductions</span>
          <span className="text-sm font-bold text-rose-600">- {formatINR(totals.totalDeductions)}</span>
        </div>
        <div className="text-right">
          <span className="text-slate-500 block">Net Take-Home</span>
          <span className="text-base font-extrabold text-emerald-700">{formatINR(totals.netSalary)}</span>
        </div>
      </div>
    </div>
  );
}
export default SalaryComponentsEditor;
