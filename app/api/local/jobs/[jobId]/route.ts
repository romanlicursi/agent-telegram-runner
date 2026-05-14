import { NextResponse } from "next/server";
import { appendGoalJobLog, getGoalJob, updateGoalJob } from "@/src/jobs/store";
import type { UpdateGoalJobInput } from "@/src/jobs/store";

export const runtime = "nodejs";

type Params = {
  params: Promise<{ jobId: string }>;
};

export async function GET(_req: Request, { params }: Params) {
  const { jobId } = await params;
  const job = await getGoalJob(jobId);
  if (!job) {
    return NextResponse.json({ ok: false }, { status: 404 });
  }
  return NextResponse.json({ ok: true, job });
}

export async function PATCH(req: Request, { params }: Params) {
  if (!verifyWorkerSecret(req)) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  const { jobId } = await params;
  const body = (await req.json()) as UpdateGoalJobInput & { log?: string };
  const { log, ...patch } = body;
  if (log) {
    await appendGoalJobLog(jobId, log);
  }
  const job = await updateGoalJob(jobId, patch, log);
  return NextResponse.json({ ok: true, job });
}

function verifyWorkerSecret(req: Request): boolean {
  const expected = process.env.LOCAL_WORKER_SECRET;
  if (!expected) {
    return true;
  }
  return req.headers.get("x-worker-secret") === expected;
}
