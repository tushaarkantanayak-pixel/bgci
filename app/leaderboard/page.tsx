import { Metadata } from "next";
import dbConnect from "@/lib/mongodb";
import User from "@/models/User";
import XpTransaction from "@/models/XpTransaction";
import { Trophy } from "lucide-react";
import InfoTooltip from "@/components/ui/InfoTooltip";
import { SITE_CONFIG } from "@/lib/config";
import LeaderboardTabs, { LeaderboardEntry } from "./LeaderboardTabs";

export const metadata: Metadata = {
  title: `Global Player Leaderboard | ${SITE_CONFIG.name}`,
  description: `Check the top players on ${SITE_CONFIG.name}. Level up, earn game XP, keep daily login streaks alive, and climb to the #1 spot on the global gaming leaderboard!`,
  alternates: {
    canonical: `${SITE_CONFIG.url}/leaderboard`,
  },
  openGraph: {
    title: `Global Player Leaderboard | ${SITE_CONFIG.name}`,
    description: `Check the top players on ${SITE_CONFIG.name}. Level up, earn XP, and climb the leaderboard!`,
    url: `${SITE_CONFIG.url}/leaderboard`,
    siteName: SITE_CONFIG.name,
    type: "website",
  },
};

export const revalidate = 300; // Cache leaderboard for 5 minutes

function maskName(name: string): string {
  if (!name || !name.trim()) return "Player";
  const trimmed = name.trim();
  if (trimmed.length <= 2) return trimmed[0] + "*";
  if (trimmed.length === 3) return trimmed[0] + "*" + trimmed[2];
  const startLen = Math.min(2, Math.floor(trimmed.length / 3));
  const endLen = Math.min(2, Math.floor(trimmed.length / 3));
  const maskedCount = Math.max(3, trimmed.length - startLen - endLen);
  return (
    trimmed.slice(0, startLen) +
    "*".repeat(Math.min(maskedCount, 4)) +
    trimmed.slice(trimmed.length - endLen)
  );
}

function getWeekStartUtc(): Date {
  const now = new Date();
  const dayOfWeek = now.getUTCDay(); // 0 = Sunday, 1 = Monday, ...
  const diffToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - diffToMonday)
  );
}

export default async function LeaderboardPage() {
  let allTimeUsers: LeaderboardEntry[] = [];
  let weeklyUsers: LeaderboardEntry[] = [];

  try {
    await dbConnect();
    const weekStart = getWeekStartUtc();

    const [allTimeRaw, weeklyRaw] = await Promise.all([
      User.find({ lifetimeXp: { $gt: 0 } })
        .select("name lifetimeXp currentStreak")
        .sort({ lifetimeXp: -1 })
        .limit(10)
        .lean(),
      XpTransaction.aggregate([
        {
          $match: {
            createdAt: { $gte: weekStart },
            amount: { $gt: 0 },
            type: { $in: ["gameplay", "daily_login", "streak_bonus", "referral"] },
          },
        },
        {
          $group: {
            _id: "$userId",
            weeklyXp: { $sum: "$amount" },
          },
        },
        { $sort: { weeklyXp: -1 } },
        { $limit: 10 },
        {
          $lookup: {
            from: User.collection.name,
            localField: "_id",
            foreignField: "_id",
            as: "user",
          },
        },
        { $unwind: "$user" },
        {
          $project: {
            _id: 1,
            weeklyXp: 1,
            name: "$user.name",
            currentStreak: "$user.currentStreak",
          },
        },
      ]),
    ]);

    allTimeUsers = allTimeRaw.map((user) => ({
      id: user._id.toString(),
      displayName: maskName(user.name),
      currentStreak: user.currentStreak || 0,
      xp: user.lifetimeXp || 0,
    }));

    weeklyUsers = weeklyRaw.map((entry) => ({
      id: entry._id.toString(),
      displayName: maskName(entry.name),
      currentStreak: entry.currentStreak || 0,
      xp: entry.weeklyXp || 0,
    }));
  } catch (error) {
    console.error("Error fetching leaderboard users:", error);
    allTimeUsers = [];
    weeklyUsers = [];
  }

  return (
    <div className="container mx-auto px-4 py-6 max-w-2xl min-h-screen">
      <div className="flex flex-col items-center justify-center mb-6 text-center">
        <div className="inline-flex items-center justify-center p-2.5 bg-white/[0.05] border border-white/10 rounded-xl mb-3">
          <Trophy className="w-7 h-7 text-white" />
        </div>
        <div className="flex items-center gap-2">
          <h1 className="text-2xl md:text-3xl font-black text-white tracking-tight">
            Global Leaderboard
          </h1>
          <InfoTooltip
            size="sm"
            title="Leaderboard Ranking"
            content="This Week resets every Monday (00:00 UTC) so new players can compete fairly. All-Time ranks players by Lifetime XP from streaks, playtime, and referrals."
          />
        </div>
        <p className="text-zinc-500 text-xs mt-1">
          Top 10 active players on {SITE_CONFIG.name}
        </p>
      </div>

      <LeaderboardTabs
        weeklyUsers={weeklyUsers}
        allTimeUsers={allTimeUsers}
      />
    </div>
  );
}
