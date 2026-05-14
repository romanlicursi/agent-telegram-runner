export default function Home() {
  return (
    <main style={{ fontFamily: "system-ui, sans-serif", padding: 32, maxWidth: 760 }}>
      <h1>Agent Telegram Runner</h1>
      <p>
        Lean v1 webhook service for routing Telegram goals into Trigger.dev cloud
        tasks backed by Anthropic API calls and local read-only project snapshots.
      </p>
    </main>
  );
}
