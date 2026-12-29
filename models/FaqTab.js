import mongoose from "mongoose";

const faqTabSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true, maxlength: 80 },
    order: { type: Number, default: 0 },
    isDefault: { type: Boolean, default: false },
  },
  {
    timestamps: true,
    collection: "faq_tabs",
    toJSON: { versionKey: false },
  }
);

export const FaqTab = mongoose.model("FaqTab", faqTabSchema);
export default FaqTab;
