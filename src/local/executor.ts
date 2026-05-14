import { spawn } from "node:child_process";
import { getProjectDefinition, loadProjectSnapshot } from "../context/projects.ts";
import { redactSecrets } from "../agent/redaction.ts";
import { classifyGoalSafety } from "./safety.ts";
import { appendGoalJobLog, trimForDisplay, updateGoalJob } from "../jobs/store.ts";
import type { GoalJob } from "../types/runner.ts";

type CommandResult = {
  code: number | null;
  stdout: string;
  stderr: string;
};

export async function runLocalGoalJob(job: GoalJob): Promise<GoalJob> {
  const safety = classifyGoalSafety(job.goal);
  if (!safety.allowed) {
    return updateGoalJob(
      job.id,
      { status: "needs_roman", error: safety.reason },
      `Safety gate stopped execution: ${safety.reason}`
    );
  }

  await updateGoalJob(job.id, { status: "building" }, "Starting local Codex execution.");
  const codexOutput = await runCodex(job);

  if (!job.review) {
    return updateGoalJob(job.id, { status: "done", codexOutput }, "Codex completed; review was not requested.");
  }

  await updateGoalJob(job.id, { status: "reviewing", codexOutput }, "Starting Claude Code review.");
  const reviewOutput = await runClaudeReview(job, codexOutput);
  return updateGoalJob(job.id, { status: "done", codexOutput, reviewOutput }, "Claude Code review completed.");
}

export async function runCodex(job: GoalJob): Promise<string> {
  if (process.env.AGENT_RUNNER_DRY_RUN === "true") {
    await appendGoalJobLog(job.id, "Dry run: skipped Codex CLI.");
    return `Dry-run Codex output for ${job.projectKey}: ${job.goal}`;
  }

  const project = getProjectDefinition(job.projectKey);
  const prompt = await buildCodexPrompt(job);
  const args = [
    "exec",
    "-C",
    project.rootDir,
    "--skip-git-repo-check",
    "--json",
    "--sandbox",
    process.env.CODEX_SANDBOX_MODE ?? "workspace-write",
    "-"
  ];
  const result = await runCommand("codex", args, Number(process.env.CODEX_TIMEOUT_MS ?? "7200000"), process.cwd(), prompt);
  if (result.code !== 0) {
    throw new Error(`Codex failed with code ${result.code}: ${trimForDisplay(result.stderr || result.stdout, 1800)}`);
  }
  return redactSecrets(result.stdout || result.stderr || "Codex finished without output.");
}

export async function runClaudeReview(job: GoalJob, codexOutput: string): Promise<string> {
  if (process.env.AGENT_RUNNER_DRY_RUN === "true") {
    await appendGoalJobLog(job.id, "Dry run: skipped Claude Code CLI.");
    return `Dry-run Claude review for ${job.id}: PASS with no requested changes.`;
  }

  const project = getProjectDefinition(job.projectKey);
  const prompt = buildClaudeReviewPrompt(job, codexOutput);
  const args = [
    "-p",
    "--permission-mode",
    "plan",
    "--output-format",
    "text",
    "--model",
    process.env.CLAUDE_REVIEW_MODEL ?? "sonnet",
    prompt
  ];
  const result = await runCommand("claude", args, Number(process.env.CLAUDE_TIMEOUT_MS ?? "1800000"), project.rootDir);
  if (result.code !== 0) {
    throw new Error(`Claude review failed with code ${result.code}: ${trimForDisplay(result.stderr || result.stdout, 1800)}`);
  }
  return redactSecrets(result.stdout || result.stderr || "Claude finished without output.");
}

async function buildCodexPrompt(job: GoalJob): Promise<string> {
  const project = getProjectDefinition(job.projectKey);
  const snapshot = await loadProjectSnapshot(job.projectKey);
  return [
    `You are running from Telegram for Roman. Execute this goal in ${project.label}.`,
    "",
    "Hard safety gates:",
    project.safetyNote,
    "Do not send emails, mutate campaigns, spend money, create Stripe checkout/payment actions, delete production data, or deploy production without explicit Roman approval.",
    "Do not print secrets. Redact credentials in all output.",
    "",
    "Completion standard:",
    "Implement or investigate as deeply as the local repo allows. Run relevant tests/checks. If blocked, continue every non-blocked part and end with exact resume commands.",
    "",
    "Goal:",
    job.goal,
    "",
    "Context snapshot:",
    "```md",
    snapshot,
    "```"
  ].join("\n");
}

function buildClaudeReviewPrompt(job: GoalJob, codexOutput: string): string {
  return [
    "Review the completed Codex run below as Claude Code.",
    "Prioritize bugs, incomplete implementation, unsafe actions, missing tests, and exact next changes.",
    "Return one of: PASS, REQUEST_CHANGES, or NEEDS_ROMAN, followed by concise findings.",
    "",
    `Job: ${job.id}`,
    `Project: ${job.projectKey}`,
    "Original goal:",
    job.goal,
    "",
    "Codex output:",
    codexOutput
  ].join("\n");
}

export function runCommand(command: string, args: string[], timeoutMs: number, cwd = process.cwd(), input?: string): Promise<CommandResult> {
  return new Promise((resolve) => {
    const child = spawn(command, args, {
      cwd,
      env: process.env,
      stdio: [input === undefined ? "ignore" : "pipe", "pipe", "pipe"]
    });
    let stdout = "";
    let stderr = "";
    const timer = setTimeout(() => {
      child.kill("SIGTERM");
      stderr += `\nCommand timed out after ${timeoutMs}ms.`;
    }, timeoutMs);

    child.stdout?.on("data", (chunk) => {
      stdout += chunk.toString();
    });
    child.stderr?.on("data", (chunk) => {
      stderr += chunk.toString();
    });
    if (input !== undefined) {
      child.stdin?.write(input);
      child.stdin?.end();
    }
    child.on("close", (code) => {
      clearTimeout(timer);
      resolve({ code, stdout: redactSecrets(stdout), stderr: redactSecrets(stderr) });
    });
    child.on("error", (error) => {
      clearTimeout(timer);
      resolve({ code: 1, stdout, stderr: redactSecrets(error.message) });
    });
  });
}
