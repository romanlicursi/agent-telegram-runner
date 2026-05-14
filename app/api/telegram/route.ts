import type { goalRunnerTask } from "@/trigger/goal-runner";
import { tasks } from "@trigger.dev/sdk";
import { NextResponse } from "next/server";
import { listProjectSummaries } from "@/src/context/projects";
import {
  cancelGoalJob,
  createGoalJob,
  formatJobLogs,
  formatJobSummary,
  formatWorkers,
  getGoalJob,
  listGoalJobs,
  listWorkerHeartbeats
} from "@/src/jobs/store";
import { getRunStatusText } from "@/src/trigger/status";
import { helpText, parseTelegramCommand } from "@/src/telegram/commands";
import { isAllowedChat, sendTelegramMessage, verifyTelegramSecret } from "@/src/telegram/client";
import type { TelegramUpdate } from "@/src/types/telegram";

export const runtime = "nodejs";

export async function POST(req: Request) {
  if (!verifyTelegramSecret(req.headers)) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  const update = (await req.json()) as TelegramUpdate;
  const message = update.message ?? update.edited_message;
  if (!message?.text) {
    return NextResponse.json({ ok: true });
  }

  const chatId = message.chat.id;
  if (!isAllowedChat(chatId)) {
    return NextResponse.json({ ok: true });
  }

  const parsed = parseTelegramCommand(message.text);

  if (parsed.command === "help") {
    await sendTelegramMessage({ chatId, text: helpText(), replyToMessageId: message.message_id });
    return NextResponse.json({ ok: true });
  }

  if (parsed.command === "projects") {
    await sendTelegramMessage({ chatId, text: listProjectSummaries(), replyToMessageId: message.message_id });
    return NextResponse.json({ ok: true });
  }

  if (parsed.command === "whoami") {
    await sendTelegramMessage({
      chatId,
      text: `chat_id=${chatId}\nfrom_id=${message.from?.id ?? "unknown"}\nusername=${message.from?.username ?? "unknown"}`,
      replyToMessageId: message.message_id
    });
    return NextResponse.json({ ok: true });
  }

  if (parsed.command === "workers") {
    await sendTelegramMessage({ chatId, text: formatWorkers(await listWorkerHeartbeats()), replyToMessageId: message.message_id });
    return NextResponse.json({ ok: true });
  }

  if (parsed.command === "status") {
    const localJob = parsed.runId ? await getGoalJob(parsed.runId) : undefined;
    const recentJobs = !parsed.runId ? await listGoalJobs(8) : [];
    const statusText = localJob
      ? formatJobSummary(localJob)
      : parsed.runId
        ? await getRunStatusText(parsed.runId)
        : recentJobs.length
          ? recentJobs.map((job) => `${job.id} ${job.status} ${job.projectKey} ${job.goal}`).join("\n")
          : "No local jobs yet. Use /status <job-id> or /status <trigger-run-id>.";
    await sendTelegramMessage({ chatId, text: statusText, replyToMessageId: message.message_id });
    return NextResponse.json({ ok: true });
  }

  if (parsed.command === "logs") {
    const localJob = parsed.runId ? await getGoalJob(parsed.runId) : undefined;
    await sendTelegramMessage({
      chatId,
      text: localJob ? formatJobLogs(localJob) : "Usage: /logs <local-job-id>",
      replyToMessageId: message.message_id
    });
    return NextResponse.json({ ok: true });
  }

  if (parsed.command === "cancel") {
    const localJob = parsed.runId ? await getGoalJob(parsed.runId) : undefined;
    const text = localJob
      ? localJob.status === "queued"
        ? `${(await cancelGoalJob(localJob.id)).id} cancelled.`
        : `${localJob.id} is already ${localJob.status}; only queued jobs can be cancelled safely.`
      : "Usage: /cancel <queued-local-job-id>";
    await sendTelegramMessage({ chatId, text, replyToMessageId: message.message_id });
    return NextResponse.json({ ok: true });
  }

  if (parsed.command === "goal") {
    if (process.env.GOAL_EXECUTION_MODE === "local") {
      const job = await createGoalJob({
        chatId,
        messageId: message.message_id,
        projectKey: parsed.projectKey,
        goal: parsed.goal,
        review: parsed.review,
        requestedBy: message.from?.username ?? String(message.from?.id ?? "unknown"),
        source: "telegram-webhook"
      });
      await sendTelegramMessage({
        chatId,
        replyToMessageId: message.message_id,
        text: `Queued local Mac goal ${job.id} for ${parsed.projectKey}.`
      });
      return NextResponse.json({ ok: true, jobId: job.id });
    }

    const handle = await tasks.trigger<typeof goalRunnerTask>("agent-goal-runner", {
      chatId,
      messageId: message.message_id,
      projectKey: parsed.projectKey,
      goal: parsed.goal,
      review: parsed.review,
      requestedBy: message.from?.username ?? String(message.from?.id ?? "unknown")
    });
    await sendTelegramMessage({
      chatId,
      replyToMessageId: message.message_id,
      text: `Queued ${parsed.projectKey} goal. Trigger run: ${handle.id}`
    });
    return NextResponse.json({ ok: true, runId: handle.id });
  }

  if (parsed.command === "unknown") {
    await sendTelegramMessage({ chatId, text: parsed.reason, replyToMessageId: message.message_id });
  }
  return NextResponse.json({ ok: true });
}

export async function GET() {
  return NextResponse.json({ ok: true, service: "agent-telegram-runner" });
}
