import mongoose from "mongoose";
import bcrypt from "bcryptjs";

const userSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true, maxlength: 120 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    phone: { type: String, trim: true, default: "" },
    password: { type: String, required: true, minlength: 6, select: false },
    gender: {
      type: String,
      enum: ["Male", "Female", "Other", ""],
      default: "",
    },
    dateOfBirth: { type: String, default: "" },
    avatarUrl: { type: String, default: "" },
    avatarPublicId: { type: String, default: "" },
    city: { type: String, default: "Mumbai" },
    state: { type: String, default: "Maharashtra" },
    recentSearches: {
      type: [String],
      default: [],
      validate: [(v) => v.length <= 20, "Max 20 recent searches"],
    },
    preferences: {
      emailNotifications: { type: Boolean, default: true },
      whatsappNotifications: { type: Boolean, default: true },
      marketingEmails: { type: Boolean, default: true },
    },
    resetOtpHash: { type: String, select: false, default: null },
    resetOtpExpiresAt: { type: Date, select: false, default: null },
    passwordLastChanged: { type: String, default: "" },
    status: {
      type: String,
      enum: ["Active", "Deleted"],
      default: "Active",
      index: true,
    },
    lastLoginAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    collection: "users",
    toJSON: {
      virtuals: true,
      versionKey: false,
      transform: (_doc, ret) => {
        ret.name = ret.fullName;
        delete ret.password;
        delete ret.resetOtpHash;
        delete ret.resetOtpExpiresAt;
        return ret;
      },
    },
  }
);

userSchema.pre("save", async function (next) {
  if (!this.isModified("password")) return next();
  this.password = await bcrypt.hash(this.password, 10);
  next();
});

userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

export const User = mongoose.model("User", userSchema);
export default User;
