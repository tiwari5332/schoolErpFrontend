import React from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/components/ui/utils';

interface CardSkeletonProps {
  count?: number;
  className?: string;
  cardClassName?: string;
}

export function CardSkeleton({
  count = 4,
  className,
  cardClassName,
}: CardSkeletonProps) {
  return (
    <div className={cn('grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4', className)}>
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={`card-sk-${idx}`}
          className={cn(
            'rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs space-y-3',
            cardClassName,
          )}
        >
          <div className="flex items-center justify-between">
            <Skeleton className="h-3.5 w-24 bg-slate-200/80" />
            <Skeleton className="h-8 w-8 rounded-xl bg-slate-100" />
          </div>
          <Skeleton className="h-7 w-28 bg-slate-200" />
          <Skeleton className="h-3 w-36 bg-slate-100" />
        </div>
      ))}
    </div>
  );
}
