import fs from "node:fs/promises";
import path from "node:path";
import { redactSecrets } from "../agent/redaction.ts";
import type { GoalJob, GoalJobSource, GoalJobStatus, ProjectKey, WorkerHeartbeat } from "../types/runner.ts";

type StoreState = {
  jobs: GoalJob[];
  workers: WorkerHeartbeat[];
  telegramOffset?: number;
};

const defaultStoreDir = ".agent-runs";
const storeFileName = "state.json";

export type CreateGoalJobInput = {
  chatId: number | string;
  messageId?: number;
  projectKey: ProjectKey;
  goal: string;
  review: boolean;
  requestedBy?: string;
  source: GoalJobSource;
};

export type UpdateGoalJobInput = Partial<
  Pick<GoalJob, "status" | "workerId" | "claimedAt" | "completedAt" | "codexOutput" | "reviewOutput" | "error">
>;

export async function createGoalJob(input: CreateGoalJobInput): Promise<GoalJob> {
  const now = new Date().toISOString();
  const job: GoalJob = {
    id: createJobId(),
    chatId: input.chatId,
    messageId: input.messageId,
    projectKey: input.projectKey,
    goal: input.goal,
    review: input.review,
    requestedBy: input.requestedBy,
    source: input.source,
    status: "queued",
    createdAt: now,
    updatedAt: now,
    logs: [{ at: now, message: `Queued ${input.projectKey} goal from ${input.source}.` }]
  };

  await updateState((state) => {
    state.jobs.unshift(job);
    return state;
  });
  return job;
}

export async function getGoalJob(jobId: string): Promise<GoalJob | undefined> {
  const state = await readState();
  return state.jobs.find((job) => job.id === jobId);
}

export async function listGoalJobs(limit = 10): Promise<GoalJob[]> {
  const state = await readState();
  return state.jobs.slice(0, limit);
}

export async function claimNextGoalJob(workerId: string): Promise<GoalJob | undefined> {
  let claimed: GoalJob | undefined;
  const now = new Date().toISOString();

  await updateState((state) => {
    const job = state.jobs.find((candidate) => candidate.status === "queued");
    if (!job) {
      return state;
    }
    job.status = "building";
    job.workerId = workerId;
    job.claimedAt = now;
    job.updatedAt = now;
    job.logs.push({ at: now, message: `Claimed by ${workerId}.` });
    claimed = structuredClone(job);
    return state;
  });

  return claimed;
}

export async function updateGoalJob(jobId: string, patch: UpdateGoalJobInput, logMessage?: string): Promise<GoalJob> {
  let updated: GoalJob | undefined;
  const now = new Date().toISOString();

  await updateState((state) => {
    const job = state.jobs.find((candidate) => candidate.id === jobId);
    if (!job) {
      throw new Error(`Unknown job ${jobId}`);
    }
    Object.assign(job, sanitizePatch(patch), { updatedAt: now });
    if (isTerminalStatus(job.status) && !job.completedAt) {
      job.completedAt = now;
    }
    if (logMessage) {
      job.logs.push({ at: now, message: redactSecrets(logMessage) });
    }
    updated = structuredClone(job);
    return state;
  });

  return updated!;
}

export async function appendGoalJobLog(jobId: string, message: string): Promise<void> {
  const now = new Date().toISOString();
  await updateState((state) => {
    const job = state.jobs.find((candidate) => candidate.id === jobId);
    if (!job) {
      throw new Error(`Unknown job ${jobId}`);
    }
    job.updatedAt = now;
    job.logs.push({ at: now, message: redactSecrets(message) });
    return state;
  });
}

export async function cancelGoalJob(jobId: string): Promise<GoalJob> {
  return updateGoalJob(jobId, { status: "cancelled" }, "Cancelled by Telegram command.");
}

export async function writeWorkerHeartbeat(heartbeat: Omit<WorkerHeartbeat, "lastSeenAt">): Promise<WorkerHeartbeat> {
  const now = new Date().toISOString();
  const next: WorkerHeartbeat = { ...heartbeat, lastSeenAt: now };

  await updateState((state) => {
    const index = state.workers.findIndex((worker) => worker.workerId === heartbeat.workerId);
    if (index >= 0) {
      state.workers[index] = { ...state.workers[index], ...next };
    } else {
      state.workers.unshift(next);
    }
    return state;
  });

  return next;
}

export async function listWorkerHeartbeats(): Promise<WorkerHeartbeat[]> {
  const state = await readState();
  return state.workers;
}

export async function getTelegramOffset(): Promise<number | undefined> {
  const state = await readState();
  return state.telegramOffset;
}

export async function setTelegramOffset(offset: number): Promise<void> {
  await updateState((state) => {
    state.telegramOffset = offset;
    return state;
  });
}

export function formatJobSummary(job: GoalJob): string {
  const lines = [
    `${job.id} - ${job.status}`,
    `Project: ${job.projectKey}`,
    `Worker: ${job.workerId ?? "unclaimed"}`,
    `Created: ${job.createdAt}`,
    `Updated: ${job.updatedAt}`,
    `Goal: ${job.goal}`
  ];
  if (job.error) {
    lines.push(`Error: ${job.error}`);
  }
  if (job.codexOutput) {
    lines.push("", "Codex:", trimForDisplay(job.codexOutput, 1200));
  }
  if (job.reviewOutput) {
    lines.push("", "Claude review:", trimForDisplay(job.reviewOutput, 1200));
  }
  return lines.join("\n");
}

export function formatJobLogs(job: GoalJob): string {
  if (job.logs.length === 0) {
    return `${job.id} has no logs.`;
  }
  return [
    `${job.id} logs:`,
    ...job.logs.slice(-20).map((entry) => `${entry.at} ${entry.message}`)
  ].join("\n");
}

export function formatWorkers(workers: WorkerHeartbeat[]): string {
  if (workers.length === 0) {
    return "No worker heartbeats yet.";
  }
  return workers
    .map((worker) => {
      const job = worker.currentJobId ? ` job=${worker.currentJobId}` : "";
      const detail = worker.detail ? ` ${worker.detail}` : "";
      return `${worker.workerId} ${worker.status} ${worker.mode} last_seen=${worker.lastSeenAt}${job}${detail}`;
    })
    .join("\n");
}

export function trimForDisplay(text: string, limit = 1800): string {
  const redacted = redactSecrets(text.trim());
  if (redacted.length <= limit) {
    return redacted;
  }
  return `${redacted.slice(0, limit - 32).trimEnd()}\n[truncated]`;
}

function sanitizePatch(patch: UpdateGoalJobInput): UpdateGoalJobInput {
  return {
    ...patch,
    codexOutput: patch.codexOutput ? redactSecrets(patch.codexOutput) : patch.codexOutput,
    reviewOutput: patch.reviewOutput ? redactSecrets(patch.reviewOutput) : patch.reviewOutput,
    error: patch.error ? redactSecrets(patch.error) : patch.error
  };
}

function isTerminalStatus(status: GoalJobStatus): boolean {
  return status === "done" || status === "failed" || status === "needs_roman" || status === "cancelled";
}

function createJobId(): string {
  return `goal_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

async function readState(): Promise<StoreState> {
  const file = await storePath();
  try {
    const raw = await fs.readFile(file, "utf8");
    return JSON.parse(raw) as StoreState;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return { jobs: [], workers: [] };
    }
    throw error;
  }
}

async function updateState(mutator: (state: StoreState) => StoreState): Promise<void> {
  const file = await storePath();
  const state = mutator(await readState());
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, `${JSON.stringify(state, null, 2)}\n`, "utf8");
}

async function storePath(): Promise<string> {
  return path.resolve(process.cwd(), process.env.AGENT_RUNNER_STATE_DIR ?? defaultStoreDir, storeFileName);
}
