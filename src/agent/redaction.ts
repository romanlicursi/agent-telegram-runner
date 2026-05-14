const sensitivePatterns: Array<{ pattern: RegExp; replacement: string }> = [
  { pattern: /sk-ant-[A-Za-z0-9_-]+/g, replacement: "[REDACTED]" },
  { pattern: /xox[baprs]-[A-Za-z0-9-]+/g, replacement: "[REDACTED]" },
  { pattern: /gh[pousr]_[A-Za-z0-9_]+/g, replacement: "[REDACTED]" },
  {
    pattern: /((?:api|secret|token|key|password)[A-Z0-9_ -]*[:=]\s*)[^\s"'`]+/gi,
    replacement: "$1[REDACTED]"
  },
  {
    pattern: /([A-Z0-9_]*(?:API|SECRET|TOKEN|KEY|PASSWORD)[A-Z0-9_]*\s*=\s*)[^\s"'`]+/g,
    replacement: "$1[REDACTED]"
  }
];

export function redactSecrets(input: string): string {
  return sensitivePatterns.reduce((text, item) => text.replace(item.pattern, item.replacement), input);
}
