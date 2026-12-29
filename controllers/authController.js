import { env } from "../config/env.js";
import { ApiError, asyncHandler } from "../utils/helpers.js";
import { authService } from "../services/index.js";

export const register = asyncHandler(async (req, res) => {
  const fullName = (req.body.fullName || req.body.name || "").trim();
  const email = (req.body.email || "").trim().toLowerCase();
  const phone = (req.body.phone || req.body.mobile || "").trim();
  const password = req.body.password || "";

  if (!fullName || !email || password.length < 6) {
    throw new ApiError(400, "fullName, email, and password (min 6 chars) are required.");
  }

  const { user, token } = await authService.registerUser({
    fullName,
    email,
    phone,
    password,
    gender: req.body.gender || "",
    dateOfBirth: req.body.dateOfBirth || "",
    city: req.body.city || "Mumbai",
    state: req.body.state || "Maharashtra",
  });

  res.status(201).json({ success: true, message: "Account created successfully.", token, user });
});

export const login = asyncHandler(async (req, res) => {
  const email = (req.body.email || "").trim().toLowerCase();
  const password = req.body.password || "";
  if (!email || !password) throw new ApiError(400, "Email and password are required.");

  const { user, token } = await authService.loginUser({ email, password });
  res.json({ success: true, message: "Signed in successfully.", token, user });
});

export const getMe = asyncHandler(async (req, res) => {
  res.json({ success: true, user: req.user });
});

export const updateProfile = asyncHandler(async (req, res) => {
  const user = await authService.updateUserProfile(req.user, req.body, req.file || null);
  res.json({ success: true, message: "Profile updated successfully.", user });
});

export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword, confirmPassword } = req.body;
  if (!currentPassword || !newPassword) {
    throw new ApiError(400, "currentPassword and newPassword are required.");
  }
  if (newPassword.length < 6) {
    throw new ApiError(400, "New password must be at least 6 characters long.");
  }
  if (confirmPassword !== undefined && newPassword !== confirmPassword) {
    throw new ApiError(400, "New passwords do not match.");
  }

  await authService.changeUserPassword(req.user._id, { currentPassword, newPassword });
  res.json({ success: true, message: "Password updated successfully." });
});

export const updateSettings = asyncHandler(async (req, res) => {
  const user = await authService.updateUserSettings(req.user, req.body);
  res.json({ success: true, message: "Settings saved.", user });
});

export const forgotPassword = asyncHandler(async (req, res) => {
  const email = (req.body.email || "").trim().toLowerCase();
  if (!email) throw new ApiError(400, "Email is required.");

  const otp = await authService.createUserPasswordResetOtp(email);
  res.json({
    success: true,
    message: "If an account exists for this email, a 6-digit OTP has been sent.",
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

  await authService.resetUserPasswordWithOtp({ email, otp, newPassword });
  res.json({ success: true, message: "Password reset successfully. Please sign in." });
});

export const getRecentSearches = asyncHandler(async (req, res) => {
  res.json({ success: true, recentSearches: req.user.recentSearches || [] });
});

export const addRecentSearch = asyncHandler(async (req, res) => {
  const term = String(req.body.term || "").trim();
  if (!term) throw new ApiError(400, "Search term is required.");
  const recentSearches = await authService.addUserRecentSearch(req.user, term);
  res.json({ success: true, recentSearches });
});

export const deleteRecentSearch = asyncHandler(async (req, res) => {
  const term = req.params.term ? decodeURIComponent(req.params.term) : "";
  const recentSearches = await authService.removeUserRecentSearch(req.user, term);
  res.json({ success: true, recentSearches });
});

export const deleteAccount = asyncHandler(async (req, res) => {
  await authService.deleteUserAccount(req.user);
  res.json({ success: true, message: "Your YatraCore account has been permanently deleted." });
});
