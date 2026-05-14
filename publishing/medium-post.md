# I Built a Little Machine That Lets Me Ship from My Phone

I wanted one message to be enough.

Not one message to remind me to work later. Not one message to add another task to a board I would eventually ignore.

One message that actually starts the work.

So I built a small runner that connects Telegram to my Mac, Codex, Claude Code, and a durable queue.

The loop is simple:

Telegram command -> intake queue -> Mac worker -> Codex build -> Claude review -> Telegram result.

That is the whole magic trick.

The thing I care about is not that it uses Telegram. Telegram is just the remote control. The interesting part is that the system keeps the boundary between "cloud can coordinate" and "my Mac can actually work inside my repos."

Cloud is good at intake, notifications, dashboards, and fallback research.

My Mac is good at local repo context, authenticated CLIs, project files, and the real coding loop.

The first version tries not to be clever.

It has:

- a Telegram bot
- a Next.js route on Vercel
- a Trigger.dev cloud task
- a local polling worker
- a file-backed job store
- project context snapshots
- Codex CLI execution
- Claude Code review
- status, logs, cancel, and worker heartbeat commands

The best part is the local path.

I can text:

`/goal ridge-sites --review fix the thing I described in the README`

The Mac sees it, claims it, runs Codex in the target repo, hands the result to Claude Code for review, and sends me the outcome.

If it gets blocked, I can ask for logs from the same chat.

`/status`

`/workers`

`/logs goal_...`

That tiny interface matters. A lot of agent workflows fail because the only way to babysit them is to keep checking terminals. This moves the control surface to the place I already have with me.

I also had to make the boring safety decisions explicit.

The public repo does not include my private project context. It uses a `projects.example.json` file, while my real machine has a gitignored `projects.local.json`.

Context snapshots are generated locally and kept out of git.

Secrets stay in `.env.local`, Vercel, and Trigger.dev.

The local worker blocks obvious dangerous requests: sending campaigns, spending money, creating payment flows, deleting production data, or deploying production without explicit approval.

That is not glamorous, but it is the difference between a toy and something I can leave running while I sleep.

The overnight test was the real milestone.

Telegram was live.

Vercel was deployed.

Trigger.dev had the cloud task.

The Mac worker was polling.

`caffeinate` kept the laptop awake.

Codex and Claude Code were both logged in.

And the bot sent back: worker online.

There are still obvious next steps. Better worker supervision. A real board view. Smarter project routing. Maybe a Hermes layer once the core loop earns it.

But I am glad I did not start there.

The useful primitive is smaller:

Can I text a goal from my phone and have the right machine pick it up?

Now, yes.

The repo is public here:

https://github.com/romanlicursi/agent-telegram-runner

It is not trying to be a grand agent platform.

It is a small machine for removing the gap between having the thought and starting the work.
