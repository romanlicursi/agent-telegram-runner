import {
  cancelGoalJob,
  claimNextGoalJob,
  createGoalJob,
  formatJobLogs,
  formatJobSummary,
  formatWorkers,
  getGoalJob,
  getTelegramOffset,
  listGoalJobs,
  listWorkerHeartbeats,
  setTelegramOffset,
  updateGoalJob,
  writeWorkerHeartbeat
} from "../jobs/store.ts";
import { runLocalGoalJob } from "../local/executor.ts";
import { listProjectSummaries } from "../context/projects.ts";
import { helpText, parseTelegramCommand } from "../telegram/commands.ts";
import { getTelegramUpdates, isAllowedChat, sendTelegramMessage } from "../telegram/client.ts";
import type { GoalJob, WorkerHeartbeat } from "../types/runner.ts";
import type { TelegramMessage } from "../types/telegram.ts";

export type WorkerOptions = {
  workerId: string;
  mode: WorkerHeartbeat["mode"];
  once?: boolean;
  pollMs?: number;
};

export async function runTelegramPollingWorker(options: WorkerOptions): Promise<void> {
  await writeWorkerHeartbeat({
    workerId: options.workerId,
    mode: "telegram-polling",
    status: "online",
    startedAt: new Date().toISOString(),
    detail: "polling Telegram getUpdates"
  });

  do {
    await pollTelegramOnce(options.workerId);
    await claimAndRunOne(options.workerId, "telegram-polling");
    if (!options.once) {
      await sleep(options.pollMs ?? 1500);
    }
  } while (!options.once);
}

export async function runApiPollingWorker(options: WorkerOptions): Promise<void> {
  await writeWorkerHeartbeat({
    workerId: options.workerId,
    mode: "api-polling",
    status: "online",
    startedAt: new Date().toISOString(),
    detail: "polling local job store"
  });

  do {
    await claimAndRunOne(options.workerId, "api-polling");
    if (!options.once) {
      await sleep(options.pollMs ?? 3000);
    }
  } while (!options.once);
}

export async function claimAndRunOne(workerId: string, mode: WorkerHeartbeat["mode"]): Promise<GoalJob | undefined> {
  const job = await claimNextGoalJob(workerId);
  if (!job) {
    await writeWorkerHeartbeat({
      workerId,
      mode,
      status: "online",
      startedAt: new Date().toISOString(),
      detail: "idle"
    });
    return undefined;
  }

  await writeWorkerHeartbeat({
    workerId,
    mode,
    status: "online",
    startedAt: new Date().toISOString(),
    currentJobId: job.id,
    detail: `running ${job.projectKey}`
  });

  try {
    const completed = await runLocalGoalJob(job);
    await notifyJobFinished(completed);
    await writeWorkerHeartbeat({
      workerId,
      mode,
      status: "online",
      startedAt: new Date().toISOString(),
      detail: "idle"
    });
    return completed;
  } catch (error) {
    const failed = await updateGoalJob(
      job.id,
      { status: "failed", error: error instanceof Error ? error.message : "unknown error" },
      "Worker execution failed."
    );
    await notifyJobFinished(failed);
    return failed;
  }
}

async function pollTelegramOnce(workerId: string): Promise<void> {
  const offset = await getTelegramOffset();
  const updates = await getTelegramUpdates({ offset, timeoutSeconds: 20 });
  for (const update of updates) {
    await setTelegramOffset(update.update_id + 1);
    const message = update.message ?? update.edited_message;
    if (!message?.text || !isAllowedChat(message.chat.id)) {
      continue;
    }
    await handleTelegramMessage(workerId, message);
  }
}

async function handleTelegramMessage(workerId: string, message: TelegramMessage): Promise<void> {
  const chatId = message.chat.id;
  const parsed = parseTelegramCommand(message.text);

  if (parsed.command === "help") {
    await sendTelegramMessage({ chatId, text: helpText(), replyToMessageId: message.message_id });
    return;
  }
  if (parsed.command === "projects") {
    await sendTelegramMessage({ chatId, text: listProjectSummaries(), replyToMessageId: message.message_id });
    return;
  }
  if (parsed.command === "whoami") {
    await sendTelegramMessage({
      chatId,
      text: `chat_id=${chatId}\nfrom_id=${message.from?.id ?? "unknown"}\nusername=${message.from?.username ?? "unknown"}`,
      replyToMessageId: message.message_id
    });
    return;
  }
  if (parsed.command === "workers") {
    await sendTelegramMessage({ chatId, text: formatWorkers(await listWorkerHeartbeats()), replyToMessageId: message.message_id });
    return;
  }
  if (parsed.command === "status") {
    await sendTelegramMessage({ chatId, text: await statusText(parsed.runId), replyToMessageId: message.message_id });
    return;
  }
  if (parsed.command === "logs") {
    await sendTelegramMessage({ chatId, text: await logsText(parsed.runId), replyToMessageId: message.message_id });
    return;
  }
  if (parsed.command === "cancel") {
    await sendTelegramMessage({ chatId, text: await cancelText(parsed.runId), replyToMessageId: message.message_id });
    return;
  }
  if (parsed.command === "goal") {
    const job = await createGoalJob({
      chatId,
      messageId: message.message_id,
      projectKey: parsed.projectKey,
      goal: parsed.goal,
      review: parsed.review,
      requestedBy: message.from?.username ?? String(message.from?.id ?? "unknown"),
      source: "telegram-polling"
    });
    await sendTelegramMessage({
      chatId,
      replyToMessageId: message.message_id,
      text: `Queued local Mac goal ${job.id} for ${parsed.projectKey}. Worker ${workerId} will claim it.`
    });
    return;
  }
  if (parsed.command === "unknown") {
    await sendTelegramMessage({ chatId, text: parsed.reason, replyToMessageId: message.message_id });
  }
}

async function statusText(jobId?: string): Promise<string> {
  if (jobId) {
    const job = await getGoalJob(jobId);
    return job ? formatJobSummary(job) : `Unknown job ${jobId}.`;
  }
  const jobs = await listGoalJobs(8);
  if (jobs.length === 0) {
    return "No local jobs yet.";
  }
  return jobs.map((job) => `${job.id} ${job.status} ${job.projectKey} ${job.goal}`).join("\n");
}

async function logsText(jobId?: string): Promise<string> {
  if (!jobId) {
    return "Usage: /logs <job-id>";
  }
  const job = await getGoalJob(jobId);
  return job ? formatJobLogs(job) : `Unknown job ${jobId}.`;
}

async function cancelText(jobId?: string): Promise<string> {
  if (!jobId) {
    return "Usage: /cancel <job-id>";
  }
  const job = await getGoalJob(jobId);
  if (!job) {
    return `Unknown job ${jobId}.`;
  }
  if (job.status !== "queued") {
    return `${jobId} is already ${job.status}; only queued jobs can be cancelled safely.`;
  }
  const cancelled = await cancelGoalJob(jobId);
  return `${cancelled.id} cancelled.`;
}

async function notifyJobFinished(job: GoalJob): Promise<void> {
  const text = [
    `${job.id} ${job.status}`,
    job.error ? `Error: ${job.error}` : "",
    job.codexOutput ? `Codex:\n${job.codexOutput}` : "",
    job.reviewOutput ? `Claude review:\n${job.reviewOutput}` : ""
  ]
    .filter(Boolean)
    .join("\n\n");

  await sendTelegramMessage({
    chatId: job.chatId,
    replyToMessageId: job.messageId,
    text
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
