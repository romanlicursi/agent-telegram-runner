import type { ParsedCommand, ProjectKey } from "@/src/types/runner";
import { getDefaultProjectKey, getProjectDefinitions, resolveProjectAlias } from "../context/projects.ts";

export function parseTelegramCommand(text: string | undefined): ParsedCommand {
  const raw = (text ?? "").trim();
  if (!raw) {
    return { command: "unknown", reason: "Empty message. Send /help for commands." };
  }

  const [commandToken, ...rest] = raw.split(/\s+/);
  const command = normalizeCommand(commandToken);
  const body = raw.slice(commandToken.length).trim();

  if (command === "/help" || command === "/start") {
    return { command: "help" };
  }

  if (command === "/projects") {
    return { command: "projects" };
  }

  if (command === "/workers") {
    return { command: "workers" };
  }

  if (command === "/whoami") {
    return { command: "whoami" };
  }

  if (command === "/status") {
    return { command: "status", runId: rest[0] };
  }

  if (command === "/logs") {
    return { command: "logs", runId: rest[0] };
  }

  if (command === "/cancel") {
    return { command: "cancel", runId: rest[0] };
  }

  if (command === "/goal") {
    return parseGoalBody(body);
  }

  return { command: "unknown", reason: `Unsupported command "${commandToken}". Send /help for commands.` };
}

export function helpText(): string {
  return [
    "Agent Telegram Runner",
    "",
    "Commands:",
    `/goal [${getProjectDefinitions().map((project) => project.key).join("|")}] [--review] <goal text>`,
    "/status [job-id]",
    "/logs <job-id>",
    "/cancel <job-id>",
    "/workers",
    "/whoami",
    "/projects",
    "/help",
    "",
    `Default project: ${getDefaultProjectKey()}. Mac worker mode runs local Codex first, then Claude Code review when requested.`
  ].join("\n");
}

function normalizeCommand(commandToken: string): string {
  return commandToken.toLowerCase().replace(/@[\w_]+$/, "");
}

function parseGoalBody(body: string): ParsedCommand {
  if (!body) {
    return { command: "unknown", reason: "Missing goal text. Use /goal [project] [--review] <goal text>." };
  }

  const tokens = body.split(/\s+/);
  let projectKey: ProjectKey = getDefaultProjectKey();
  let review = envReviewDefault();
  const goalTokens: string[] = [];

  for (const token of tokens) {
    const lower = token.toLowerCase();
    if (lower === "--review") {
      review = true;
      continue;
    }
    if (lower === "--no-review") {
      review = false;
      continue;
    }
    const resolvedProject = goalTokens.length === 0 ? resolveProjectAlias(lower) : undefined;
    if (resolvedProject) {
      projectKey = resolvedProject;
      continue;
    }
    goalTokens.push(token);
  }

  const goal = goalTokens.join(" ").trim();
  if (!goal) {
    return { command: "unknown", reason: "Missing goal text after flags and project key." };
  }

  return { command: "goal", projectKey, review, goal };
}

function envReviewDefault(): boolean {
  return process.env.REVIEW_ENABLED_BY_DEFAULT === "true";
}
