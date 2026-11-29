import React from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/components/ui/utils';

interface TableSkeletonProps {
  rows?: number;
  columns?: number;
  showHeader?: boolean;
  className?: string;
}

export function TableSkeleton({
  rows = 6,
  columns = 6,
  showHeader = true,
  className,
}: TableSkeletonProps) {
  return (
    <div className={cn('w-full rounded-xl border border-slate-200/80 bg-white overflow-hidden', className)}>
      {showHeader && (
        <div className="grid gap-3 bg-slate-50/90 px-4 py-3 border-b border-slate-200/70" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
          {Array.from({ length: columns }).map((_, idx) => (
            <Skeleton key={`hdr-${idx}`} className="h-4 w-3/4 bg-slate-200/80" />
          ))}
        </div>
      )}
      <div className="divide-y divide-slate-100">
        {Array.from({ length: rows }).map((_, rIdx) => (
          <div
            key={`row-${rIdx}`}
            className="grid gap-3 px-4 py-3.5 items-center"
            style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: columns }).map((__, cIdx) => (
              <Skeleton
                key={`cell-${rIdx}-${cIdx}`}
                className={cn(
                  'h-4 bg-slate-100',
                  cIdx === 0 ? 'w-4/5' : cIdx === columns - 1 ? 'w-1/2 ml-auto' : 'w-2/3',
                )}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
