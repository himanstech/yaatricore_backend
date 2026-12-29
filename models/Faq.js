import mongoose from "mongoose";

const faqSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, trim: true, index: true },
    tab: { type: String, required: true, trim: true, index: true },
    q: { type: String, required: true, trim: true },
    a: { type: String, required: true, trim: true },
    order: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true, index: true },
  },
  {
    timestamps: true,
    collection: "faqs",
    toJSON: { versionKey: false },
  }
);

faqSchema.index({ tab: 1, order: 1 });

export const Faq = mongoose.model("Faq", faqSchema);
export default Faq;
