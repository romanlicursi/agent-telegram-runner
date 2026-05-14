import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import { redactSecrets } from "../src/agent/redaction.ts";
import { classifyGoalSafety } from "../src/local/safety.ts";

test("redacts common secret shapes", () => {
  const input = "ANTHROPIC_API_KEY=sk-ant-test SECRET_TOKEN=abc123 password: hunter2";
  const output = redactSecrets(input);
  assert.doesNotMatch(output, /sk-ant-test/);
  assert.doesNotMatch(output, /abc123/);
  assert.doesNotMatch(output, /hunter2/);
  assert.match(output, /\[REDACTED\]/);
});

test("package keeps explicit v1 exclusions out of dependencies", () => {
  const pkg = JSON.parse(fs.readFileSync(new URL("../package.json", import.meta.url), "utf8"));
  const deps = { ...pkg.dependencies, ...pkg.devDependencies };
  assert.equal(deps.sqlite3, undefined);
  assert.equal(deps["better-sqlite3"], undefined);
});

test("readme records non-mutation requirements", () => {
  const doc = fs.readFileSync(new URL("../README.md", import.meta.url), "utf8");
  assert.match(doc, /The runner blocks obvious email sends/);
  assert.match(doc, /Context snapshots are generated/);
});

test("safety classifier blocks dangerous goals", () => {
  assert.equal(classifyGoalSafety("send the email campaign").allowed, false);
  assert.equal(classifyGoalSafety("deploy this to production").allowed, false);
  assert.equal(classifyGoalSafety("create a Stripe checkout").allowed, false);
  assert.equal(classifyGoalSafety("write tests for the command parser").allowed, true);
});
