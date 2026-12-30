import mongoose from "mongoose";
import { CATEGORIES, EVENT_STATUSES } from "../config/constants.js";

const itineraryDaySchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    desc: { type: String, default: "", trim: true },
  },
  { _id: false }
);

const eventFaqSchema = new mongoose.Schema(
  {
    q: { type: String, required: true, trim: true },
    a: { type: String, required: true, trim: true },
  },
  { _id: false }
);

const galleryImageSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    publicId: { type: String, default: "" },
    caption: { type: String, default: "" },
  },
  { _id: false }
);

const eventSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, trim: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    description: { type: String, default: "", trim: true },
    category: {
      type: String,
      required: true,
      enum: CATEGORIES,
      index: true,
    },
    subcategory: { type: String, default: "", trim: true, index: true },
    city: { type: String, required: true, trim: true, index: true },
    state: { type: String, default: "", trim: true },
    venue: { type: String, default: "", trim: true },
    startDate: { type: String, default: "", index: true },
    endDate: { type: String, default: "" },
    duration: { type: String, default: "", trim: true },
    startTime: { type: String, default: "" },
    status: {
      type: String,
      enum: EVENT_STATUSES,
      default: "Draft",
      index: true,
    },
    price: { type: Number, required: true, min: 0 },
    malePrice: { type: Number, default: null, min: 0 },
    femalePrice: { type: Number, default: null, min: 0 },
    capacity: { type: Number, default: 20, min: 1 },
    seatsLeft: { type: Number, default: 20, min: 0 },
    coverImage: { type: String, default: "" },
    coverImagePublicId: { type: String, default: "" },
    galleryImages: { type: [galleryImageSchema], default: [] },
    dayList: { type: [itineraryDaySchema], default: [] },
    inclusions: { type: [String], default: [] },
    exclusions: { type: [String], default: [] },
    otherInfo: { type: String, default: "" },
    faqs: { type: [eventFaqSchema], default: [] },
    seoTitle: { type: String, default: "" },
    seoDesc: { type: String, default: "" },
    policy: { type: String, default: "" },
    featured: { type: Boolean, default: false, index: true },
    sortOrder: { type: Number, default: 0 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "Admin", default: null },
  },
  {
    timestamps: true,
    collection: "events",
    toJSON: {
      virtuals: true,
      versionKey: false,
      transform: (_doc, ret) => {
        ret.image = ret.coverImage || "";
        if (ret.malePrice === null || ret.malePrice === undefined) ret.malePrice = ret.price;
        if (ret.femalePrice === null || ret.femalePrice === undefined) ret.femalePrice = ret.price;
        return ret;
      },
    },
  }
);

eventSchema.index({ title: "text", description: "text", city: "text", venue: "text", subcategory: "text" });
eventSchema.index({ status: 1, category: 1, city: 1, startDate: 1 });

eventSchema.pre("validate", function (next) {
  if (this.malePrice === null || this.malePrice === undefined) this.malePrice = this.price;
  if (this.femalePrice === null || this.femalePrice === undefined) this.femalePrice = this.price;
  if (!this.endDate && this.startDate) this.endDate = this.startDate;
  if (this.isNew && this.seatsLeft === undefined) this.seatsLeft = this.capacity;
  next();
});

export const Event = mongoose.model("Event", eventSchema);
export default Event;
