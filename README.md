# Agent Telegram Runner

Phone-first coding orchestration for a single developer.

Write-up: [I Built a Little Machine That Lets Me Ship from My Phone](https://medium.com/@romanlicursi/i-built-a-little-machine-that-lets-me-ship-from-my-phone-bbadbcdd8703)

It supports two paths:

- Local Mac mode: Telegram -> Mac polling worker -> Codex CLI -> Claude Code review -> Telegram result.
- Cloud-safe mode: Telegram -> Vercel webhook -> Trigger.dev -> Anthropic API -> Telegram result.

The local path is the main event. It lets you text a goal from your phone, have your Mac claim the job, run local coding agents in the real repo, and send the result back to Telegram.

## Commands

- `/goal [project] [--review] <goal text>` queues goal work.
- `/status [job-id|trigger-run-id]` checks a local job or Trigger.dev run.
- `/logs <job-id>` returns recent local job logs.
- `/cancel <job-id>` cancels a queued local job.
- `/workers` shows local worker heartbeats.
- `/whoami` returns your Telegram chat/user identifiers for setup.
- `/projects` lists configured projects.
- `/help` shows command syntax.

## Safety Model

- Secrets live in `.env.local`, Vercel, and Trigger.dev, never in git.
- Project context is configured in `projects.local.json`, which is gitignored.
- Context snapshots are generated into `context-snapshots/`, which is also gitignored except for `.gitkeep`.
- The local worker applies safety gates before running Codex.
- The runner blocks obvious email sends, campaign launches, payment actions, destructive data changes, and production deploys unless you explicitly approve them.

## Project Config

Copy the example config and point it at your own repos:

```bash
cp projects.example.json projects.local.json
```

Each project defines:

- `key`: the name you text in Telegram.
- `rootDir`: the repo where Codex and Claude Code should run.
- `localSourcePaths`: read-only context files to snapshot.
- `safetyNote`: project-specific rules injected into every local goal.

Then generate safe snapshots:

```bash
npm run sync-context
```

Review the generated files before using cloud mode.

## Local Setup

```bash
npm install
cp .env.example .env.local
npm run sync-context
npm test
npm run typecheck
npm run smoke:local-full
```

Fill `.env.local` with:

```text
TELEGRAM_BOT_TOKEN=
TELEGRAM_ALLOWED_CHAT_ID=
LOCAL_WORKER_SECRET=
ANTHROPIC_API_KEY=
TRIGGER_SECRET_KEY=
TRIGGER_PROJECT_REF=
APP_BASE_URL=
```

## Local Mac Worker

For the simplest phone-to-Mac path, do not use a tunnel. Let the Mac poll Telegram directly:

```bash
npm run preflight
caffeinate -dimsu
```

If the bot has a webhook set for Vercel, remove it before direct polling:

```bash
curl -X POST "https://api.telegram.org/bot$TELEGRAM_BOT_TOKEN/deleteWebhook"
```

In a second terminal:

```bash
npm run worker
```

Now text the bot:

```text
/projects
/goal example --review Build the thing
/status
/workers
/logs <job-id>
```

## Cloud Deploy

Vercel hosts the Next.js webhook at `/api/telegram`. Trigger.dev runs the cloud-safe Anthropic task.

```bash
vercel link
vercel env add TELEGRAM_BOT_TOKEN production
vercel env add TELEGRAM_WEBHOOK_SECRET production
vercel env add TELEGRAM_ALLOWED_CHAT_ID production
vercel env add TRIGGER_SECRET_KEY production
vercel env add TRIGGER_PROJECT_REF production
vercel env add ANTHROPIC_API_KEY production
vercel env add ANTHROPIC_MODEL production
vercel deploy --prod
npm run trigger:deploy
```

Then set the Telegram webhook:

```bash
curl -X POST "https://api.telegram.org/bot$TELEGRAM_BOT_TOKEN/setWebhook" \
  -H "content-type: application/json" \
  -d "{\"url\":\"$APP_BASE_URL/api/telegram\",\"secret_token\":\"$TELEGRAM_WEBHOOK_SECRET\",\"allowed_updates\":[\"message\",\"edited_message\"]}"
```

Webhook mode and direct polling mode are mutually exclusive in Telegram. Use webhook mode for Vercel/Trigger and `deleteWebhook` before `npm run worker`.
