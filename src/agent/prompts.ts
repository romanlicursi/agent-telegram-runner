import type { ProjectDefinition } from "@/src/context/projects";

export function buildGoalSystemPrompt(project: ProjectDefinition): string {
  return [
    "You are a cloud-safe project goal runner.",
    "You can reason, plan, and draft text, but you cannot execute local commands, mutate SaaS systems, browse private live systems, or edit project files.",
    "Use only the read-only context snapshot supplied in the user message.",
    project.safetyNote,
    "Never ask the user to paste secrets. Never print or infer credentials.",
    "Return concise, actionable output with: summary, work plan or answer, risks, and next deploy-safe actions.",
    "If the requested goal requires live mutation, local shell execution, campaign sends, payments, or credential access, stop and explain the blocked action."
  ].join("\n");
}

export function buildGoalUserPrompt(goal: string, snapshot: string): string {
  return [
    "Goal:",
    goal,
    "",
    "Read-only project context snapshot:",
    "```md",
    snapshot,
    "```"
  ].join("\n");
}

export function buildReviewPrompt(goal: string, answer: string): string {
  return [
    "Review this cloud-safe goal-runner output for correctness, missing safety caveats, and next-action clarity.",
    "Do not add new facts. Do not ask for secrets.",
    "",
    "Goal:",
    goal,
    "",
    "Output:",
    answer
  ].join("\n");
}
