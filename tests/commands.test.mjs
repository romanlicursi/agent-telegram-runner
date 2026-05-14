import assert from "node:assert/strict";
import test from "node:test";

process.env.PROJECT_CONFIG_PATH = "projects.example.json";

const { parseTelegramCommand, helpText } = await import("../src/telegram/commands.ts");

test("parses goal with default project", () => {
  const parsed = parseTelegramCommand("/goal Build the daily summary");
  assert.equal(parsed.command, "goal");
  assert.equal(parsed.projectKey, "example");
  assert.equal(parsed.goal, "Build the daily summary");
  assert.equal(parsed.review, false);
});

test("parses project alias and review flag", () => {
  const parsed = parseTelegramCommand("/goal demo --review Draft a safe update");
  assert.equal(parsed.command, "goal");
  assert.equal(parsed.projectKey, "example");
  assert.equal(parsed.goal, "Draft a safe update");
  assert.equal(parsed.review, true);
});

test("parses bot-suffixed help command", () => {
  const parsed = parseTelegramCommand("/help_agentbot");
  assert.equal(parsed.command, "unknown");

  const suffixed = parseTelegramCommand("/help@agentbot");
  assert.equal(suffixed.command, "help");
});

test("parses status run id", () => {
  const parsed = parseTelegramCommand("/status run_123");
  assert.deepEqual(parsed, { command: "status", runId: "run_123" });
});

test("parses local worker commands", () => {
  assert.deepEqual(parseTelegramCommand("/logs goal_123"), { command: "logs", runId: "goal_123" });
  assert.deepEqual(parseTelegramCommand("/cancel goal_123"), { command: "cancel", runId: "goal_123" });
  assert.deepEqual(parseTelegramCommand("/workers"), { command: "workers" });
  assert.deepEqual(parseTelegramCommand("/whoami"), { command: "whoami" });
});

test("help text includes required commands", () => {
  const text = helpText();
  assert.match(text, /\/goal/);
  assert.match(text, /\/status/);
  assert.match(text, /\/logs/);
  assert.match(text, /\/cancel/);
  assert.match(text, /\/workers/);
  assert.match(text, /\/whoami/);
  assert.match(text, /\/projects/);
  assert.match(text, /\/help/);
});
