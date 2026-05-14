# Agent Telegram Notifier

Telegram pings for local Codex and Claude Code runs.

Write-up: [A Text Message When My Coding Agent Is Done](https://medium.com/@romanlicursi/i-built-a-little-machine-that-lets-me-ship-from-my-phone-bbadbcdd8703)

This is a small local notifier for a common coding-agent problem: you start Codex or Claude Code, walk away, and then keep checking the terminal to see whether it finished, failed, or needs permission.

Instead, this sends a Telegram message when the run changes state.

```text
Codex /goal or Claude Code run
  -> local hook fires
  -> notifier redacts secrets
  -> Telegram ping
```

No queue. No board. No orchestration required. It does not start work from your phone; it tells you when local work needs attention.

## What It Does

- Sends Telegram when Codex finishes a turn or `/goal`.
- Sends Telegram when Claude Code finishes, fails, or needs input.
- Notifies every time, with no duration threshold.
- Includes agent, project folder, status, optional duration, and a short final summary or output tail.
- Redacts common secret patterns before sending.
- Preserves Codex's existing desktop notification by forwarding to the original Codex notifier.

Example:

```text
Claude Code finished
Project: cauhec-automation
Status: done
Duration: 8m 12s

Final:
Completed validation and wrote completion audit.
```

This is useful even for short runs. If something that should take an hour finishes in two minutes, that is usually exactly when you want a ping.

## Install

Copy the notifier somewhere on your PATH:

```bash
mkdir -p ~/.local/bin
cp scripts/agent-finished-notify ~/.local/bin/agent-finished-notify
chmod +x ~/.local/bin/agent-finished-notify
```

Create a private env file:

```bash
mkdir -p ~/.config/agent-notify
cat > ~/.config/agent-notify/env <<'EOF'
TELEGRAM_BOT_TOKEN=
TELEGRAM_ALLOWED_CHAT_ID=
EOF
```

You can also point the notifier at another env file:

```bash
export AGENT_NOTIFY_ENV_FILE=/path/to/.env.local
```

## Codex Hook

In `~/.codex/config.toml`, set:

```toml
notify = ["/Users/YOU/.local/bin/agent-finished-notify", "codex", "turn-ended"]
```

If you want to keep an existing Codex desktop notifier, set:

```bash
export AGENT_NOTIFY_CODEX_DESKTOP_NOTIFIER="/path/to/original/notifier"
```

The notifier will call that original binary after sending the Telegram ping.

## Claude Code Hooks

In `~/.claude/settings.json`, add:

```json
{
  "hooks": {
    "Stop": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "/Users/YOU/.local/bin/agent-finished-notify claude Stop",
            "async": true,
            "timeout": 30
          }
        ]
      }
    ],
    "StopFailure": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "/Users/YOU/.local/bin/agent-finished-notify claude StopFailure",
            "async": true,
            "timeout": 30
          }
        ]
      }
    ],
    "Notification": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "/Users/YOU/.local/bin/agent-finished-notify claude Notification",
            "async": true,
            "timeout": 30
          }
        ]
      }
    ]
  }
}
```

## Test

Dry run:

```bash
AGENT_NOTIFY_DRY_RUN=true ~/.local/bin/agent-finished-notify claude Stop <<'JSON'
{"cwd":"/tmp/example-project","duration_ms":492000,"summary":"Completed validation."}
JSON
```

Real Telegram smoke:

```bash
~/.local/bin/agent-finished-notify codex turn-ended <<'JSON'
{"cwd":"/tmp/example-project","summary":"Notifier smoke test."}
JSON
```

## Optional Runner

This repo also contains an experimental Telegram-to-local-worker runner from the first prototype. The daily-use feature is the notifier above. The runner code remains here as a reference for a larger system that can queue `/goal` work, poll Telegram, and hand jobs to local Codex/Claude workers.

The runner blocks obvious email sends, campaign launches, payment actions, destructive data changes, and production deploys unless you explicitly approve them.

Context snapshots are generated locally and kept out of git except for placeholder files.

For that older mode, see:

- `scripts/worker.mjs`
- `app/api/telegram/route.ts`
- `src/worker/local-worker.ts`
- `projects.example.json`

Secrets and private project config should stay in `.env.local`, `~/.config/agent-notify/env`, and `projects.local.json`, never in git.
