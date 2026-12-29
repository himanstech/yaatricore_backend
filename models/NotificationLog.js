import mongoose from "mongoose";

const notificationLogSchema = new mongoose.Schema(
  {
    channel: { type: String, enum: ["email", "whatsapp"], default: "email", index: true },
    to: { type: String, required: true },
    from: { type: String, default: "noreply@yatracore.in" },
    subject: { type: String, default: "" },
    body: { type: String, default: "" },
    context: {
      type: String,
      enum: [
        "custom_trip",
        "booking_confirmation",
        "booking_reminder",
        "cancel_request",
        "refund",
        "lead_followup",
        "password_reset",
        "support",
        "admin_email",
        "general",
      ],
      default: "general",
      index: true,
    },
    relatedId: { type: String, default: "" },
    status: { type: String, enum: ["Logged", "Sent", "Failed"], default: "Logged" },
    sentAt: { type: Date, default: Date.now },
  },
  {
    timestamps: true,
    collection: "notification_logs",
    toJSON: { versionKey: false },
  }
);

export const NotificationLog = mongoose.model("NotificationLog", notificationLogSchema);
export default NotificationLog;
