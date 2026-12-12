import { NextResponse } from "next/server";
import { resolveGuestId } from "@/lib/guest";

export const dynamic = "force-dynamic";

async function handleGuestSync(req: Request) {
  try {
    const guestId = await resolveGuestId(req, { createIfMissing: true });
    return NextResponse.json(
      { guestId },
      {
        headers: {
          "Cache-Control": "private, no-cache, no-store, must-revalidate",
        },
      }
    );
  } catch (error) {
    console.error("Error syncing guestId:", error);
    return NextResponse.json({ error: "Failed to sync guest session" }, { status: 500 });
  }
}

export async function GET(req: Request) {
  return handleGuestSync(req);
}

export async function POST(req: Request) {
  return handleGuestSync(req);
}
