// src/lib/offlineQueue.ts
// Lightweight persistent offline write queue so edits made without internet
// automatically sync to Supabase once connectivity returns.
import { supabase } from "./supabase";

export type OfflineOp = {
  id: string;
  table: string;
  action: "insert" | "upsert" | "update" | "delete";
  payload?: Record<string, any>;
  match?: Record<string, any>;
  createdAt: number;
};

const QUEUE_KEY = "hactiq_offline_queue";

export function readOfflineQueue(): OfflineOp[] {
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeOfflineQueue(ops: OfflineOp[]): void {
  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(ops));
    window.dispatchEvent(new CustomEvent("hactiq:offline-queue", { detail: { count: ops.length } }));
  } catch {}
}

export function enqueueOfflineOp(op: Omit<OfflineOp, "id" | "createdAt">): void {
  const ops = readOfflineQueue();
  ops.push({
    ...op,
    id: `op_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    createdAt: Date.now(),
  });
  writeOfflineQueue(ops);
}

let isFlushing = false;

export async function flushOfflineQueue(): Promise<number> {
  if (isFlushing) return 0;
  if (typeof navigator !== "undefined" && !navigator.onLine) return 0;

  const ops = readOfflineQueue();
  if (ops.length === 0) return 0;

  isFlushing = true;
  const remaining: OfflineOp[] = [];
  let flushed = 0;

  try {
    for (const op of ops) {
      try {
        let error: any = null;
        if (op.action === "insert" && op.payload) {
          ({ error } = await supabase.from(op.table).insert(op.payload));
          // Duplicate key means it already landed on the server
          if (error && error.code === "23505") error = null;
        } else if (op.action === "upsert" && op.payload) {
          ({ error } = await supabase.from(op.table).upsert(op.payload));
        } else if (op.action === "update" && op.payload && op.match) {
          ({ error } = await supabase.from(op.table).update(op.payload).match(op.match));
        } else if (op.action === "delete" && op.match) {
          ({ error } = await supabase.from(op.table).delete().match(op.match));
        }

        if (error) {
          // Retry later only on network/transient errors
          const msg = String(error.message || "");
          if (/fetch|network|timeout|offline|503|502|504/i.test(msg)) {
            remaining.push(op);
          } else {
            console.warn("[OfflineQueue] Dropping non-retryable op:", op.table, op.action, error);
          }
        } else {
          flushed++;
        }
      } catch {
        remaining.push(op);
      }
    }
  } finally {
    writeOfflineQueue(remaining);
    isFlushing = false;
  }

  return flushed;
}
