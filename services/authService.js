import { User, NotificationLog, Booking } from "../models/index.js";
import { signUserToken } from "../utils/jwt.js";
import { ApiError, formatDateLabel, generateOtp, hashOtp } from "../utils/helpers.js";
import { uploadBufferToCloudinary, deleteFromCloudinary } from "../utils/cloudinary.js";

export async function registerUser({ fullName, email, phone = "", password, gender = "", dateOfBirth = "", city = "Mumbai", state = "Maharashtra" }) {
  const existing = await User.findOne({ email });
  if (existing && existing.status === "Active") {
    throw new ApiError(409, "An account with this email already exists.");
  }

  let user;
  if (existing && existing.status === "Deleted") {
    existing.fullName = fullName;
    existing.phone = phone;
    existing.password = password;
    existing.status = "Active";
    existing.passwordLastChanged = formatDateLabel();
    existing.lastLoginAt = new Date();
    user = await existing.save();
  } else {
    user = await User.create({
      fullName,
      email,
      phone,
      password,
      gender,
      dateOfBirth,
      city,
      state,
      passwordLastChanged: formatDateLabel(),
      lastLoginAt: new Date(),
    });
  }

  return { user, token: signUserToken(user) };
}

export async function loginUser({ email, password }) {
  const user = await User.findOne({ email, status: "Active" }).select("+password");
  if (!user || !(await user.comparePassword(password))) {
    throw new ApiError(401, "Invalid email or password.");
  }

  user.lastLoginAt = new Date();
  await user.save();

  return { user, token: signUserToken(user) };
}

export async function updateUserProfile(user, payload, file = null) {
  const fullName = payload.fullName ?? payload.name;
  const phone = payload.phone ?? payload.mobile;
  const { email, gender, dateOfBirth, city, state, avatarUrl, avatarPublicId } = payload;

  if (fullName !== undefined) user.fullName = String(fullName).trim();
  if (phone !== undefined) user.phone = String(phone).trim();
  if (gender !== undefined) user.gender = gender;
  if (dateOfBirth !== undefined) user.dateOfBirth = dateOfBirth;
  if (city !== undefined) user.city = city;
  if (state !== undefined) user.state = state;

  if (email !== undefined) {
    const normalized = String(email).trim().toLowerCase();
    if (normalized !== user.email) {
      const taken = await User.findOne({ email: normalized, _id: { $ne: user._id } });
      if (taken) throw new ApiError(409, "Email address is already in use.");
      user.email = normalized;
    }
  }

  if (file) {
    const uploaded = await uploadBufferToCloudinary(file.buffer, {
      folder: "avatars",
      tags: ["user-avatar", user._id.toString()],
    });
    if (user.avatarPublicId) {
      await deleteFromCloudinary(user.avatarPublicId);
    }
    user.avatarUrl = uploaded.url;
    user.avatarPublicId = uploaded.publicId;
  } else if (avatarUrl !== undefined) {
    user.avatarUrl = avatarUrl;
    if (avatarPublicId !== undefined) user.avatarPublicId = avatarPublicId;
  }

  await user.save();
  return user;
}

export async function changeUserPassword(userId, { currentPassword, newPassword }) {
  const user = await User.findById(userId).select("+password");
  if (!user || !(await user.comparePassword(currentPassword))) {
    throw new ApiError(400, "Current password is incorrect.");
  }
  user.password = newPassword;
  user.passwordLastChanged = formatDateLabel();
  await user.save();
  return user;
}

export async function updateUserSettings(user, { preferences, city, state }) {
  if (preferences && typeof preferences === "object") {
    user.preferences = {
      ...(user.preferences?.toObject?.() || user.preferences),
      ...preferences,
    };
  }
  if (city) user.city = city;
  if (state) user.state = state;
  await user.save();
  return user;
}

export async function createUserPasswordResetOtp(email) {
  const user = await User.findOne({ email, status: "Active" });
  if (!user) return null;

  const otp = generateOtp();
  user.resetOtpHash = hashOtp(otp);
  user.resetOtpExpiresAt = new Date(Date.now() + 10 * 60 * 1000);
  await user.save({ validateBeforeSave: false });

  await NotificationLog.create({
    channel: "email",
    to: email,
    from: "noreply@yatracore.in",
    subject: "YatraCore Password Reset OTP",
    body: `Your 6-digit OTP is ${otp}. Valid for 10 minutes.`,
    context: "password_reset",
    relatedId: user._id.toString(),
    status: "Logged",
  });

  return otp;
}

export async function resetUserPasswordWithOtp({ email, otp, newPassword }) {
  const user = await User.findOne({ email, status: "Active" }).select(
    "+resetOtpHash +resetOtpExpiresAt"
  );
  if (
    !user ||
    !user.resetOtpHash ||
    !user.resetOtpExpiresAt ||
    user.resetOtpExpiresAt.getTime() < Date.now() ||
    user.resetOtpHash !== hashOtp(otp)
  ) {
    throw new ApiError(400, "Invalid or expired OTP.");
  }

  user.password = newPassword;
  user.resetOtpHash = null;
  user.resetOtpExpiresAt = null;
  user.passwordLastChanged = formatDateLabel();
  await user.save();
  return user;
}

export async function addUserRecentSearch(user, term) {
  const next = [term, ...(user.recentSearches || []).filter((t) => t !== term)].slice(0, 6);
  user.recentSearches = next;
  await user.save();
  return next;
}

export async function removeUserRecentSearch(user, term = "") {
  user.recentSearches = term
    ? (user.recentSearches || []).filter((t) => t !== term)
    : [];
  await user.save();
  return user.recentSearches;
}

export async function deleteUserAccount(user) {
  if (user.avatarPublicId) {
    await deleteFromCloudinary(user.avatarPublicId);
  }
  user.status = "Deleted";
  user.avatarUrl = "";
  user.avatarPublicId = "";
  user.recentSearches = [];
  await user.save();

  await Booking.updateMany({ user: user._id }, { $set: { user: null } });
  return true;
}
