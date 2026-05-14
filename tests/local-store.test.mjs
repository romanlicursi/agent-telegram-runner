import assert from "node:assert/strict";
import test, { after } from "node:test";
import os from "node:os";
import fs from "node:fs/promises";
import path from "node:path";

process.env.AGENT_RUNNER_STATE_DIR = path.join(os.tmpdir(), `agent-runner-test-${Date.now()}`);
process.env.AGENT_RUNNER_DRY_RUN = "true";
process.env.TELEGRAM_BOT_TOKEN = "dry-run";
process.env.PROJECT_CONFIG_PATH = "projects.example.json";

const store = await import("../src/jobs/store.ts");
const worker = await import("../src/worker/local-worker.ts");

test("creates, claims, and completes a dry-run local job", async () => {
  const job = await store.createGoalJob({
    chatId: "test",
    projectKey: "example",
    goal: "write a test",
    review: true,
    source: "smoke"
  });

  const completed = await worker.claimAndRunOne("test-worker", "smoke");
  assert.equal(completed?.id, job.id);
  assert.equal(completed?.status, "done");
  assert.match(completed?.codexOutput ?? "", /Dry-run Codex/);
  assert.match(completed?.reviewOutput ?? "", /Dry-run Claude/);
});

test("can cancel a queued job", async () => {
  const job = await store.createGoalJob({
    chatId: "test",
    projectKey: "example",
    goal: "draft docs",
    review: false,
    source: "smoke"
  });
  const cancelled = await store.cancelGoalJob(job.id);
  assert.equal(cancelled.status, "cancelled");
});

after(async () => {
  await fs.rm(process.env.AGENT_RUNNER_STATE_DIR, { recursive: true, force: true });
});
