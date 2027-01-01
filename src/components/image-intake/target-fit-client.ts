import type {
  TargetFitSourceFormat,
  TargetFitWorkerRequestMessage,
  TargetFitWorkerResultMessage,
} from "./target-fit.worker";
import type { TargetFitOutcome, TargetFitRequest } from "./target-fit-types";

export interface TargetFitTask extends TargetFitRequest {
  id: string;
  buffer: ArrayBuffer;
  sourceFormat: TargetFitSourceFormat;
}

/**
 * target-fit-client.ts自身が公開する結果。target-fit.worker.tsのTargetFitComputeOutcomeに
 * "cancelled"を加えたもの(image-compression-client.tsのCompressOutcomeと同じ設計 — Worker自身は
 * キャンセルを関知しないため、Clientの責務としてこの状態を追加する)。
 */
export type TargetFitClientOutcome = TargetFitOutcome | { status: "cancelled" };

/** Workerの最小インターフェース。テストではDIでフェイク実装に差し替える */
export interface TargetFitWorkerLike {
  postMessage(message: TargetFitWorkerRequestMessage, transfer: Transferable[]): void;
  addEventListener(
    type: "message",
    listener: (event: MessageEvent<TargetFitWorkerResultMessage>) => void,
  ): void;
  removeEventListener(
    type: "message",
    listener: (event: MessageEvent<TargetFitWorkerResultMessage>) => void,
  ): void;
  terminate(): void;
  onerror?: Worker["onerror"];
  onmessageerror?: Worker["onmessageerror"];
}

export interface TargetFitClient {
  enqueue(
    task: TargetFitTask,
    callbacks?: { onStart?: () => void },
  ): Promise<TargetFitClientOutcome>;
  /**
   * 待機中(未着手)ならキューから除去、実行中ならWorkerごとterminateしてcancelledで解決する。
   * どちらでもない(既に完了済み等)場合はfalseを返す。
   */
  cancel(id: string): boolean;
  /** 全タスクを破棄しWorkerを終了する(全消去・アンマウント用) */
  cancelAll(): void;
  /** アンマウント時の後始末。cancelAllと同義 */
  destroy(): void;
}

function defaultCreateWorker(): TargetFitWorkerLike {
  return new Worker(new URL("./target-fit.worker.ts", import.meta.url), { type: "module" });
}

interface QueueEntry {
  task: TargetFitTask;
  resolve: (outcome: TargetFitClientOutcome) => void;
  onStart?: () => void;
}

/**
 * target-fit専用のWorkerクライアント。image-compression-client.ts/heic-conversion-clientと
 * 同じ制約を持つ。
 *
 * - Workerは常に最大1個のみ生成する
 * - Workerへ同時に送るリクエストは常に最大1件(1件が完了/失敗/キャンセルされてから次を送信する)
 * - cancel()は実行中タスクに対して即座にWorkerをterminateする(MVPではフォールバックが無いため、
 *   中断=Worker終了とし、次のenqueueで新しいWorkerを遅延生成する)
 * - cancelAll()も同様にWorkerをterminateし、以後のenqueueで新しいWorkerを遅延生成する
 * - terminate後に届き得る遅延メッセージは、Worker参照と世代番号の一致確認で無視する
 */
export function createTargetFitClient(
  createWorker: () => TargetFitWorkerLike = defaultCreateWorker,
  watchdogMs?: number,
): TargetFitClient {
  let worker: TargetFitWorkerLike | null = null;
  let generation = 0;
  let sequence = 0;
  let activeEntry: QueueEntry | null = null;
  const pendingQueue: QueueEntry[] = [];

  function ensureWorker(): { worker: TargetFitWorkerLike; generation: number } {
    if (!worker) {
      worker = createWorker();
      generation += 1;
    }
    return { worker, generation };
  }

  let cleanActive: (() => void) | undefined;

  function resetWorker(): void {
    const current = worker;
    worker = null;
    generation += 1;
    current?.terminate();
  }

  function processNext(): void {
    if (activeEntry) return; // only one request at a time
    const next = pendingQueue.shift();
    if (!next) return;
    activeEntry = next;
    // Keep the item ID for cancellation, but quarantine late or duplicated replies for a retried item.
    const wireId = watchdogMs === undefined ? next.task.id : `fit-task-${++sequence}`;
    let currentWorker: TargetFitWorkerLike;
    let currentGeneration: number;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const finish = (outcome: TargetFitClientOutcome, reset = false) => {
      if (activeEntry !== next) return;
      const cleanup = cleanActive;
      cleanActive = undefined;
      activeEntry = null;
      cleanup?.();
      if (reset) resetWorker();
      next.resolve(outcome);
      processNext();
    };

    const onMessage = (event: MessageEvent<TargetFitWorkerResultMessage>) => {
      if (worker !== currentWorker || generation !== currentGeneration || activeEntry !== next)
        return;
      const data = event.data;
      if (!data || data.id !== wireId) return;
      if (data.type !== "result") {
        finish({ status: "error", message: "Unexpected worker response" }, true);
        return;
      }
      switch (data.status) {
        case "done":
          finish({
            status: "done",
            candidate: data.candidate,
            encodeCount: data.encodeCount,
            elapsedMs: data.elapsedMs,
          });
          break;
        case "unreachable":
          finish({
            status: "unreachable",
            bestCandidate: data.bestCandidate,
            encodeCount: data.encodeCount,
            elapsedMs: data.elapsedMs,
          });
          break;
        case "unsupported-animation":
        case "unsafe-dimensions":
        case "invalid-request":
        case "approval-mismatch":
        case "unsupported-encoder":
        case "timeout":
          finish({ status: data.status }, watchdogMs !== undefined && data.status === "timeout");
          break;
        default:
          finish({ status: "error", message: data.message });
      }
    };

    try {
      ({ worker: currentWorker, generation: currentGeneration } = ensureWorker());
      cleanActive = () => {
        clearTimeout(timer);
        currentWorker.removeEventListener("message", onMessage);
        if (watchdogMs !== undefined) {
          currentWorker.onerror = null;
          currentWorker.onmessageerror = null;
        }
      };
      next.onStart?.();
      if (activeEntry !== next) return;
      if (watchdogMs !== undefined) {
        const fail = () => {
          if (worker === currentWorker && generation === currentGeneration) {
            finish({ status: "error", message: "Image worker failed" }, true);
          }
        };
        currentWorker.onerror = fail;
        currentWorker.onmessageerror = fail;
        timer = setTimeout(() => finish({ status: "timeout" }, true), watchdogMs);
      }
      currentWorker.addEventListener("message", onMessage);
      currentWorker.postMessage({ ...next.task, id: wireId }, [next.task.buffer]);
    } catch {
      finish({ status: "error", message: "Image worker could not start" }, true);
    }
  }

  function enqueue(
    task: TargetFitTask,
    callbacks?: { onStart?: () => void },
  ): Promise<TargetFitClientOutcome> {
    return new Promise((resolve) => {
      pendingQueue.push({ task, resolve, onStart: callbacks?.onStart });
      processNext();
    });
  }

  function cancel(id: string): boolean {
    const queuedIndex = pendingQueue.findIndex((entry) => entry.task.id === id);
    if (queuedIndex !== -1) {
      const [entry] = pendingQueue.splice(queuedIndex, 1);
      entry.resolve({ status: "cancelled" });
      return true;
    }

    if (activeEntry && activeEntry.task.id === id) {
      const entry = activeEntry;
      activeEntry = null;
      entry.resolve({ status: "cancelled" });
      cleanActive?.();
      cleanActive = undefined;
      resetWorker();
      processNext();
      return true;
    }

    return false;
  }

  function cancelAll(): void {
    const queued = pendingQueue.splice(0, pendingQueue.length);
    for (const entry of queued) {
      entry.resolve({ status: "cancelled" });
    }
    if (activeEntry) {
      const entry = activeEntry;
      activeEntry = null;
      entry.resolve({ status: "cancelled" });
    }
    cleanActive?.();
    cleanActive = undefined;
    resetWorker();
  }

  function destroy(): void {
    cancelAll();
  }

  return { enqueue, cancel, cancelAll, destroy };
}
