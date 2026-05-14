declare module "@trigger.dev/sdk" {
  export type TriggerHandle = {
    id: string;
  };

  export type TaskDefinition<TPayload = unknown, TResult = unknown> = {
    id: string;
    run: (payload: TPayload) => Promise<TResult> | TResult;
  };

  export function defineConfig(config: Record<string, unknown>): Record<string, unknown>;

  export function task<TPayload, TResult>(definition: TaskDefinition<TPayload, TResult>): TaskDefinition<TPayload, TResult>;

  export const tasks: {
    trigger<TTask>(
      id: string,
      payload: TTask extends TaskDefinition<infer TPayload, unknown> ? TPayload : unknown,
      options?: Record<string, unknown>
    ): Promise<TriggerHandle>;
  };

  export const runs: {
    retrieve(runId: string): Promise<{
      id: string;
      status: string;
      taskIdentifier?: string;
      createdAt?: string;
    }>;
  };
}
