import fs from "node:fs";
import path from "node:path";

for (const fileName of [".env.local", ".env"]) {
  const file = path.resolve(process.cwd(), fileName);
  if (!fs.existsSync(file)) {
    continue;
  }

  const raw = fs.readFileSync(file, "utf8");
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) {
      continue;
    }
    const match = trimmed.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
    if (!match) {
      continue;
    }
    const [, key, value] = match;
    if (process.env[key] !== undefined) {
      continue;
    }
    process.env[key] = unquote(value.trim());
  }
}

function unquote(value) {
  if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
    return value.slice(1, -1);
  }
  return value;
}
