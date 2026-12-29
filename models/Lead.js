import mongoose from "mongoose";
import { LEAD_STATUSES } from "../config/constants.js";

const leadNoteSchema = new mongoose.Schema(
  {
    text: { type: String, required: true },
    by: { type: String, default: "Admin" },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const leadSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, trim: true, index: true },
    fullName: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true, index: true },
    mobile: { type: String, required: true, trim: true },
    departureCity: { type: String, default: "", trim: true },
    destination: { type: String, required: true, trim: true },
    startDate: { type: String, default: "" },
    endDate: { type: String, default: "" },
    travellers: { type: Number, default: 1, min: 1 },
    budget: { type: String, default: "" },
    styles: { type: [String], default: [] },
    specialRequests: { type: String, default: "" },
    source: { type: String, default: "YatraCore Website — Custom Trip Form" },
    crmStatus: { type: String, default: "New Lead Synced" },
    adminEmailTo: { type: String, default: "admin@yatracore.in" },
    status: {
      type: String,
      enum: LEAD_STATUSES,
      default: "New",
      index: true,
    },
    notes: { type: [leadNoteSchema], default: [] },
    lastEmailSent: { type: String, default: null },
    lastWhatsappSent: { type: String, default: null },
    createdAtLabel: { type: String, default: "" },
  },
  {
    timestamps: true,
    collection: "leads",
    toJSON: {
      virtuals: true,
      versionKey: false,
      transform: (_doc, ret) => {
        ret.requestId = ret.id;
        ret.tripStyles = ret.styles;
        ret.budgetPerPerson = ret.budget;
        ret.contact = {
          name: ret.fullName,
          email: ret.email,
          phone: ret.mobile,
        };
        return ret;
      },
    },
  }
);

leadSchema.index({ fullName: "text", email: "text", destination: "text", departureCity: "text", id: "text" });

export const Lead = mongoose.model("Lead", leadSchema);
export default Lead;
