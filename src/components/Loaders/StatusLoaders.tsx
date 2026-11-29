import React from 'react';
import { Loader2, AlertCircle, RotateCcw, Inbox } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/components/ui/utils';

export function PageLoader({
  title = 'Loading module...',
  description = 'Fetching latest records from the server',
  className,
}: {
  title?: string;
  description?: string;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-col items-center justify-center py-16 px-4 text-center space-y-3', className)}>
      <div className="h-12 w-12 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
      </div>
      <div>
        <p className="text-sm font-semibold text-slate-800">{title}</p>
        <p className="text-xs text-slate-500 mt-0.5">{description}</p>
      </div>
    </div>
  );
}

export function InlineLoader({
  label = 'Loading...',
  className,
}: {
  label?: string;
  className?: string;
}) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-xs text-slate-500', className)}>
      <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-600 shrink-0" />
      <span>{label}</span>
    </span>
  );
}

export function UploadProgress({
  progress,
  fileName,
  status = 'uploading',
  className,
}: {
  progress: number;
  fileName?: string;
  status?: 'uploading' | 'completed' | 'error';
  className?: string;
}) {
  const clamped = Math.min(100, Math.max(0, Math.round(progress)));
  return (
    <div className={cn('p-3 rounded-xl border border-slate-200 bg-slate-50 space-y-2', className)}>
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-slate-700 truncate">{fileName || 'Uploading file...'}</span>
        <span
          className={cn(
            'font-semibold',
            status === 'error' ? 'text-rose-600' : status === 'completed' ? 'text-emerald-600' : 'text-indigo-600',
          )}
        >
          {status === 'error' ? 'Failed' : `${clamped}%`}
        </span>
      </div>
      <Progress value={clamped} className="h-2" />
    </div>
  );
}

export function FullScreenLoader({
  title = 'Restoring your workspace...',
  subtitle = 'Verifying session and school context',
}: {
  title?: string;
  subtitle?: string;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-white/90 backdrop-blur-xs">
      <div className="flex flex-col items-center text-center space-y-3 p-6 max-w-xs">
        <div className="h-12 w-12 rounded-2xl bg-indigo-600 flex items-center justify-center shadow-lg">
          <Loader2 className="h-6 w-6 animate-spin text-white" />
        </div>
        <div>
          <p className="text-sm font-bold text-slate-900">{title}</p>
          <p className="text-xs text-slate-500 mt-1">{subtitle}</p>
        </div>
      </div>
    </div>
  );
}

interface DataStateWrapperProps {
  isLoading: boolean;
  isFetching?: boolean;
  isError?: boolean;
  error?: string | null;
  isEmpty?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  onRetry?: () => void;
  skeleton?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Standardized data state presenter:
 * - Initial loading -> skeleton
 * - Error without data -> error banner + Retry
 * - Empty -> empty state
 * - Background refresh -> keeps children visible + subtle inline refreshing badge
 */
export function DataStateWrapper({
  isLoading,
  isFetching = false,
  isError = false,
  error,
  isEmpty = false,
  emptyTitle = 'No records found',
  emptyDescription = 'Try adjusting your search or filter criteria.',
  onRetry,
  skeleton,
  children,
}: DataStateWrapperProps) {
  if (isLoading) {
    return <>{skeleton || <PageLoader />}</>;
  }

  if (isError && isEmpty) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50/60 p-8 text-center space-y-3">
        <AlertCircle className="h-8 w-8 text-rose-500 mx-auto" />
        <div>
          <p className="text-sm font-semibold text-rose-900">Unable to load data</p>
          <p className="text-xs text-rose-700 mt-0.5">{error || 'An unexpected error occurred.'}</p>
        </div>
        {onRetry && (
          <Button size="sm" variant="outline" onClick={onRetry} className="gap-1.5 text-xs border-rose-200 bg-white">
            <RotateCcw className="h-3.5 w-3.5" /> Retry
          </Button>
        )}
      </div>
    );
  }

  if (isEmpty) {
    return (
      <div className="rounded-2xl border border-slate-200/80 bg-white p-10 text-center space-y-2">
        <div className="h-11 w-11 rounded-2xl bg-slate-100 flex items-center justify-center mx-auto text-slate-400">
          <Inbox className="h-5 w-5" />
        </div>
        <p className="text-sm font-semibold text-slate-800">{emptyTitle}</p>
        <p className="text-xs text-slate-500">{emptyDescription}</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {isFetching && (
        <div className="flex justify-end">
          <InlineLoader label="Refreshing..." />
        </div>
      )}
      {children}
    </div>
  );
}
