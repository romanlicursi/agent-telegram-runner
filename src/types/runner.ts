export type ProjectKey = string;

export type GoalCommand = {
  command: "goal";
  projectKey: ProjectKey;
  goal: string;
  review: boolean;
};

export type StatusCommand = {
  command: "status";
  runId?: string;
};

export type LogsCommand = {
  command: "logs";
  runId?: string;
};

export type CancelCommand = {
  command: "cancel";
  runId?: string;
};

export type StaticCommand = {
  command: "help" | "projects" | "workers" | "whoami";
};

export type UnknownCommand = {
  command: "unknown";
  reason: string;
};

export type ParsedCommand = GoalCommand | StatusCommand | LogsCommand | CancelCommand | StaticCommand | UnknownCommand;

export type GoalRunPayload = {
  chatId: number | string;
  messageId?: number;
  projectKey: ProjectKey;
  goal: string;
  review: boolean;
  requestedBy?: string;
};

export type AnthropicGoalResult = {
  summary: string;
  nextActions: string[];
  risks: string[];
  review?: string;
};

export type GoalJobStatus = "queued" | "building" | "reviewing" | "needs_roman" | "done" | "failed" | "cancelled";

export type GoalJobSource = "telegram-webhook" | "telegram-polling" | "local-api" | "smoke";

export type GoalJobLog = {
  at: string;
  message: string;
};

export type GoalJob = {
  id: string;
  chatId: number | string;
  messageId?: number;
  projectKey: ProjectKey;
  goal: string;
  review: boolean;
  requestedBy?: string;
  source: GoalJobSource;
  status: GoalJobStatus;
  createdAt: string;
  updatedAt: string;
  claimedAt?: string;
  completedAt?: string;
  workerId?: string;
  codexOutput?: string;
  reviewOutput?: string;
  error?: string;
  logs: GoalJobLog[];
};

export type WorkerHeartbeat = {
  workerId: string;
  mode: "telegram-polling" | "api-polling" | "smoke";
  status: "online" | "offline";
  startedAt: string;
  lastSeenAt: string;
  currentJobId?: string;
  detail?: string;
};
