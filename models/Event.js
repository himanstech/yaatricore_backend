import mongoose from "mongoose";
import { CATEGORIES, EVENT_STATUSES } from "../config/constants.js";

const itineraryDaySchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    desc: { type: String, default: "", trim: true },
  },
  { _id: false }
);

const otherInfoItemSchema = new mongoose.Schema(
  {
    title: { type: String, default: "", trim: true },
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
    departureCity: { type: String, default: "", trim: true },
    state: { type: String, default: "", trim: true },
    venue: { type: String, default: "", trim: true },
    startDate: { type: String, default: "", index: true },
    endDate: { type: String, default: "" },
    duration: { type: String, default: "", trim: true },
    durationDays: { type: Number, default: null, min: 0 },
    durationNights: { type: Number, default: null, min: 0 },
    durationHours: { type: Number, default: null, min: 0 },
    durationMinutes: { type: Number, default: null, min: 0, max: 59 },
    startTime: { type: String, default: "", trim: true },
    departureTime: { type: String, default: "", trim: true },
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
    otherInfoList: { type: [otherInfoItemSchema], default: [] },
    faqs: { type: [eventFaqSchema], default: [] },
    seoTitle: { type: String, default: "" },
    seoDesc: { type: String, default: "" },
    policy: { type: String, default: "" },
    featured: { type: Boolean, default: false, index: true },
    sortOrder: { type: Number, default: 0 },
    host: { type: mongoose.Schema.Types.ObjectId, ref: "Host", default: null },
    hostId: { type: String, default: "", trim: true, index: true },
    hostName: { type: String, default: "", trim: true },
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
        ret.departureCity = ret.departureCity || ret.city || "";
        ret.departureTime = ret.departureTime || ret.startTime || "";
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
  if (!this.city && this.departureCity) this.city = this.departureCity;
  if (!this.departureCity && this.city) this.departureCity = this.city;
  if (this.departureTime && !this.startTime) this.startTime = this.departureTime;
  if (this.startTime && !this.departureTime && this.category === "Group Trips") {
    this.departureTime = this.startTime;
  }

  const hasDays = this.durationDays !== null && this.durationDays !== undefined;
  const hasNights = this.durationNights !== null && this.durationNights !== undefined;
  const hasHours = this.durationHours !== null && this.durationHours !== undefined;
  const hasMins = this.durationMinutes !== null && this.durationMinutes !== undefined;
  if (hasDays || hasNights) {
    const d = hasDays ? Number(this.durationDays) : 0;
    const n = hasNights ? Number(this.durationNights) : 0;
    this.duration = n > 0 ? `${d}D / ${n}N` : `${d}D`;
  } else if (hasHours || hasMins) {
    const h = hasHours ? Math.max(0, Math.floor(Number(this.durationHours) || 0)) : 0;
    const m = hasMins ? Math.min(59, Math.max(0, Math.floor(Number(this.durationMinutes) || 0))) : 0;
    this.durationHours = h;
    this.durationMinutes = m;
    const parts = [];
    if (h > 0) parts.push(`${h} ${h === 1 ? "Hour" : "Hours"}`);
    if (m > 0) parts.push(`${m} ${m === 1 ? "Min" : "Mins"}`);
    this.duration = parts.join(" ");
  } else if (this.duration) {
    const s = String(this.duration).trim();
    const match = s.match(/^(\d+)\s*D(?:\s*\/\s*(\d+)\s*N)?$/i);
    if (match) {
      this.durationDays = Number(match[1]);
      this.durationNights = match[2] !== undefined ? Number(match[2]) : 0;
    } else {
      const decMatch = s.match(/^(\d+\.\d+)\s*(?:hours?|hrs?|h)\b/i);
      if (decMatch) {
        const totalMins = Math.round(Number(decMatch[1]) * 60);
        this.durationHours = Math.floor(totalMins / 60);
        this.durationMinutes = totalMins % 60;
      } else {
        const hMatch = s.match(/(\d+)\s*(?:hours?|hrs?|h)\b/i);
        const mMatch = s.match(/(\d+)\s*(?:minutes?|mins?|m)\b/i);
        if (hMatch || mMatch) {
          this.durationHours = hMatch ? Number(hMatch[1]) : 0;
          this.durationMinutes = mMatch ? Math.min(59, Number(mMatch[1])) : 0;
        }
      }
    }
  }

  if (this.malePrice === null || this.malePrice === undefined) this.malePrice = this.price;
  if (this.femalePrice === null || this.femalePrice === undefined) this.femalePrice = this.price;
  if (!this.endDate && this.startDate) this.endDate = this.startDate;
  if (this.isNew && this.seatsLeft === undefined) this.seatsLeft = this.capacity;
  next();
});

export const Event = mongoose.model("Event", eventSchema);
export default Event;
