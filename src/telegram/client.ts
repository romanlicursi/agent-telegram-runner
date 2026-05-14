import type { TelegramSendMessageOptions, TelegramUpdate } from "@/src/types/telegram";

const telegramApiBase = "https://api.telegram.org";

export async function sendTelegramMessage(options: TelegramSendMessageOptions): Promise<void> {
  if (process.env.AGENT_RUNNER_DRY_RUN === "true") {
    console.log(`[telegram dry-run] ${options.chatId}: ${truncateTelegramText(options.text)}`);
    return;
  }

  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) {
    throw new Error("TELEGRAM_BOT_TOKEN is not configured");
  }

  const response = await fetch(`${telegramApiBase}/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      chat_id: options.chatId,
      text: truncateTelegramText(options.text),
      parse_mode: options.parseMode,
      reply_to_message_id: options.replyToMessageId,
      disable_web_page_preview: true
    })
  });

  if (!response.ok) {
    throw new Error(`Telegram sendMessage failed with status ${response.status}`);
  }
}

export async function getTelegramUpdates(options: { offset?: number; timeoutSeconds?: number } = {}): Promise<TelegramUpdate[]> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) {
    throw new Error("TELEGRAM_BOT_TOKEN is not configured");
  }

  const params = new URLSearchParams({
    timeout: String(options.timeoutSeconds ?? 25),
    allowed_updates: JSON.stringify(["message", "edited_message"])
  });
  if (options.offset !== undefined) {
    params.set("offset", String(options.offset));
  }

  const response = await fetch(`${telegramApiBase}/bot${token}/getUpdates?${params.toString()}`);
  if (!response.ok) {
    throw new Error(`Telegram getUpdates failed with status ${response.status}`);
  }
  const body = (await response.json()) as { ok: boolean; result?: TelegramUpdate[]; description?: string };
  if (!body.ok) {
    throw new Error(`Telegram getUpdates failed: ${body.description ?? "unknown error"}`);
  }
  return body.result ?? [];
}

export function truncateTelegramText(text: string, limit = 3900): string {
  if (text.length <= limit) {
    return text;
  }
  return `${text.slice(0, limit - 40).trimEnd()}\n\n[truncated for Telegram]`;
}

export function verifyTelegramSecret(headers: Headers): boolean {
  const expected = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (!expected) {
    return true;
  }
  return headers.get("x-telegram-bot-api-secret-token") === expected;
}

export function isAllowedChat(chatId: number | string): boolean {
  const allowed = process.env.TELEGRAM_ALLOWED_CHAT_ID;
  if (!allowed) {
    return true;
  }
  return String(chatId) === allowed;
}
