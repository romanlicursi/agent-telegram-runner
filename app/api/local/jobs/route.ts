import { NextResponse } from "next/server";
import { claimNextGoalJob, createGoalJob, listGoalJobs } from "@/src/jobs/store";
import type { CreateGoalJobInput } from "@/src/jobs/store";

export const runtime = "nodejs";

export async function GET(req: Request) {
  if (!verifyWorkerSecret(req)) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  const url = new URL(req.url);
  const workerId = url.searchParams.get("workerId") ?? "api-worker";
  if (url.searchParams.get("claim") === "1") {
    const job = await claimNextGoalJob(workerId);
    return NextResponse.json({ ok: true, job });
  }
  return NextResponse.json({ ok: true, jobs: await listGoalJobs(25) });
}

export async function POST(req: Request) {
  if (!verifyWorkerSecret(req)) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  const body = (await req.json()) as CreateGoalJobInput;
  const job = await createGoalJob({ ...body, source: body.source ?? "local-api" });
  return NextResponse.json({ ok: true, job });
}

function verifyWorkerSecret(req: Request): boolean {
  const expected = process.env.LOCAL_WORKER_SECRET;
  if (!expected) {
    return true;
  }
  return req.headers.get("x-worker-secret") === expected;
}
