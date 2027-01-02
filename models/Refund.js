import mongoose from "mongoose";

const refundWebhookEventSchema = new mongoose.Schema(
  {
    event: { type: String, required: true },
    receivedAt: { type: Date, default: Date.now },
    payload: { type: mongoose.Schema.Types.Mixed, default: null },
  },
  { _id: false }
);

const refundSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, trim: true, index: true },
    booking: { type: mongoose.Schema.Types.ObjectId, ref: "Booking", default: null, index: true },
    bookingId: { type: String, required: true, trim: true, index: true },
    payment: { type: mongoose.Schema.Types.ObjectId, ref: "Payment", default: null, index: true },
    paymentId: { type: String, default: "", trim: true, index: true },
    razorpayOrderId: { type: String, default: "", index: true },
    razorpayRefundId: { type: String, default: "", index: true },
    event: { type: mongoose.Schema.Types.ObjectId, ref: "Event", default: null },
    eventId: { type: String, default: "", trim: true, index: true },
    eventTitle: { type: String, default: "", trim: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null, index: true },
    customer: { type: String, default: "", trim: true },
    email: { type: String, default: "", lowercase: true, trim: true, index: true },
    provider: {
      type: String,
      enum: ["razorpay", "manual", "none"],
      default: "razorpay",
      index: true,
    },
    totalPaid: { type: Number, default: 0, min: 0 },
    amount: { type: Number, required: true, min: 0 },
    amountPaise: { type: Number, default: 0, min: 0 },
    currency: { type: String, default: "INR" },
    percentage: { type: Number, default: 0, min: 0, max: 100 },
    cancellationFee: { type: Number, default: 0, min: 0 },
    policyTier: { type: String, default: "" },
    daysUntilEvent: { type: Number, default: null },
    mode: {
      type: String,
      enum: ["policy", "full", "custom", "webhook", ""],
      default: "",
    },
    speedRequested: {
      type: String,
      enum: ["normal", "optimum"],
      default: "normal",
    },
    speedProcessed: { type: String, default: "" },
    status: {
      type: String,
      enum: ["pending", "processed", "failed", "not_applicable"],
      default: "pending",
      index: true,
    },
    note: { type: String, default: "" },
    cancelRequestId: { type: String, default: "" },
    initiatedBy: { type: String, default: "admin" },
    errorDescription: { type: String, default: "" },
    gatewayPayload: { type: mongoose.Schema.Types.Mixed, default: null },
    webhookEvents: { type: [refundWebhookEventSchema], default: [] },
    processedAt: { type: Date, default: null },
    failedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    collection: "refunds",
    toJSON: {
      virtuals: true,
      versionKey: false,
    },
  }
);

refundSchema.index({ createdAt: -1 });

export const Refund = mongoose.model("Refund", refundSchema);
export default Refund;
