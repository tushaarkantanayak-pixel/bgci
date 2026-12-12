import { cookies, headers } from "next/headers";
import type mongoose from "mongoose";

export const GUEST_ID_COOKIE = "guestId";
export const GUEST_ID_HEADER = "x-guest-id";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidGuestId(value: string | null | undefined): value is string {
  return typeof value === "string" && UUID_REGEX.test(value.trim());
}

/**
 * Resolves a persistent guestId from the `guestId` cookie or `x-guest-id` header.
 * If the cookie is missing/invalid and a valid header (or new UUID when `createIfMissing` is true)
 * is available, re-syncs the `guestId` cookie so SSR and future requests stay consistent.
 */
export async function resolveGuestId(
  req?: Request,
  options?: { createIfMissing?: boolean }
): Promise<string | undefined> {
  const cookieStore = await cookies();
  const cookieGuestId = cookieStore.get(GUEST_ID_COOKIE)?.value;

  if (isValidGuestId(cookieGuestId)) {
    return cookieGuestId.trim();
  }

  let headerGuestId: string | null | undefined;
  if (req) {
    headerGuestId = req.headers.get(GUEST_ID_HEADER);
  } else {
    try {
      const headerStore = await headers();
      headerGuestId = headerStore.get(GUEST_ID_HEADER);
    } catch {
      headerGuestId = undefined;
    }
  }

  let resolvedId: string | undefined;
  if (isValidGuestId(headerGuestId)) {
    resolvedId = headerGuestId.trim();
  } else if (options?.createIfMissing) {
    resolvedId = crypto.randomUUID();
  }

  if (resolvedId) {
    try {
      cookieStore.set(GUEST_ID_COOKIE, resolvedId, {
        maxAge: 60 * 60 * 24 * 365,
        path: "/",
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
      });
    } catch {
      // Setting cookies is a no-op in read-only Server Component contexts
    }
  }

  return resolvedId;
}

/**
 * Merges a guest's accumulated playtime, play count, and recently played games
 * into an authenticated user's record, then removes the guest session.
 */
export async function mergeGuestSessionIntoUser(
  userId: mongoose.Types.ObjectId | string,
  guestId?: string
): Promise<void> {
  if (!isValidGuestId(guestId)) return;

  try {
    const [GuestSession, User] = await Promise.all([
      import("@/models/GuestSession").then((m) => m.default),
      import("@/models/User").then((m) => m.default),
    ]);

    const guest = await GuestSession.findOneAndDelete({ guestId }).lean();
    if (!guest) return;

    const user = await User.findById(userId).select("recentlyPlayed");
    if (!user) return;

    const mergedRecent = Array.from(
      new Set([...(user.recentlyPlayed || []), ...(guest.recentlyPlayed || [])])
    ).slice(0, 12);

    await User.updateOne(
      { _id: userId },
      {
        $inc: {
          playtimeSeconds: guest.playtimeSeconds || 0,
          gamesPlayedCount: guest.gamesPlayedCount || 0,
        },
        $set: {
          recentlyPlayed: mergedRecent,
          lastActiveAt: new Date(),
        },
      }
    );
  } catch (error) {
    console.error("Failed to merge guest session into user:", error);
  }
}
