# A Text Message When My Coding Agent Is Done

Here is the small problem I actually wanted to solve.

I start a coding agent from my Mac. Then I walk away.

Sometimes it works for an hour. Sometimes it finishes in two minutes. Sometimes it stops because it needs permission, hits an error, or asks me a question.

If I am not staring at the terminal, I miss that moment.

That is annoying, but it is also expensive. A "quick check later" turns into ten tiny context switches. I keep opening the laptop to see whether the agent is still working, done, blocked, or quietly waiting for me.

So I built a tiny notifier.

It sends me a Telegram message when Codex or Claude Code finishes.

That is the whole thing.

For context, Codex and Claude Code are coding agents I run locally from my Mac. I use them for tasks like fixing bugs, editing docs, reviewing changes, or running longer `/goal` prompts. They are useful, but they mostly live in the terminal. The terminal is not where I want to babysit work from.

The notifier is intentionally small:

Codex or Claude Code changes state -> my Mac runs a local hook -> the hook removes anything that looks like a secret -> Telegram sends me a message.

There is no dashboard.

There is no queue.

There is no custom project management system.

There is no claim that my Mac can keep coding while asleep.

It is just a bell.

The message is simple:

"Codex finished. Project: cauhec-automation. Status: done. Final: Completed validation and wrote the audit."

Or:

"Claude Code needs you. Project: web-agency. Reason: waiting for permission."

That is enough information to decide whether I should open the laptop, ignore it, or start the next thing.

One important detail: I do not use a time threshold.

At first I thought I should only get notified for long runs. But the short runs matter too. If I start something that should take an hour and it ends in two minutes, I want to know immediately. That usually means it got blocked, misunderstood the task, or finished too shallowly.

So every finish sends a ping.

The implementation is boring in the best way.

Codex already has a `notify` setting. I point it at a local script.

Claude Code has hooks for events like `Stop`, `StopFailure`, and `Notification`. I point those at the same script.

The script reads my Telegram bot token from a private env file, builds a short message, redacts common secret patterns, and sends it to my Telegram chat.

If Telegram is down, the script logs the error locally and exits cleanly. The notification system should never break the coding agent that called it.

This is not the grand "run all coding work from your phone" idea.

That idea is interesting, but it is bigger than what I need every day.

What I need every day is simpler:

Tell me when the work changed state.

Tell me when it finished.

Tell me when it failed.

Tell me when it needs me.

That tiny loop already makes the agents easier to trust, because I do not have to keep checking on them.

The repo is here:

https://github.com/romanlicursi/agent-telegram-runner

The name still carries the first prototype, which explored a larger Telegram runner. The useful piece now is the notifier: a small text message when local coding agents are done.
