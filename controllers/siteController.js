import { ApiError, asyncHandler } from "../utils/helpers.js";
import { siteService } from "../services/index.js";

export const healthCheck = asyncHandler(async (_req, res) => {
  const { db, cloudinary } = await siteService.getHealthStatus();
  res.status(db.state === "connected" ? 200 : 503).json({
    success: db.state === "connected",
    service: "YatraCore Backend API",
    timestamp: new Date().toISOString(),
    mongodb: db,
    cloudinary,
  });
});

export const getMetaConfig = asyncHandler(async (_req, res) => {
  const data = await siteService.getMetaConfig();
  res.json({ success: true, data });
});

export const getHomeData = asyncHandler(async (req, res) => {
  const city = req.query.city || "Mumbai";
  const data = await siteService.getHomeBundle(city);
  res.json({ success: true, city, data });
});

export const subscribeNewsletter = asyncHandler(async (req, res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new ApiError(400, "A valid email address is required.");
  }
  const sub = await siteService.subscribeNewsletter(email, req.body.city || "Mumbai");
  res.status(201).json({
    success: true,
    message: "You will get early access to new trips and mixers.",
    data: sub,
  });
});

export const unsubscribeNewsletter = asyncHandler(async (req, res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  if (!email) throw new ApiError(400, "Email is required.");
  await siteService.unsubscribeNewsletter(email);
  res.json({ success: true, message: "Unsubscribed successfully." });
});

export const listSubscribers = asyncHandler(async (req, res) => {
  const subs = await siteService.listNewsletterSubscribers(req.query.status);
  res.json({ success: true, count: subs.length, data: subs });
});

export const sendAdminEmailLog = asyncHandler(async (req, res) => {
  if (!req.body.subject && !req.body.body) {
    throw new ApiError(400, "subject or body is required.");
  }
  const log = await siteService.logAdminEmail(req.body);
  res.status(201).json({
    success: true,
    message: `Admin notification logged for ${log.to}.`,
    data: log,
  });
});

export const listNotifications = asyncHandler(async (req, res) => {
  const logs = await siteService.listNotificationLogs(req.query);
  res.json({ success: true, count: logs.length, data: logs });
});

export const getAdminDashboard = asyncHandler(async (_req, res) => {
  const data = await siteService.getAdminDashboardStats();
  res.json({ success: true, data });
});
