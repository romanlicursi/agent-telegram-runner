# I Built a Tiny Telegram Bell for My Coding Agents

The bigger idea was fun.

Telegram as a remote control. A queue. A Mac worker. Codex building. Claude Code reviewing. Maybe Hermes eventually orchestrating everything.

But the thing I actually wanted every day was smaller.

I wanted my phone to tell me when the agents were done.

That is it.

When I start a long Codex `/goal`, I do not want to keep checking the terminal. When Claude Code is working through a review or a fix, I do not want to babysit the tab. If the run finishes in two hours, great. If it finishes in two minutes by accident, I especially want to know.

So I reduced the project to a tiny hook:

Codex or Claude Code run -> local completion hook -> secret redaction -> Telegram message.

No board.

No custom Jira.

No cloud fallback.

No pretending my Mac can execute local CLIs while asleep.

Just a bell.

The notifier sends a Telegram message when:

- Codex finishes a turn or goal
- Claude Code stops normally
- Claude Code fails
- Claude Code needs input or permission

There is no duration threshold. Every finish pings me, because an unexpectedly short finish is often more important than a long one.

A normal message looks like:

`Codex finished`

`Project: cauhec-automation`

`Status: done`

`Duration: 8m 12s`

`Final:`

`Completed validation and wrote completion audit.`

The code is intentionally boring.

It is a local Node script at `~/.local/bin/agent-finished-notify`.

Codex calls it through the existing `notify` setting in `~/.codex/config.toml`.

Claude Code calls it through global hooks in `~/.claude/settings.json`: `Stop`, `StopFailure`, and `Notification`.

The script reads Telegram credentials from a private env file, redacts obvious secret patterns, sends a concise message, and exits cleanly even if Telegram is down. Hook commands should never break the agent that called them.

The important design choice was not to make Telegram the orchestrator.

I still start work where the work belongs:

Codex for `/goal` runs.

Claude Code for review, planning, and code sessions.

Telegram is just the ambient signal that the work changed state.

That turns out to be enough.

The real pain was not "I need to run agents from my phone."

The real pain was "I started something valuable, walked away, and now I do not know whether it finished, failed, or is waiting for me."

This fixes that.

The repo is public here:

https://github.com/romanlicursi/agent-telegram-runner

The name still has some history in it. The first prototype explored a fuller Telegram runner. The useful daily piece is now the notifier: a small completion bell for local coding agents.
