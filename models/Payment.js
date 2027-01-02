import mongoose from "mongoose";

const webhookEventSchema = new mongoose.Schema(
  {
    event: { type: String, required: true },
    receivedAt: { type: Date, default: Date.now },
    payload: { type: mongoose.Schema.Types.Mixed, default: null },
  },
  { _id: false }
);

const paymentSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, trim: true, index: true },
    booking: { type: mongoose.Schema.Types.ObjectId, ref: "Booking", default: null, index: true },
    bookingId: { type: String, default: "", trim: true, index: true },
    event: { type: mongoose.Schema.Types.ObjectId, ref: "Event", default: null },
    eventId: { type: String, required: true, trim: true, index: true },
    eventTitle: { type: String, default: "", trim: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null, index: true },
    customer: { type: String, default: "", trim: true },
    email: { type: String, default: "", lowercase: true, trim: true, index: true },
    phone: { type: String, default: "", trim: true },
    pax: { type: Number, default: 1, min: 1 },
    maleCount: { type: Number, default: 0, min: 0 },
    femaleCount: { type: Number, default: 0, min: 0 },
    baseAmount: { type: Number, default: 0, min: 0 },
    platformFee: { type: Number, default: 0, min: 0 },
    gstOnFee: { type: Number, default: 0, min: 0 },
    gstAmount: { type: Number, default: 0, min: 0 },
    roundOff: { type: Number, default: 0 },
    amount: { type: Number, required: true, min: 0 },
    amountPaise: { type: Number, required: true, min: 0 },
    currency: { type: String, default: "INR" },
    provider: {
      type: String,
      enum: ["razorpay", "manual"],
      default: "razorpay",
      index: true,
    },
    receipt: { type: String, default: "" },
    razorpayOrderId: { type: String, default: "", index: true },
    razorpayPaymentId: { type: String, default: "", index: true },
    razorpaySignature: { type: String, default: "" },
    signatureVerified: { type: Boolean, default: false },
    method: { type: String, default: "" },
    rawMethod: { type: String, default: "" },
    vpa: { type: String, default: "" },
    bank: { type: String, default: "" },
    wallet: { type: String, default: "" },
    cardNetwork: { type: String, default: "" },
    cardLast4: { type: String, default: "" },
    status: {
      type: String,
      enum: ["created", "authorized", "captured", "failed", "refunded", "partially_refunded"],
      default: "created",
      index: true,
    },
    amountRefunded: { type: Number, default: 0, min: 0 },
    errorCode: { type: String, default: "" },
    errorReason: { type: String, default: "" },
    errorDescription: { type: String, default: "" },
    notes: { type: mongoose.Schema.Types.Mixed, default: {} },
    gatewayPayload: { type: mongoose.Schema.Types.Mixed, default: null },
    webhookEvents: { type: [webhookEventSchema], default: [] },
    capturedAt: { type: Date, default: null },
    failedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    collection: "payments",
    toJSON: {
      virtuals: true,
      versionKey: false,
      transform: (_doc, ret) => {
        delete ret.razorpaySignature;
        return ret;
      },
    },
  }
);

paymentSchema.index({ createdAt: -1 });
paymentSchema.index({ razorpayOrderId: 1, razorpayPaymentId: 1 });

export const Payment = mongoose.model("Payment", paymentSchema);
export default Payment;
