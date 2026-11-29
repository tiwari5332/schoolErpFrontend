import { useCallback, useRef, useState } from 'react';

export interface UseAsyncActionOptions<TResult> {
  onSuccess?: (result: TResult) => void;
  onError?: (error: Error) => void;
}

/**
 * Prevents duplicate submissions via an in-flight ref lock and tracks loading/error state.
 */
export function useAsyncAction<TArgs extends any[], TResult = any>(
  action: (...args: TArgs) => Promise<TResult>,
  options: UseAsyncActionOptions<TResult> = {},
) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inFlightRef = useRef(false);

  const execute = useCallback(
    async (...args: TArgs): Promise<TResult | undefined> => {
      if (inFlightRef.current) {
        return undefined;
      }
      inFlightRef.current = true;
      setIsLoading(true);
      setError(null);
      try {
        const result = await action(...args);
        options.onSuccess?.(result);
        return result;
      } catch (err: any) {
        const message = err?.message || 'Operation failed';
        setError(message);
        options.onError?.(err instanceof Error ? err : new Error(message));
        throw err;
      } finally {
        inFlightRef.current = false;
        setIsLoading(false);
      }
    },
    [action, options],
  );

  const resetError = useCallback(() => setError(null), []);

  return { execute, isLoading, error, resetError };
}
