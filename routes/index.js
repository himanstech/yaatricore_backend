import express from "express";
import * as siteCtrl from "../controllers/siteController.js";
import { createLead } from "../controllers/leadController.js";
import { protectAdmin } from "../middleware/auth.js";

import authRoutes from "./authRoutes.js";
import adminRoutes from "./adminRoutes.js";
import eventRoutes from "./eventRoutes.js";
import hostRoutes from "./hostRoutes.js";
import cityRoutes from "./cityRoutes.js";
import bookingRoutes from "./bookingRoutes.js";
import paymentRoutes from "./paymentRoutes.js";
import blogRoutes from "./blogRoutes.js";
import faqRoutes from "./faqRoutes.js";
import testimonialRoutes from "./testimonialRoutes.js";
import leadRoutes from "./leadRoutes.js";
import supportRoutes from "./supportRoutes.js";
import { uploadRouter, mediaRouter } from "./uploadRoutes.js";

const router = express.Router();

router.get("/health", siteCtrl.healthCheck);
router.get("/config/meta", siteCtrl.getMetaConfig);
router.get("/home", siteCtrl.getHomeData);

router.get("/docs", (_req, res) => {
  res.json({
    service: "YatraCore Full Backend API (ES6 Modules + Service Layer)",
    version: "1.0.0",
    storage: { database: "MongoDB Atlas (yatracore)", images: "Cloudinary" },
    endpoints: {
      health: "GET /api/health",
      configMeta: "GET /api/config/meta",
      homeAggregate: "GET /api/home?city=Mumbai",
      customerAuth: [
        "POST /api/auth/register",
        "POST /api/auth/login",
        "GET /api/auth/me",
        "PUT /api/auth/profile (multipart avatar or avatarUrl)",
        "PUT /api/auth/password",
        "PUT /api/auth/settings",
        "POST /api/auth/forgot-password",
        "POST /api/auth/reset-password",
        "DELETE /api/auth/account",
        "GET|POST|DELETE /api/auth/recent-searches",
      ],
      adminAuth: [
        "POST /api/admin/auth/login",
        "POST /api/admin/auth/logout",
        "GET /api/admin/auth/me",
        "PUT /api/admin/auth/profile (multipart avatar or avatarUrl)",
        "PUT /api/admin/auth/password",
        "POST /api/admin/auth/forgot-password",
        "POST /api/admin/auth/reset-password",
        "GET /api/admin/dashboard",
      ],
      events: [
        "GET /api/events?category=&subcategory=&city=&status=&search=&featured=&sort=&page=&limit=",
        "GET /api/events/:id",
        "POST /api/events (Admin)",
        "PUT /api/events/:id (Admin)",
        "PATCH /api/events/:id/status (Admin)",
        "DELETE /api/events/:id (Admin)",
      ],
      hosts: [
        "GET /api/hosts?status=&search=",
        "GET /api/hosts/:id",
        "POST /api/hosts (Admin)",
        "PUT /api/hosts/:id (Admin)",
        "DELETE /api/hosts/:id (Admin)",
      ],
      bookings: [
        "POST /api/bookings/calculate-price",
        "POST /api/bookings",
        "GET /api/bookings/my?tab=upcoming|past|cancelled (User)",
        "GET /api/bookings/:id",
        "GET /api/bookings/:id/refund-preview (Owner or Admin)",
        "POST /api/bookings/cancel-request",
        "POST /api/bookings/:id/cancel-request",
        "DELETE /api/bookings/:id/cancel-request",
        "GET /api/bookings?status=&eventId=&search= (Admin)",
        "GET /api/bookings/export/csv (Admin)",
        "POST /api/bookings/:id/refund (Admin — executes Razorpay refund)",
        "PATCH /api/bookings/:id/status (Admin)",
        "POST /api/bookings/bulk-message (Admin)",
        "DELETE /api/bookings/:id (Admin)",
      ],
      payments: [
        "GET /api/payments/config (Public — keyId & enabled status)",
        "GET /api/payments/refund-policy (Public — tiered refund rules)",
        "POST /api/payments/create-order (Create Razorpay order + Payment doc)",
        "POST /api/payments/verify (Verify HMAC signature, update Payment & create Booking)",
        "POST /api/payments/webhook (Razorpay webhook — HMAC verified)",
        "GET /api/payments (Admin — list Payment collection records)",
        "GET /api/payments/refunds (Admin — list Refund collection records)",
        "GET /api/payments/:paymentId (Admin — live Razorpay payment lookup)",
        "GET /api/payments/refunds/:refundId (Admin — live Razorpay refund lookup)",
      ],
      blogs: [
        "GET /api/blogs?category=&city=&status=&featured=&tag=&search=",
        "GET /api/blogs/:idOrSlug",
        "POST /api/blogs (Admin)",
        "PUT /api/blogs/:idOrSlug (Admin)",
        "PATCH /api/blogs/:idOrSlug/status (Admin)",
        "DELETE /api/blogs/:idOrSlug (Admin)",
      ],
      faqs: [
        "GET /api/faqs?tab=",
        "POST /api/faqs/tabs (Admin)",
        "DELETE /api/faqs/tabs/:name (Admin)",
        "POST /api/faqs (Admin)",
        "PUT /api/faqs/:id (Admin)",
        "DELETE /api/faqs/:id (Admin)",
      ],
      testimonials: [
        "GET /api/testimonials?status=&category=&eventId=&location=",
        "GET /api/testimonials/:id",
        "POST /api/testimonials (Admin)",
        "PUT /api/testimonials/:id (Admin)",
        "DELETE /api/testimonials/:id (Admin)",
      ],
      leads: [
        "POST /api/crm/leads (Website exact path)",
        "POST /api/leads",
        "GET /api/leads (Admin)",
        "GET /api/leads/:id (Admin)",
        "PATCH /api/leads/:id/status (Admin)",
        "POST /api/leads/:id/message (Admin)",
        "DELETE /api/leads/:id (Admin)",
      ],
      support: [
        "POST /api/support",
        "GET /api/support/my (User)",
        "GET /api/support (Admin)",
        "GET /api/support/:id",
        "PATCH /api/support/:id/status (Admin)",
        "DELETE /api/support/:id (Admin)",
      ],
      newsletter: [
        "POST /api/newsletter/subscribe",
        "POST /api/newsletter/unsubscribe",
        "GET /api/newsletter (Admin)",
      ],
      notifications: [
        "POST /api/notifications/admin-email (Website exact path)",
        "GET /api/notifications (Admin)",
      ],
      uploadsAndMedia: [
        "POST /api/uploads/image (multipart field: image)",
        "POST /api/uploads/file (multipart field: file)",
        "POST /api/uploads/images (Admin, multipart field: images, max 10)",
        "POST /api/uploads/from-url (Admin)",
        "DELETE /api/uploads/:publicId (Admin)",
        "GET /api/media (Admin)",
        "POST /api/media (Admin)",
        "DELETE /api/media/:id (Admin)",
      ],
    },
  });
});

router.use("/auth", authRoutes);
router.use("/admin", adminRoutes);
router.use("/events", eventRoutes);
router.use("/hosts", hostRoutes);
router.use("/cities", cityRoutes);
router.use("/bookings", bookingRoutes);
router.use("/payments", paymentRoutes);
router.use("/blogs", blogRoutes);
router.use("/faqs", faqRoutes);
router.use("/testimonials", testimonialRoutes);
router.use("/leads", leadRoutes);
router.use("/support", supportRoutes);
router.use("/uploads", uploadRouter);
router.use("/media", mediaRouter);

router.post("/crm/leads", createLead);
router.post("/notifications/admin-email", siteCtrl.sendAdminEmailLog);
router.get("/notifications", protectAdmin, siteCtrl.listNotifications);

router.post("/newsletter/subscribe", siteCtrl.subscribeNewsletter);
router.post("/newsletter/unsubscribe", siteCtrl.unsubscribeNewsletter);
router.get("/newsletter", protectAdmin, siteCtrl.listSubscribers);

export default router;
