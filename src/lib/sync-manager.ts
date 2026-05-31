type SyncTask = {
  id: string;
  fn: () => Promise<void>;
  retryCount: number;
  maxRetries: number;
  label: string;
};

type SyncState = {
  isOnline: boolean;
  isSyncing: boolean;
  lastSyncAt: Date | null;
  pendingTasks: number;
  syncError: string | null;
};

type SyncListener = (state: SyncState) => void;

const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 2000;
const RETRY_BACKOFF_MULTIPLIER = 2;

export class SyncManager {
  private static instance: SyncManager | null = null;
  private queue: SyncTask[] = [];
  private listeners: SyncListener[] = [];
  private processing = false;
  private state: SyncState = {
    isOnline: navigator.onLine,
    isSyncing: false,
    lastSyncAt: null,
    pendingTasks: 0,
    syncError: null,
  };

  static getInstance(): SyncManager {
    if (!SyncManager.instance) {
      SyncManager.instance = new SyncManager();
    }
    return SyncManager.instance;
  }

  constructor() {
    if (typeof window !== "undefined") {
      window.addEventListener("online", () => this.handleOnline());
      window.addEventListener("offline", () => this.handleOffline());
    }
  }

  getState(): SyncState {
    return { ...this.state };
  }

  subscribe(listener: SyncListener): () => void {
    this.listeners.push(listener);
    listener(this.getState());
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  private notify() {
    const state = this.getState();
    this.listeners.forEach((l) => l(state));
  }

  private handleOnline() {
    this.state.isOnline = true;
    this.state.syncError = null;
    this.notify();
    void this.processQueue();
    this.emit("sync:online");
  }

  private handleOffline() {
    this.state.isOnline = false;
    this.notify();
    this.emit("sync:offline");
  }

  enqueue(label: string, fn: () => Promise<void>, maxRetries = MAX_RETRIES): string {
    const id = `task_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
    this.queue.push({ id, fn, retryCount: 0, maxRetries, label });
    this.state.pendingTasks = this.queue.length;
    this.notify();

    if (this.state.isOnline && !this.processing) {
      void this.processQueue();
    }

    return id;
  }

  private async processQueue() {
    if (this.processing || this.queue.length === 0 || !this.state.isOnline) return;

    this.processing = true;
    this.state.isSyncing = true;
    this.notify();

    while (this.queue.length > 0) {
      const task = this.queue[0];
      try {
        await task.fn();
        this.queue.shift();
        this.state.syncError = null;
      } catch (error) {
        task.retryCount++;
        if (task.retryCount >= task.maxRetries) {
          this.queue.shift();
          this.state.syncError = `Failed to sync: ${task.label}`;
          console.error(`[SyncManager] Task "${task.label}" failed after ${task.retryCount} retries:`, error);
        } else {
          const delay = RETRY_DELAY_MS * Math.pow(RETRY_BACKOFF_MULTIPLIER, task.retryCount - 1);
          await new Promise((r) => setTimeout(r, delay));
          continue;
        }
      }
      this.state.pendingTasks = this.queue.length;
      this.notify();
    }

    this.state.isSyncing = false;
    this.state.lastSyncAt = new Date();
    this.processing = false;
    this.notify();
    this.emit("sync:complete");
  }

  async triggerFullSync(syncFn: () => Promise<void>) {
    if (!this.state.isOnline) return;
    this.state.isSyncing = true;
    this.notify();
    try {
      await syncFn();
      this.state.lastSyncAt = new Date();
      this.state.syncError = null;
    } catch (error) {
      this.state.syncError = error instanceof Error ? error.message : "Sync failed";
      console.error("[SyncManager] Full sync failed:", error);
    } finally {
      this.state.isSyncing = false;
      this.notify();
    }
  }

  private emit(event: string) {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent(event));
    }
  }

  on(event: string, callback: () => void): () => void {
    const handler = (e: Event) => {
      if (e instanceof CustomEvent) callback();
    };
    window.addEventListener(event, handler);
    return () => window.removeEventListener(event, handler);
  }
}

export const syncManager = SyncManager.getInstance();
