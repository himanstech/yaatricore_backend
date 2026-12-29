import mongoose from "mongoose";
import { TESTIMONIAL_STATUSES } from "../config/constants.js";

const testimonialSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, trim: true, index: true },
    quote: { type: String, required: true, trim: true },
    customerName: { type: String, required: true, trim: true },
    initials: { type: String, default: "" },
    avatarType: { type: String, enum: ["male", "female", "neutral"], default: "female" },
    avatarUrl: { type: String, default: "" },
    avatarPublicId: { type: String, default: "" },
    category: { type: String, default: "Group Trips", index: true },
    event: { type: mongoose.Schema.Types.ObjectId, ref: "Event", default: null },
    eventId: { type: String, default: "", index: true },
    eventTitle: { type: String, default: "" },
    location: { type: String, default: "", index: true },
    rating: { type: Number, default: 5, min: 1, max: 5 },
    status: {
      type: String,
      enum: TESTIMONIAL_STATUSES,
      default: "Published",
      index: true,
    },
    order: { type: Number, default: 0 },
  },
  {
    timestamps: true,
    collection: "testimonials",
    toJSON: {
      virtuals: true,
      versionKey: false,
      transform: (_doc, ret) => {
        ret.name = ret.customerName;
        ret.trip = ret.eventTitle;
        ret.city = ret.location;
        return ret;
      },
    },
  }
);

export const Testimonial = mongoose.model("Testimonial", testimonialSchema);
export default Testimonial;
