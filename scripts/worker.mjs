#!/usr/bin/env node
import "./load-env.mjs";

const { runApiPollingWorker, runTelegramPollingWorker } = await import("../src/worker/local-worker.ts");

const args = new Set(process.argv.slice(2));
const once = args.has("--once");
const mode = args.has("--api") ? "api-polling" : "telegram-polling";
const workerId =
  process.env.AGENT_WORKER_ID ??
  `roman-mac-${process.env.USER ?? "worker"}-${Math.random().toString(36).slice(2, 6)}`;

if (mode === "api-polling") {
  await runApiPollingWorker({ workerId, mode, once });
} else {
  await runTelegramPollingWorker({ workerId, mode, once });
}
