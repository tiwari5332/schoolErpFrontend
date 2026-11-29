import React, { useState } from 'react';
import { Copy, Download, CheckCircle2, ShieldAlert, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { toast } from '@/components/ui/Toast';

interface RecoveryCodesDisplayProps {
  codes: string[];
  onConfirmSaved: () => void;
  confirmLabel?: string;
}

export function RecoveryCodesDisplay({
  codes,
  onConfirmSaved,
  confirmLabel = 'Continue',
}: RecoveryCodesDisplayProps) {
  const [savedChecked, setSavedChecked] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(codes.join('\n'));
      toast.success('Recovery codes copied to clipboard.');
    } catch {
      toast.error('Unable to copy automatically. Please copy manually or download.');
    }
  };

  const handleDownload = () => {
    const content = [
      'EduTrio School ERP — Two-Factor Authentication Recovery Codes',
      'Store these codes in a safe, offline place. Each code can only be used once.',
      '',
      ...codes.map((c, idx) => `${idx + 1}. ${c}`),
    ].join('\n');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'edutrio-2fa-recovery-codes.txt';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-2.5 text-xs text-amber-900">
        <ShieldAlert className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
        <div>
          <p className="font-bold">Save your recovery codes now</p>
          <p className="text-amber-800 mt-0.5">
            These 8 single-use codes are shown only once. If you lose access to Google Authenticator, you can use a code to sign in.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200 font-mono text-xs">
        {codes.map((code) => (
          <div
            key={code}
            className="bg-white px-3 py-2 rounded-lg border border-slate-200 text-center font-bold tracking-wider text-slate-800"
          >
            {code}
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" onClick={handleCopy} className="gap-1.5 text-xs flex-1">
          <Copy className="h-3.5 w-3.5" /> Copy All
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={handleDownload} className="gap-1.5 text-xs flex-1">
          <Download className="h-3.5 w-3.5" /> Download .txt
        </Button>
      </div>

      <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer pt-1">
        <Checkbox
          checked={savedChecked}
          onCheckedChange={(v) => setSavedChecked(Boolean(v))}
        />
        <span>I have saved these recovery codes in a secure location.</span>
      </label>

      <Button
        type="button"
        disabled={!savedChecked}
        onClick={onConfirmSaved}
        className="w-full h-10 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold gap-1.5"
      >
        <CheckCircle2 className="h-4 w-4" />
        {confirmLabel}
        <ArrowRight className="h-3.5 w-3.5" />
      </Button>
    </div>
  );
}
