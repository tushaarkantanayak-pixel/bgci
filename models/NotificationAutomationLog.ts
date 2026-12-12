import mongoose, { Schema, Document, Model } from "mongoose";

export type AutomationTriggerType = "streak_at_risk" | "winback_7d" | "broadcast";
export type AutomationChannel = "push" | "email";

export interface INotificationAutomationLog extends Document {
  triggerType: AutomationTriggerType;
  title?: string;
  channels: AutomationChannel[];
  source: "cron" | "manual";
  triggeredAt: Date;
  targetedUsers: number;
  pushEligible: number;
  pushSent: number;
  pushFailed: number;
  emailSent: number;
  emailFailed: number;
  clicks: number;
  pushClicks: number;
  emailClicks: number;
  lastClickedAt?: Date;
}

const NotificationAutomationLogSchema: Schema<INotificationAutomationLog> = new Schema(
  {
    triggerType: {
      type: String,
      enum: ["streak_at_risk", "winback_7d", "broadcast"],
      required: true,
    },
    title: { type: String, trim: true },
    channels: {
      type: [String],
      enum: ["push", "email"],
      default: ["push"],
    },
    source: {
      type: String,
      enum: ["cron", "manual"],
      default: "cron",
    },
    triggeredAt: { type: Date, default: Date.now },
    targetedUsers: { type: Number, default: 0 },
    pushEligible: { type: Number, default: 0 },
    pushSent: { type: Number, default: 0 },
    pushFailed: { type: Number, default: 0 },
    emailSent: { type: Number, default: 0 },
    emailFailed: { type: Number, default: 0 },
    clicks: { type: Number, default: 0 },
    pushClicks: { type: Number, default: 0 },
    emailClicks: { type: Number, default: 0 },
    lastClickedAt: { type: Date },
  },
  { timestamps: false }
);

NotificationAutomationLogSchema.index({ triggeredAt: -1 });
NotificationAutomationLogSchema.index({ triggerType: 1, triggeredAt: -1 });

const NotificationAutomationLog: Model<INotificationAutomationLog> =
  mongoose.models.NotificationAutomationLog ||
  mongoose.model<INotificationAutomationLog>(
    "NotificationAutomationLog",
    NotificationAutomationLogSchema
  );

export default NotificationAutomationLog;
