import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import type { ProjectKey } from "@/src/types/runner";

export type ProjectDefinition = {
  key: ProjectKey;
  label: string;
  rootDir: string;
  snapshotFile: string;
  localSourcePaths: string[];
  safetyNote: string;
  aliases?: string[];
};

type ProjectConfig = {
  defaultProjectKey?: ProjectKey;
  projects: ProjectDefinition[];
};

let cachedConfig: ProjectConfig | undefined;

export function getProjectDefinitions(): ProjectDefinition[] {
  return loadProjectConfig().projects;
}

export function getDefaultProjectKey(): ProjectKey {
  const config = loadProjectConfig();
  return config.defaultProjectKey ?? config.projects[0]?.key ?? "example";
}

export function getProjectDefinition(projectKey: ProjectKey): ProjectDefinition {
  const project = getProjectDefinitions().find((definition) => definition.key === projectKey);
  if (!project) {
    throw new Error(`Unknown project "${projectKey}". Run /projects for configured project keys.`);
  }
  return project;
}

export function resolveProjectAlias(input: string): ProjectKey | undefined {
  const normalized = normalizeAlias(input);
  for (const project of getProjectDefinitions()) {
    const aliases = [project.key, project.label, ...(project.aliases ?? [])].map(normalizeAlias);
    if (aliases.includes(normalized)) {
      return project.key;
    }
  }
  return undefined;
}

export function listProjectSummaries(): string {
  return getProjectDefinitions()
    .map((project) => `/${project.key} - ${project.label}: ${project.safetyNote}`)
    .join("\n");
}

export async function loadProjectSnapshot(projectKey: ProjectKey): Promise<string> {
  const definition = getProjectDefinition(projectKey);
  const snapshotFile = path.join(process.cwd(), "context-snapshots", definition.snapshotFile);
  return fsp.readFile(snapshotFile, "utf8");
}

function loadProjectConfig(): ProjectConfig {
  if (cachedConfig) {
    return cachedConfig;
  }

  const configPath = resolveConfigPath();
  const raw = fs.readFileSync(configPath, "utf8");
  const parsed = JSON.parse(raw) as ProjectConfig;
  if (!Array.isArray(parsed.projects) || parsed.projects.length === 0) {
    throw new Error(`Project config ${configPath} must define at least one project.`);
  }
  cachedConfig = parsed;
  return cachedConfig;
}

function resolveConfigPath(): string {
  const explicit = process.env.PROJECT_CONFIG_PATH;
  if (explicit) {
    return path.resolve(process.cwd(), explicit);
  }

  const local = path.resolve(process.cwd(), "projects.local.json");
  if (fs.existsSync(local)) {
    return local;
  }

  return path.resolve(process.cwd(), "projects.example.json");
}

function normalizeAlias(input: string): string {
  return input.toLowerCase().replace(/[^a-z0-9]/g, "");
}
