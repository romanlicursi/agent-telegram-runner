import { task } from "@trigger.dev/sdk";
import { runAnthropicGoal } from "@/src/agent/anthropic";
import { sendTelegramMessage } from "@/src/telegram/client";
import type { GoalRunPayload } from "@/src/types/runner";

export const goalRunnerTask = task({
  id: "agent-goal-runner",
  run: async (payload: GoalRunPayload) => {
    await sendTelegramMessage({
      chatId: payload.chatId,
      replyToMessageId: payload.messageId,
      text: `Started cloud goal for ${payload.projectKey}.`
    });

    try {
      const result = await runAnthropicGoal(payload);
      await sendTelegramMessage({
        chatId: payload.chatId,
        replyToMessageId: payload.messageId,
        text: formatGoalResult(result.summary, result.review)
      });
      return result;
    } catch (error) {
      await sendTelegramMessage({
        chatId: payload.chatId,
        replyToMessageId: payload.messageId,
        text: `Goal failed safely: ${error instanceof Error ? error.message : "unknown error"}`
      });
      throw error;
    }
  }
});

function formatGoalResult(summary: string, review?: string): string {
  if (!review) {
    return summary;
  }
  return `${summary}\n\nReview:\n${review}`;
}
