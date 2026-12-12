import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { runRetentionTriggers } from "@/lib/retention-notifications";
import type { AutomationTriggerType } from "@/models/NotificationAutomationLog";

export const dynamic = "force-dynamic";

async function isAuthorized(req: Request): Promise<{ ok: boolean; source: "cron" | "manual" }> {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = req.headers.get("authorization");

  if (cronSecret && authHeader === `Bearer ${cronSecret}`) {
    return { ok: true, source: "cron" };
  }

  const session = await getServerSession(authOptions);
  const adminEmail = process.env.ADMIN_EMAIL || "tusharkantanayak713@gmail.com";
  if (session?.user?.email === adminEmail) {
    return { ok: true, source: "manual" };
  }

  return { ok: false, source: "cron" };
}

export async function GET(req: Request) {
  const auth = await isAuthorized(req);
  if (!auth.ok) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const typeParam = searchParams.get("type");
    const triggerTypes: AutomationTriggerType[] | undefined =
      typeParam === "streak_at_risk" || typeParam === "winback_7d"
        ? [typeParam]
        : undefined;

    const results = await runRetentionTriggers({
      source: auth.source,
      triggerTypes,
    });

    return NextResponse.json({ success: true, results });
  } catch (error: unknown) {
    console.error("Retention cron error:", error);
    const message = error instanceof Error ? error.message : "Failed to run retention triggers";
    return NextResponse.json(
      { error: message },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  const auth = await isAuthorized(req);
  if (!auth.ok) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const typeParam = body?.type;
    const triggerTypes: AutomationTriggerType[] | undefined =
      typeParam === "streak_at_risk" || typeParam === "winback_7d"
        ? [typeParam]
        : undefined;

    const results = await runRetentionTriggers({
      source: auth.source,
      triggerTypes,
    });

    return NextResponse.json({ success: true, results });
  } catch (error: unknown) {
    console.error("Retention trigger error:", error);
    const message = error instanceof Error ? error.message : "Failed to run retention triggers";
    return NextResponse.json(
      { error: message },
      { status: 500 }
    );
  }
}
