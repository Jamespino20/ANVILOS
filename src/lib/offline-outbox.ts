/*
 * Capstone offline outbox (client-side).
 * Queues POS/RMA payloads in IndexedDB when offline, replays with Idempotency-Key on reconnect.
 * Server must accept `X-Idempotency-Key` (see /api/rma) to avoid double-create on retry.
 */

export type OutboxItem = {
  id: string;
  createdAt: number;
  kind: "rma" | "sale";
  payload: any;
  idempotencyKey: string;
  attempts: number;
  lastError?: string;
};

const DB = "helm-outbox";
const STORE = "queue";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: "id" });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export function newIdempotencyKey() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export async function enqueue(kind: OutboxItem["kind"], payload: any): Promise<OutboxItem> {
  const db = await openDb();
  const item: OutboxItem = {
    id: `${kind}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    createdAt: Date.now(),
    kind,
    payload,
    idempotencyKey: newIdempotencyKey(),
    attempts: 0,
  };
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(item);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
  return item;
}

export async function listQueued(): Promise<OutboxItem[]> {
  const db = await openDb();
  const rows: OutboxItem[] = await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const req = tx.objectStore(STORE).getAll();
    req.onsuccess = () => resolve((req.result as OutboxItem[]) || []);
    req.onerror = () => reject(req.error);
  });
  db.close();
  return rows.sort((a, b) => a.createdAt - b.createdAt);
}

export async function removeQueued(id: string): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function markAttempt(id: string, err: string): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    const store = tx.objectStore(STORE);
    const get = store.get(id);
    get.onsuccess = () => {
      const cur = get.result as OutboxItem | undefined;
      if (!cur) return resolve();
      cur.attempts += 1;
      cur.lastError = err;
      store.put(cur);
    };
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

/**
 * Replay queued items against HELM API. Caller supplies sender so UI can toast per result.
 * Idempotent server-side via X-Idempotency-Key — safe to retry.
 */
export async function replayQueue(
  send: (item: OutboxItem) => Promise<{ ok: boolean; error?: string }>,
  onDone?: (item: OutboxItem) => void,
): Promise<{ succeeded: number; failed: number }> {
  const items = await listQueued();
  let succeeded = 0;
  let failed = 0;
  for (const item of items) {
    try {
      const r = await send(item);
      if (r.ok) {
        await removeQueued(item.id);
        succeeded++;
        onDone?.(item);
      } else {
        await markAttempt(item.id, r.error || "failed");
        failed++;
      }
    } catch (e: any) {
      await markAttempt(item.id, e?.message || "network error");
      failed++;
    }
  }
  return { succeeded, failed };
}
