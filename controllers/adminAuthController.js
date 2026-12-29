import { env } from "../config/env.js";
import { ApiError, asyncHandler } from "../utils/helpers.js";
import { adminAuthService } from "../services/index.js";

export const login = asyncHandler(async (req, res) => {
  const email = (req.body.email || "").trim().toLowerCase();
  const password = req.body.password || "";
  if (!email || !password) throw new ApiError(400, "Email and password are required.");

  const { admin, token } = await adminAuthService.loginAdmin({ email, password });
  res.json({ success: true, message: `Signed in as ${admin.email}.`, token, admin });
});

export const logout = asyncHandler(async (_req, res) => {
  res.json({ success: true, message: "You have been logged out of YatraCore Admin." });
});

export const getMe = asyncHandler(async (req, res) => {
  res.json({ success: true, admin: req.admin });
});

export const updateProfile = asyncHandler(async (req, res) => {
  const admin = await adminAuthService.updateAdminProfile(req.admin, req.body, req.file || null);
  res.json({ success: true, message: "Admin profile updated.", admin });
});

export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword, confirmPassword } = req.body;
  if (!currentPassword || !newPassword) {
    throw new ApiError(400, "Current and new password are required.");
  }
  if (newPassword.length < 6) {
    throw new ApiError(400, "New password must be at least 6 characters long.");
  }
  if (confirmPassword !== undefined && newPassword !== confirmPassword) {
    throw new ApiError(400, "New passwords do not match.");
  }

  const admin = await adminAuthService.changeAdminPassword(req.admin._id, {
    currentPassword,
    newPassword,
  });
  res.json({
    success: true,
    message: "Your admin password has been updated successfully.",
    passwordLastChanged: admin.passwordLastChanged,
  });
});

export const forgotPassword = asyncHandler(async (req, res) => {
  const email = (req.body.email || "").trim().toLowerCase();
  if (!email) throw new ApiError(400, "Email is required.");

  const otp = await adminAuthService.createAdminPasswordResetOtp(email);
  res.json({
    success: true,
    message: "If an admin account exists for this email, a reset OTP has been sent.",
    ...(!env.isProd && otp ? { devOtpPreview: otp } : {}),
  });
});

export const resetPassword = asyncHandler(async (req, res) => {
  const email = (req.body.email || "").trim().toLowerCase();
  const otp = String(req.body.otp || "").trim();
  const newPassword = req.body.newPassword || "";

  if (!email || !/^\d{6}$/.test(otp) || newPassword.length < 6) {
    throw new ApiError(400, "Valid email, 6-digit OTP, and new password (min 6 chars) are required.");
  }

  await adminAuthService.resetAdminPasswordWithOtp({ email, otp, newPassword });
  res.json({ success: true, message: "Password updated. Please sign in with your new password." });
});
