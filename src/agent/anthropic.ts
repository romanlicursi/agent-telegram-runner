import Anthropic from "@anthropic-ai/sdk";
import { getProjectDefinition, loadProjectSnapshot } from "@/src/context/projects";
import { buildGoalSystemPrompt, buildGoalUserPrompt, buildReviewPrompt } from "@/src/agent/prompts";
import { redactSecrets } from "@/src/agent/redaction";
import type { AnthropicGoalResult, GoalRunPayload } from "@/src/types/runner";

export async function runAnthropicGoal(payload: GoalRunPayload): Promise<AnthropicGoalResult> {
  const client = new Anthropic({
    apiKey: process.env.ANTHROPIC_API_KEY,
    maxRetries: 2
  });
  const project = getProjectDefinition(payload.projectKey);
  const snapshot = await loadProjectSnapshot(payload.projectKey);
  const model = process.env.ANTHROPIC_MODEL ?? "claude-sonnet-4-5-20250929";
  const maxTokens = Number(process.env.ANTHROPIC_MAX_TOKENS ?? "1800");

  const message = await client.messages.create({
    model,
    max_tokens: maxTokens,
    system: buildGoalSystemPrompt(project),
    messages: [{ role: "user", content: buildGoalUserPrompt(payload.goal, snapshot) }]
  });

  const summary = redactSecrets(extractText(message.content));
  const result: AnthropicGoalResult = {
    summary,
    nextActions: extractSectionLines(summary, "next"),
    risks: extractSectionLines(summary, "risk")
  };

  if (payload.review) {
    const review = await client.messages.create({
      model,
      max_tokens: Math.min(1000, maxTokens),
      system: "You are a strict reviewer for a safe cloud-only Telegram goal runner.",
      messages: [{ role: "user", content: buildReviewPrompt(payload.goal, summary) }]
    });
    result.review = redactSecrets(extractText(review.content));
  }

  return result;
}

function extractText(content: Anthropic.Message["content"]): string {
  return content
    .filter((block): block is Anthropic.TextBlock => block.type === "text")
    .map((block) => block.text)
    .join("\n\n")
    .trim();
}

function extractSectionLines(text: string, sectionName: string): string[] {
  const lines = text.split(/\r?\n/);
  const matched = lines.filter((line) => line.toLowerCase().includes(sectionName));
  return matched.slice(0, 5);
}
