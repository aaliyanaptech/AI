import type { ActivityLogItem, RealtimeEventPayload } from "./types";

type Subscriber = (event: RealtimeEventPayload) => void;

interface RealtimeStore {
  subscribers: Set<Subscriber>;
  recentLogs: ActivityLogItem[];
}

const globalForRealtime = globalThis as unknown as {
  __leadforgeRealtime?: RealtimeStore;
};

function getStore(): RealtimeStore {
  if (!globalForRealtime.__leadforgeRealtime) {
    globalForRealtime.__leadforgeRealtime = {
      subscribers: new Set<Subscriber>(),
      recentLogs: [],
    };
  }
  return globalForRealtime.__leadforgeRealtime;
}

export function subscribeRealtime(fn: Subscriber): () => void {
  const store = getStore();
  store.subscribers.add(fn);
  return () => {
    store.subscribers.delete(fn);
  };
}

export function getRecentActivityLogs(): ActivityLogItem[] {
  return [...getStore().recentLogs];
}

export function emitRealtimeEvent(event: RealtimeEventPayload): void {
  const store = getStore();
  if (event.type === "activity") {
    store.recentLogs = [event.log, ...store.recentLogs].slice(0, 35);
  }
  for (const listener of store.subscribers) {
    try {
      listener(event);
    } catch {
      // Ignore closed subscriber errors
    }
  }
}

export function emitActivityLog(params: {
  stage: number | null;
  level: ActivityLogItem["level"];
  message: string;
  leadId?: string;
}): ActivityLogItem {
  const log: ActivityLogItem = {
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    stage: params.stage,
    level: params.level,
    message: params.message,
    leadId: params.leadId,
    timestamp: new Date().toISOString(),
  };
  emitRealtimeEvent({ type: "activity", log });
  return log;
}
