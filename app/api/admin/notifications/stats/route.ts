import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import dbConnect from '@/lib/mongodb';
import PushSubscription from '@/models/PushSubscription';
import NotificationAutomationLog from '@/models/NotificationAutomationLog';
import User from '@/models/User';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session || session.user?.email !== (process.env.ADMIN_EMAIL || 'tusharkantanayak713@gmail.com')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await dbConnect();

    const [
      totalSubscribers,
      mobileCount,
      desktopCount,
      tabletCount,
      registeredEmailCount,
      automationSummary,
      automationLogs,
    ] = await Promise.all([
      PushSubscription.countDocuments(),
      PushSubscription.countDocuments({ deviceType: 'Mobile' }),
      PushSubscription.countDocuments({ deviceType: 'Desktop' }),
      PushSubscription.countDocuments({ deviceType: 'Tablet' }),
      User.countDocuments({ email: { $exists: true, $ne: '' } }),
      NotificationAutomationLog.aggregate([
        {
          $group: {
            _id: null,
            totalRuns: { $sum: 1 },
            totalTargeted: { $sum: '$targetedUsers' },
            totalPushSent: { $sum: '$pushSent' },
            totalEmailSent: { $sum: '$emailSent' },
            totalClicks: { $sum: '$clicks' },
            totalPushClicks: { $sum: '$pushClicks' },
            totalEmailClicks: { $sum: '$emailClicks' },
          },
        },
      ]),
      NotificationAutomationLog.find().sort({ triggeredAt: -1 }).limit(25).lean(),
    ]);

    const summary = automationSummary[0] || {
      totalRuns: 0,
      totalTargeted: 0,
      totalPushSent: 0,
      totalEmailSent: 0,
      totalClicks: 0,
      totalPushClicks: 0,
      totalEmailClicks: 0,
    };

    return NextResponse.json({
      total: totalSubscribers,
      registeredEmailCount,
      devices: {
        mobile: mobileCount,
        desktop: desktopCount,
        tablet: tabletCount,
      },
      automations: {
        ...summary,
        logs: automationLogs,
      },
    });
  } catch (error: any) {
    console.error('Admin push stats error:', error);
    return NextResponse.json({ error: error.message || 'Failed to fetch push stats' }, { status: 500 });
  }
}
