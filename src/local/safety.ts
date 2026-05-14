export type SafetyClassification = {
  allowed: boolean;
  reason?: string;
};

const blockedPatterns: Array<{ pattern: RegExp; reason: string }> = [
  { pattern: /\b(send|blast|launch|unpause|enable)\b.*\b(email|campaign|outreach|sequence)\b/i, reason: "campaign or email send requires Roman approval" },
  { pattern: /\b(stripe|checkout|payment|charge|refund|subscription)\b.*\b(create|send|issue|start|cancel|refund)\b/i, reason: "payment or Stripe mutation requires Roman approval" },
  { pattern: /\b(create|send|issue|start|cancel|refund)\b.*\b(stripe|checkout|payment|charge|refund|subscription)\b/i, reason: "payment or Stripe mutation requires Roman approval" },
  { pattern: /\b(deploy|release|publish)\b.*\b(prod|production|live)\b/i, reason: "production deploy requires Roman approval" },
  { pattern: /\b(spend|buy|purchase|enrich|verify credits?)\b/i, reason: "spend or credit usage requires Roman approval" },
  { pattern: /\b(delete|drop|truncate|destroy)\b.*\b(database|table|bucket|lead|customer|campaign)\b/i, reason: "destructive data mutation requires Roman approval" }
];

export function classifyGoalSafety(goal: string): SafetyClassification {
  for (const item of blockedPatterns) {
    if (item.pattern.test(goal)) {
      return { allowed: false, reason: item.reason };
    }
  }
  return { allowed: true };
}
