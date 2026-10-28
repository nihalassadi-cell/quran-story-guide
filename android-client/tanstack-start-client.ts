// Client-only compatibility adapter for existing useServerFn calls.
export function useServerFn<T extends (...args: any[]) => any>(fn: T): T {
  return fn;
}
