import mongoose from "mongoose";

const mediaSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, trim: true, index: true },
    label: { type: String, required: true, trim: true },
    url: { type: String, required: true, trim: true },
    publicId: { type: String, default: "", index: true },
    folder: { type: String, default: "yatracore/media" },
    format: { type: String, default: "" },
    width: { type: Number, default: 0 },
    height: { type: Number, default: 0 },
    bytes: { type: Number, default: 0 },
    resourceType: { type: String, default: "image" },
    tags: { type: [String], default: [] },
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: "Admin", default: null },
  },
  {
    timestamps: true,
    collection: "media",
    toJSON: { versionKey: false },
  }
);

export const Media = mongoose.model("Media", mediaSchema);
export default Media;
