#!/usr/bin/env node
import "./load-env.mjs";
import { access } from "node:fs/promises";
import { constants } from "node:fs";
import { runCommand } from "../src/local/executor.ts";
import { projectDefinitions } from "../src/context/projects.ts";

const requiredEnv = ["TELEGRAM_BOT_TOKEN", "TELEGRAM_ALLOWED_CHAT_ID"];
const optionalCloudEnv = ["ANTHROPIC_API_KEY", "TRIGGER_SECRET_KEY", "TRIGGER_PROJECT_REF", "APP_BASE_URL"];
let failed = false;

for (const item of requiredEnv) {
  report(`env:${item}`, Boolean(process.env[item]), "required for live Telegram phone-to-Mac mode");
}
for (const item of optionalCloudEnv) {
  report(`env:${item}`, Boolean(process.env[item]), "required for deployed/cloud mode");
}

for (const command of ["codex", "claude", "gh"]) {
  const result = await runCommand(command, ["--version"], 10000);
  report(`command:${command}`, result.code === 0, result.stderr || result.stdout);
}

for (const project of Object.values(projectDefinitions)) {
  try {
    await access(project.rootDir, constants.R_OK);
    report(`project:${project.key}`, true, project.rootDir);
  } catch {
    report(`project:${project.key}`, false, project.rootDir);
  }
}

if (failed) {
  process.exitCode = 1;
}

function report(label, ok, detail) {
  const status = ok ? "PASS" : "FAIL";
  console.log(`${status} ${label} ${detail ? `- ${detail}` : ""}`);
  if (!ok && !label.startsWith("env:ANTHROPIC") && !label.startsWith("env:TRIGGER") && !label.startsWith("env:APP_BASE")) {
    failed = true;
  }
}
