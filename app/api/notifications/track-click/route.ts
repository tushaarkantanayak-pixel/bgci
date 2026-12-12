import { NextResponse } from "next/server";
import mongoose from "mongoose";
import dbConnect from "@/lib/mongodb";
import NotificationAutomationLog from "@/models/NotificationAutomationLog";

async function recordClick(logId: string, channel: "push" | "email") {
  if (!mongoose.Types.ObjectId.isValid(logId)) return;
  await dbConnect();
  const incField = channel === "email" ? "emailClicks" : "pushClicks";
  await NotificationAutomationLog.updateOne(
    { _id: logId },
    {
      $inc: { clicks: 1, [incField]: 1 },
      $set: { lastClickedAt: new Date() },
    }
  );
}

// Push notification click tracking (called by Service Worker)
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { logId, channel } = body || {};
    if (typeof logId === "string") {
      await recordClick(logId, channel === "email" ? "email" : "push");
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to track notification click:", error);
    return NextResponse.json({ success: false }, { status: 500 });
  }
}

// Email CTA click tracking + safe redirect
export async function GET(req: Request) {
  const { searchParams, origin } = new URL(req.url);
  const logId = searchParams.get("logId") || "";
  const channel = searchParams.get("channel") === "push" ? "push" : "email";
  const rawRedirect = searchParams.get("redirect") || "/";

  // Prevent open redirect: only allow local relative paths
  const safePath =
    rawRedirect.startsWith("/") && !rawRedirect.startsWith("//")
      ? rawRedirect
      : "/";

  try {
    if (logId) {
      await recordClick(logId, channel);
    }
  } catch (error) {
    console.error("Failed to track email click:", error);
  }

  return NextResponse.redirect(new URL(safePath, origin));
}
