import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getRecentGamesForUserOrGuest } from "@/lib/services/gameService";
import { resolveGuestId } from "@/lib/guest";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    const guestId = await resolveGuestId(req);

    const games = await getRecentGamesForUserOrGuest(session, guestId, 10);

    return NextResponse.json(
      { games },
      {
        headers: {
          "Cache-Control": "private, no-cache, no-store, must-revalidate",
        },
      }
    );
  } catch (error) {
    console.error("Error in /api/user/recent:", error);
    return NextResponse.json({ games: [] }, { status: 500 });
  }
}
