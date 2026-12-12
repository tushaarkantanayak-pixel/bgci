import dbConnect from "@/lib/mongodb";
import User from "@/models/User";
import PushSubscription from "@/models/PushSubscription";
import NotificationAutomationLog, {
  AutomationChannel,
  AutomationTriggerType,
} from "@/models/NotificationAutomationLog";
import { sendWebPush } from "@/lib/push";
import { sendRetentionEmail } from "@/lib/email";
import { SITE_CONFIG } from "@/lib/config";

interface TriggerRunOptions {
  source: "cron" | "manual";
  triggerTypes?: AutomationTriggerType[];
  channels?: AutomationChannel[];
}

async function executeSingleTrigger(
  triggerType: AutomationTriggerType,
  source: "cron" | "manual",
  channels: AutomationChannel[]
) {
  await dbConnect();
  const now = new Date();
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || SITE_CONFIG.url).replace(/\/+$/, "");

  const isStreak = triggerType === "streak_at_risk";

  // Match eligible users without spamming recently reminded users
  const matchedUsers = isStreak
    ? await User.find({
        currentStreak: { $gte: 1 },
        lastStreakDate: {
          $gte: new Date(now.getTime() - 36 * 60 * 60 * 1000),
          $lte: new Date(now.getTime() - 20 * 60 * 60 * 1000),
        },
        $or: [
          { lastStreakReminderAt: { $exists: false } },
          { lastStreakReminderAt: { $lte: new Date(now.getTime() - 20 * 60 * 60 * 1000) } },
        ],
      })
        .select("_id name email currentStreak")
        .lean()
    : await User.find({
        lastActiveAt: {
          $gte: new Date(now.getTime() - 10 * 24 * 60 * 60 * 1000),
          $lte: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000),
        },
        $or: [
          { lastWinbackAt: { $exists: false } },
          { lastWinbackAt: { $lte: new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000) } },
        ],
      })
        .select("_id name email currentStreak")
        .lean();

  const log = await NotificationAutomationLog.create({
    triggerType,
    channels,
    source,
    triggeredAt: now,
    targetedUsers: matchedUsers.length,
  });

  if (matchedUsers.length === 0) {
    return log.toObject();
  }

  const logId = log._id.toString();
  const userIds = matchedUsers.map((u) => u._id);

  const usePush = channels.includes("push");
  const useEmail = channels.includes("email");

  // Fetch all push subscriptions belonging to matched users (only if push enabled)
  const subscriptions = usePush
    ? await PushSubscription.find({
        userId: { $in: userIds },
      }).lean()
    : [];

  const subsByUserId = new Map<string, typeof subscriptions>();
  for (const sub of subscriptions) {
    const uid = sub.userId?.toString();
    if (!uid) continue;
    const existing = subsByUserId.get(uid) || [];
    existing.push(sub);
    subsByUserId.set(uid, existing);
  }

  let pushSent = 0;
  let pushFailed = 0;
  let emailSent = 0;
  let emailFailed = 0;
  const deadEndpoints: string[] = [];

  const targetPath = isStreak ? "/rewards-dashboard" : "/";
  const trackedEmailUrl = `${siteUrl}/api/notifications/track-click?logId=${logId}&channel=email&redirect=${encodeURIComponent(targetPath)}`;

  await Promise.allSettled(
    matchedUsers.map(async (user) => {
      const uid = user._id.toString();
      const userSubs = subsByUserId.get(uid) || [];

      const title = isStreak
        ? `🔥 Don't lose your ${user.currentStreak}-day streak!`
        : `🎮 New games & XP waiting on ${SITE_CONFIG.name}!`;
      const body = isStreak
        ? `Play a quick game now to keep your ${user.currentStreak}-day streak alive and earn bonus XP.`
        : "It's been a week! Jump back in for instant-play games, daily streaks, and fresh rewards.";

      // Send Web Push to all user devices
      if (usePush) {
        for (const sub of userSubs) {
          try {
            await sendWebPush(
              {
                endpoint: sub.endpoint,
                keys: {
                  p256dh: sub.keys.p256dh,
                  auth: sub.keys.auth,
                },
              },
              {
                title,
                body,
                icon: "/logo.png",
                url: targetPath,
                data: {
                  url: targetPath,
                  logId,
                  channel: "push",
                },
              }
            );
            pushSent++;
          } catch (err: unknown) {
            pushFailed++;
            const statusCode =
              typeof err === "object" && err !== null && "statusCode" in err
                ? (err as { statusCode?: number }).statusCode
                : undefined;
            if (statusCode === 410 || statusCode === 404) {
              deadEndpoints.push(sub.endpoint);
            }
          }
        }
      }

      // Send Email if enabled and user has an email address
      if (useEmail && user.email) {
        try {
          await sendRetentionEmail({
            to: user.email,
            subject: title,
            heading: title,
            body,
            ctaText: isStreak ? "Keep My Streak Alive" : "Play Now",
            ctaUrl: trackedEmailUrl,
          });
          emailSent++;
        } catch {
          emailFailed++;
        }
      }
    })
  );

  // Clean up expired push subscriptions & stamp reminder timestamps
  await Promise.all([
    deadEndpoints.length > 0
      ? PushSubscription.deleteMany({ endpoint: { $in: deadEndpoints } })
      : Promise.resolve(),
    User.updateMany(
      { _id: { $in: userIds } },
      {
        $set: isStreak
          ? { lastStreakReminderAt: now }
          : { lastWinbackAt: now },
      }
    ),
    NotificationAutomationLog.updateOne(
      { _id: log._id },
      {
        $set: {
          pushEligible: subscriptions.length,
          pushSent,
          pushFailed,
          emailSent,
          emailFailed,
        },
      }
    ),
  ]);

  const updatedLog = await NotificationAutomationLog.findById(log._id).lean();
  return updatedLog;
}

export async function runRetentionTriggers(options: TriggerRunOptions) {
  const types: AutomationTriggerType[] =
    options.triggerTypes && options.triggerTypes.length > 0
      ? options.triggerTypes
      : ["streak_at_risk", "winback_7d"];

  const channels: AutomationChannel[] =
    options.channels && options.channels.length > 0
      ? options.channels
      : ["push"];

  const results = [];
  for (const triggerType of types) {
    const log = await executeSingleTrigger(triggerType, options.source, channels);
    results.push(log);
  }
  return results;
}
