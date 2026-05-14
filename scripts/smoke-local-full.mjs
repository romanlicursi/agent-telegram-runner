#!/usr/bin/env node
import "./load-env.mjs";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

process.env.AGENT_RUNNER_DRY_RUN = "true";
process.env.TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || "dry-run-token";
process.env.AGENT_RUNNER_STATE_DIR = path.join(os.tmpdir(), `agent-runner-smoke-${Date.now()}`);

const { createGoalJob, getGoalJob } = await import("../src/jobs/store.ts");
const { claimAndRunOne } = await import("../src/worker/local-worker.ts");

const job = await createGoalJob({
  chatId: "dry-run",
  projectKey: "ridge-sites",
  goal: "Dry-run phone-to-Mac smoke test",
  review: true,
  source: "smoke",
  requestedBy: "smoke"
});

await claimAndRunOne("smoke-worker", "smoke");
const completed = await getGoalJob(job.id);

if (!completed || completed.status !== "done" || !completed.codexOutput || !completed.reviewOutput) {
  console.error(completed);
  throw new Error("Local full smoke failed");
}

console.log(`${completed.id} ${completed.status}`);
await fs.rm(process.env.AGENT_RUNNER_STATE_DIR, { recursive: true, force: true });
