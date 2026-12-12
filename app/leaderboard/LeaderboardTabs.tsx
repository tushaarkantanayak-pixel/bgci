"use client";

import { useState } from "react";
import { Flame, Medal, Calendar, Trophy } from "lucide-react";

export interface LeaderboardEntry {
  id: string;
  displayName: string;
  currentStreak: number;
  xp: number;
}

interface LeaderboardTabsProps {
  weeklyUsers: LeaderboardEntry[];
  allTimeUsers: LeaderboardEntry[];
}

export default function LeaderboardTabs({
  weeklyUsers,
  allTimeUsers,
}: LeaderboardTabsProps) {
  const [activeTab, setActiveTab] = useState<"weekly" | "alltime">("weekly");
  const rows = activeTab === "weekly" ? weeklyUsers : allTimeUsers;

  return (
    <div>
      {/* Tab Switcher */}
      <div className="flex items-center justify-between gap-3 mb-4">
        <div className="inline-flex p-1 rounded-xl bg-zinc-950 border border-zinc-900">
          <button
            type="button"
            onClick={() => setActiveTab("weekly")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === "weekly"
                ? "bg-white text-black"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            This Week
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("alltime")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === "alltime"
                ? "bg-white text-black"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            <Trophy className="w-3.5 h-3.5" />
            All-Time
          </button>
        </div>

        <span className="text-[11px] text-zinc-500">
          {activeTab === "weekly" ? "Resets every Monday (UTC)" : "Lifetime XP"}
        </span>
      </div>

      {/* Leaderboard Table */}
      <div className="border border-zinc-900 rounded-2xl overflow-hidden bg-black">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="border-b border-zinc-900 text-zinc-500 text-xs uppercase tracking-wider">
              <th className="py-2.5 px-3 w-12 text-center font-semibold">#</th>
              <th className="py-2.5 px-3 font-semibold">Player</th>
              <th className="py-2.5 px-3 text-center font-semibold">Streak</th>
              <th className="py-2.5 px-3 text-right font-semibold">
                {activeTab === "weekly" ? "Weekly XP" : "XP"}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-900/60">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={4} className="py-8 text-center text-zinc-600 text-xs">
                  {activeTab === "weekly"
                    ? "No XP earned this week yet. Play a game to claim #1!"
                    : "No players yet. Be the first to earn XP!"}
                </td>
              </tr>
            ) : (
              rows.map((user, index) => {
                const rank = index + 1;

                return (
                  <tr
                    key={user.id}
                    className="hover:bg-zinc-950 transition-colors"
                  >
                    <td className="py-2.5 px-3 text-center">
                      {rank === 1 ? (
                        <Medal className="w-4 h-4 mx-auto text-yellow-400" />
                      ) : rank === 2 ? (
                        <Medal className="w-4 h-4 mx-auto text-slate-300" />
                      ) : rank === 3 ? (
                        <Medal className="w-4 h-4 mx-auto text-amber-600" />
                      ) : (
                        <span className="text-zinc-500 font-mono text-xs">
                          #{rank}
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="font-medium text-zinc-200 tracking-wide font-mono text-xs sm:text-sm">
                        {user.displayName}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      {user.currentStreak > 0 ? (
                        <span className="inline-flex items-center gap-1 text-zinc-300 font-medium text-xs">
                          <Flame className="w-3.5 h-3.5 text-zinc-400" />
                          {user.currentStreak}
                        </span>
                      ) : (
                        <span className="text-zinc-700 text-xs">-</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono">
                      <span className="text-white font-semibold text-xs sm:text-sm">
                        {user.xp.toLocaleString()}
                      </span>
                      <span className="text-zinc-600 text-[10px] ml-1">XP</span>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
