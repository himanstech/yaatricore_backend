import mongoose from "mongoose";
import { BOOKING_STATUSES } from "../config/constants.js";

const cancelRequestSchema = new mongoose.Schema(
  {
    requestId: { type: String, required: true },
    reason: { type: String, default: "" },
    details: { type: String, default: "" },
    note: { type: String, default: "" },
    requestedAt: { type: String, default: "" },
    previousStatus: { type: String, default: "Confirmed" },
    status: {
      type: String,
      enum: ["Pending Review", "Approved & Refunded", "Rejected", "Withdrawn"],
      default: "Pending Review",
    },
    reviewedAt: { type: String, default: "" },
    reviewedBy: { type: String, default: "" },
    rejectionReason: { type: String, default: "" },
    adminNote: { type: String, default: "" },
  },
  { _id: false }
);

const refundDetailsSchema = new mongoose.Schema(
  {
    refundId: { type: String, default: "" },
    razorpayRefundId: { type: String, default: "" },
    amount: { type: Number, default: 0 },
    percentage: { type: Number, default: 100 },
    policyTier: { type: String, default: "" },
    speed: { type: String, enum: ["normal", "optimum"], default: "normal" },
    status: { type: String, default: "processed" },
    refundedAt: { type: Date, default: null },
    note: { type: String, default: "" },
  },
  { _id: false }
);

const bookingSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, trim: true, index: true },
    event: { type: mongoose.Schema.Types.ObjectId, ref: "Event", default: null },
    eventId: { type: String, required: true, trim: true, index: true },
    eventTitle: { type: String, required: true, trim: true },
    city: { type: String, default: "" },
    eventDate: { type: String, default: "" },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null, index: true },
    customer: { type: String, required: true, trim: true },
    phone: { type: String, default: "", trim: true },
    email: { type: String, required: true, lowercase: true, trim: true, index: true },
    state: { type: String, default: "West Bengal" },
    pax: { type: Number, required: true, min: 1 },
    maleCount: { type: Number, default: 0, min: 0 },
    femaleCount: { type: Number, default: 0, min: 0 },
    baseAmount: { type: Number, required: true, min: 0 },
    platformFee: { type: Number, default: 0, min: 0 },
    gstOnFee: { type: Number, default: 0, min: 0 },
    gstAmount: { type: Number, default: 0, min: 0 },
    roundOff: { type: Number, default: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    payment: { type: mongoose.Schema.Types.ObjectId, ref: "Payment", default: null, index: true },
    paymentId: { type: String, default: "", index: true },
    razorpayOrderId: { type: String, default: "", index: true },
    razorpaySignature: { type: String, default: "" },
    razorpayPaymentStatus: { type: String, default: "" },
    currency: { type: String, default: "INR" },
    method: { type: String, default: "Razorpay · UPI" },
    status: {
      type: String,
      enum: BOOKING_STATUSES,
      default: "Confirmed",
      index: true,
    },
    eventCancelled: { type: Boolean, default: false },
    date: { type: String, default: () => new Date().toISOString().slice(0, 10), index: true },
    lastEmailSent: { type: String, default: null },
    lastWhatsappSent: { type: String, default: null },
    cancelRequest: { type: cancelRequestSchema, default: null },
    cancelRequestHistory: { type: [cancelRequestSchema], default: [] },
    refundDetails: { type: refundDetailsSchema, default: null },
    refunds: { type: [{ type: mongoose.Schema.Types.ObjectId, ref: "Refund" }], default: [] },
  },
  {
    timestamps: true,
    collection: "bookings",
    toJSON: {
      virtuals: true,
      versionKey: false,
      transform: (_doc, ret) => {
        delete ret.razorpaySignature;
        ret.totalAmt = ret.totalAmount;
        ret.contact = {
          mobile: ret.phone,
          email: ret.email,
          state: ret.state,
        };
        return ret;
      },
    },
  }
);

bookingSchema.index({ customer: "text", email: "text", id: "text", paymentId: "text", eventTitle: "text" });
bookingSchema.index({ createdAt: -1 });

export const Booking = mongoose.model("Booking", bookingSchema);
export default Booking;
