import mongoose from "mongoose";
import { SUPPORT_TYPES, SUPPORT_STATUSES } from "../config/constants.js";

const supportTicketSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, trim: true, index: true },
    type: {
      type: String,
      enum: SUPPORT_TYPES,
      required: true,
      index: true,
    },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null, index: true },
    customerName: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true, index: true },
    mobile: { type: String, default: "", trim: true },
    subject: { type: String, required: true, trim: true, maxlength: 200 },
    details: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: SUPPORT_STATUSES,
      default: "Open",
      index: true,
    },
    adminReply: { type: String, default: "" },
    resolvedAt: { type: Date, default: null },
    createdAtLabel: { type: String, default: "" },
  },
  {
    timestamps: true,
    collection: "support_tickets",
    toJSON: { versionKey: false },
  }
);

supportTicketSchema.index({ subject: "text", details: "text", customerName: "text", id: "text" });

export const SupportTicket = mongoose.model("SupportTicket", supportTicketSchema);
export default SupportTicket;
