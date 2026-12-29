import mongoose from "mongoose";
import bcrypt from "bcryptjs";

const adminSchema = new mongoose.Schema(
  {
    adminName: { type: String, required: true, trim: true, maxlength: 120 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    password: { type: String, required: true, minlength: 6, select: false },
    gender: {
      type: String,
      enum: ["Male", "Female", "Other", ""],
      default: "Male",
    },
    role: {
      type: String,
      enum: ["Super Admin", "Normal Admin"],
      default: "Normal Admin",
    },
    phone: { type: String, trim: true, default: "" },
    status: {
      type: String,
      enum: ["Active", "Inactive"],
      default: "Active",
      index: true,
    },
    avatarUrl: { type: String, default: "" },
    avatarPublicId: { type: String, default: "" },
    passwordLastChanged: { type: String, default: "" },
    resetOtpHash: { type: String, select: false, default: null },
    resetOtpExpiresAt: { type: Date, select: false, default: null },
    lastLoginAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    collection: "admins",
    toJSON: {
      virtuals: true,
      versionKey: false,
      transform: (_doc, ret) => {
        delete ret.password;
        delete ret.resetOtpHash;
        delete ret.resetOtpExpiresAt;
        return ret;
      },
    },
  }
);

adminSchema.pre("save", async function (next) {
  if (!this.isModified("password")) return next();
  this.password = await bcrypt.hash(this.password, 10);
  next();
});

adminSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

export const Admin = mongoose.model("Admin", adminSchema);
export default Admin;
