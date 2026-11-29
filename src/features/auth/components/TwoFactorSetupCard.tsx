import React, { useState } from 'react';
import { Copy, KeyRound, ShieldCheck, AlertCircle, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from '@/components/ui/Toast';

interface TwoFactorSetupCardProps {
  qrCodeDataUrl: string;
  manualEntryKey: string;
  onVerifyOtp: (otp: string) => Promise<void>;
  onCancel?: () => void;
  canCancel?: boolean;
  isSubmitting?: boolean;
  errorMsg?: string | null;
}

export function TwoFactorSetupCard({
  qrCodeDataUrl,
  manualEntryKey,
  onVerifyOtp,
  onCancel,
  canCancel = false,
  isSubmitting = false,
  errorMsg = null,
}: TwoFactorSetupCardProps) {
  const [otp, setOtp] = useState('');

  const handleCopyKey = async () => {
    try {
      await navigator.clipboard.writeText(manualEntryKey);
      toast.success('Manual setup key copied.');
    } catch {
      toast.error('Copy failed. Please enter the key manually.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = otp.replace(/\s+/g, '');
    if (!/^\d{6}$/.test(cleaned)) {
      toast.error('Please enter a valid 6-digit code from Google Authenticator.');
      return;
    }
    await onVerifyOtp(cleaned);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="p-3.5 rounded-xl bg-indigo-50/70 border border-indigo-200 text-xs text-indigo-950 space-y-1">
        <p className="font-bold flex items-center gap-1.5">
          <ShieldCheck className="h-4 w-4 text-indigo-600" />
          Set up Google Authenticator
        </p>
        <ol className="list-decimal list-inside space-y-0.5 text-indigo-900">
          <li>Install or open <strong>Google Authenticator</strong> on your phone.</li>
          <li>Tap <strong>+</strong> &rarr; <strong>Scan a QR code</strong> (or enter the setup key below).</li>
          <li>Enter the 6-digit code displayed in the app to verify and activate 2FA.</li>
        </ol>
      </div>

      <div className="flex flex-col items-center justify-center p-4 bg-white rounded-xl border border-slate-200 shadow-xs">
        {qrCodeDataUrl ? (
          <img
            src={qrCodeDataUrl}
            alt="Google Authenticator QR Code"
            className="w-44 h-44 rounded-lg border border-slate-100"
          />
        ) : (
          <div className="w-44 h-44 flex items-center justify-center text-xs text-slate-400">
            Loading QR Code...
          </div>
        )}
      </div>

      <div className="space-y-1.5">
        <Label className="text-xs font-semibold text-slate-600 flex items-center gap-1.5">
          <KeyRound className="h-3.5 w-3.5 text-slate-400" /> Manual Setup Key
        </Label>
        <div className="flex gap-2">
          <Input
            readOnly
            value={manualEntryKey}
            className="h-9 font-mono text-xs bg-slate-50 text-slate-800"
          />
          <Button type="button" variant="outline" size="sm" onClick={handleCopyKey} className="h-9 px-3 text-xs shrink-0 gap-1">
            <Copy className="h-3.5 w-3.5" /> Copy
          </Button>
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="totp-setup-otp" className="text-xs font-semibold text-slate-700">
          Enter 6-Digit Authenticator Code
        </Label>
        <Input
          id="totp-setup-otp"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          placeholder="000000"
          value={otp}
          onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
          className="h-11 text-center font-mono text-lg tracking-[0.4em]"
        />
      </div>

      {errorMsg && (
        <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="flex gap-2">
        {canCancel && onCancel && (
          <Button type="button" variant="outline" onClick={onCancel} className="h-10 text-xs flex-1">
            Cancel
          </Button>
        )}
        <Button
          type="submit"
          disabled={isSubmitting || otp.length !== 6}
          className="h-10 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex-1 gap-1.5"
        >
          {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
          Verify &amp; Activate 2FA
        </Button>
      </div>
    </form>
  );
}
