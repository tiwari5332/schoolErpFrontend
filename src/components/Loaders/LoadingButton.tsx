import React from 'react';
import { Loader2 } from 'lucide-react';
import { Button, ButtonProps } from '@/components/ui/button';
import { cn } from '@/components/ui/utils';

export interface LoadingButtonProps extends ButtonProps {
  isLoading?: boolean;
  loadingText?: string;
  spinnerPosition?: 'left' | 'right';
}

/**
 * Button-level loader that disables interaction, prevents duplicate clicks,
 * and preserves stable alignment during async mutations.
 */
export function LoadingButton({
  children,
  isLoading = false,
  loadingText,
  spinnerPosition = 'left',
  disabled,
  className,
  onClick,
  ...props
}: LoadingButtonProps) {
  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (isLoading) {
      e.preventDefault();
      return;
    }
    onClick?.(e);
  };

  return (
    <Button
      disabled={disabled || isLoading}
      aria-busy={isLoading}
      onClick={handleClick}
      className={cn('inline-flex items-center justify-center gap-2 transition-all', className)}
      {...props}
    >
      {isLoading && spinnerPosition === 'left' && <Loader2 className="h-4 w-4 animate-spin shrink-0" />}
      <span>{isLoading && loadingText ? loadingText : children}</span>
      {isLoading && spinnerPosition === 'right' && <Loader2 className="h-4 w-4 animate-spin shrink-0" />}
    </Button>
  );
}

export const ButtonLoader = LoadingButton;
