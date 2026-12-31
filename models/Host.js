import mongoose from "mongoose";

const hostSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, trim: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    role: { type: String, default: "Trip Host", trim: true, maxlength: 120 },
    email: { type: String, default: "", lowercase: true, trim: true },
    phone: { type: String, default: "", trim: true },
    city: { type: String, default: "", trim: true },
    bio: { type: String, default: "", trim: true, maxlength: 500 },
    avatarUrl: { type: String, default: "" },
    avatarPublicId: { type: String, default: "" },
    status: {
      type: String,
      enum: ["Active", "Inactive"],
      default: "Active",
      index: true,
    },
  },
  {
    timestamps: true,
    collection: "hosts",
    toJSON: {
      virtuals: true,
      versionKey: false,
    },
  }
);

hostSchema.index({ name: "text", role: "text", city: "text", email: "text" });

export const Host = mongoose.model("Host", hostSchema);
export default Host;
