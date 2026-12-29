import { Admin, NotificationLog } from "../models/index.js";
import { signAdminToken } from "../utils/jwt.js";
import { ApiError, formatDateLabel, generateOtp, hashOtp } from "../utils/helpers.js";
import { uploadBufferToCloudinary, deleteFromCloudinary } from "../utils/cloudinary.js";

export async function loginAdmin({ email, password }) {
  const admin = await Admin.findOne({ email, status: "Active" }).select("+password");
  if (!admin || !(await admin.comparePassword(password))) {
    throw new ApiError(401, 'Incorrect email or password. Please try again or use "Forgot password?".');
  }

  admin.lastLoginAt = new Date();
  await admin.save();

  return { admin, token: signAdminToken(admin) };
}

export async function updateAdminProfile(admin, payload, file = null) {
  if (payload.adminName !== undefined) admin.adminName = String(payload.adminName).trim();
  if (payload.gender !== undefined) admin.gender = payload.gender;
  if (payload.phone !== undefined) admin.phone = String(payload.phone).trim();

  if (payload.email !== undefined) {
    const normalized = String(payload.email).trim().toLowerCase();
    if (normalized !== admin.email) {
      const taken = await Admin.findOne({ email: normalized, _id: { $ne: admin._id } });
      if (taken) throw new ApiError(409, "Admin email is already in use.");
      admin.email = normalized;
    }
  }

  if (file) {
    const uploaded = await uploadBufferToCloudinary(file.buffer, {
      folder: "avatars",
      tags: ["admin-avatar", admin._id.toString()],
    });
    if (admin.avatarPublicId) {
      await deleteFromCloudinary(admin.avatarPublicId);
    }
    admin.avatarUrl = uploaded.url;
    admin.avatarPublicId = uploaded.publicId;
  } else if (payload.avatarUrl !== undefined) {
    admin.avatarUrl = payload.avatarUrl;
    if (payload.avatarPublicId !== undefined) admin.avatarPublicId = payload.avatarPublicId;
  }

  await admin.save();
  return admin;
}

export async function changeAdminPassword(adminId, { currentPassword, newPassword }) {
  const admin = await Admin.findById(adminId).select("+password");
  if (!admin || !(await admin.comparePassword(currentPassword))) {
    throw new ApiError(400, "Current password is incorrect.");
  }
  admin.password = newPassword;
  admin.passwordLastChanged = formatDateLabel();
  await admin.save();
  return admin;
}

export async function createAdminPasswordResetOtp(email) {
  const admin = await Admin.findOne({ email, status: "Active" });
  if (!admin) return null;

  const otp = generateOtp();
  admin.resetOtpHash = hashOtp(otp);
  admin.resetOtpExpiresAt = new Date(Date.now() + 10 * 60 * 1000);
  await admin.save({ validateBeforeSave: false });

  await NotificationLog.create({
    channel: "email",
    to: email,
    from: "noreply@yatracore.in",
    subject: "YatraCore CMS Password Reset OTP",
    body: `Your admin reset OTP is ${otp}. Valid for 10 minutes.`,
    context: "password_reset",
    relatedId: admin._id.toString(),
    status: "Logged",
  });

  return otp;
}

export async function resetAdminPasswordWithOtp({ email, otp, newPassword }) {
  const admin = await Admin.findOne({ email, status: "Active" }).select(
    "+resetOtpHash +resetOtpExpiresAt"
  );
  if (
    !admin ||
    !admin.resetOtpHash ||
    !admin.resetOtpExpiresAt ||
    admin.resetOtpExpiresAt.getTime() < Date.now() ||
    admin.resetOtpHash !== hashOtp(otp)
  ) {
    throw new ApiError(400, "Invalid or expired reset OTP.");
  }

  admin.password = newPassword;
  admin.resetOtpHash = null;
  admin.resetOtpExpiresAt = null;
  admin.passwordLastChanged = formatDateLabel();
  await admin.save();
  return admin;
}
