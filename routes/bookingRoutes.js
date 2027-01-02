import express from "express";
import * as bookingCtrl from "../controllers/bookingController.js";
import { protectAdmin, protectUser, optionalUser, optionalAdmin } from "../middleware/auth.js";

const router = express.Router();

router.post("/calculate-price", bookingCtrl.previewPrice);
router.post("/cancel-request", optionalUser, optionalAdmin, bookingCtrl.requestCancellation);
router.post("/bulk-message", protectAdmin, bookingCtrl.bulkMessageBookings);
router.get("/export/csv", protectAdmin, bookingCtrl.exportBookingsCsv);
router.get("/my", protectUser, bookingCtrl.getMyBookings);

router.post("/", optionalUser, bookingCtrl.createBooking);
router.get("/", protectAdmin, bookingCtrl.listBookingsAdmin);

router.get("/:id", optionalUser, optionalAdmin, bookingCtrl.getBooking);
router.post("/:id/cancel-request", optionalUser, optionalAdmin, bookingCtrl.requestCancellation);
router.post("/:id/cancel-request/reject", protectAdmin, bookingCtrl.rejectCancellation);
router.delete("/:id/cancel-request", optionalUser, optionalAdmin, bookingCtrl.withdrawCancellation);
router.get("/:id/refund-preview", optionalUser, optionalAdmin, bookingCtrl.getRefundPreview);
router.post("/:id/refund", protectAdmin, bookingCtrl.processRefund);
router.patch("/:id/status", protectAdmin, bookingCtrl.updateBookingStatus);
router.delete("/:id", protectAdmin, bookingCtrl.deletePendingBooking);

export default router;
