type LoadingListener = (active: boolean) => void;

export interface LoadingBus {
  start: () => void;
  end: () => void;
  isLoading: () => boolean;
  subscribe: (listener: LoadingListener) => () => void;
}

export function createLoadingBus(): LoadingBus {
  let activeCount = 0;
  const listeners = new Set<LoadingListener>();

  const notify = (next: boolean) => {
    for (const listener of listeners) {
      listener(next);
    }
  };

  return {
    start() {
      const wasLoading = activeCount > 0;
      activeCount += 1;
      if (!wasLoading) {
        notify(true);
      }
    },
    end() {
      if (activeCount === 0) return;
      activeCount -= 1;
      if (activeCount === 0) {
        notify(false);
      }
    },
    isLoading() {
      return activeCount > 0;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

export const networkLoadingBus = createLoadingBus();
