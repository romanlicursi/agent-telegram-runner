import { runs } from "@trigger.dev/sdk";

export async function getRunStatusText(runId: string): Promise<string> {
  const run = await runs.retrieve(runId);
  return [
    `Run: ${run.id}`,
    `Status: ${run.status}`,
    run.taskIdentifier ? `Task: ${run.taskIdentifier}` : undefined,
    run.createdAt ? `Created: ${run.createdAt}` : undefined
  ]
    .filter(Boolean)
    .join("\n");
}
