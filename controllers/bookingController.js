import { ApiError, asyncHandler, escapeCsvCell } from "../utils/helpers.js";
import { bookingService } from "../services/index.js";

export const previewPrice = asyncHandler(async (req, res) => {
  const pricing = await bookingService.previewBookingPrice(req.body);
  res.json({ success: true, data: pricing });
});

export const createBooking = asyncHandler(async (req, res) => {
  const { booking, pricing, eventTitle, totalPax } = await bookingService.createBooking(
    req.body,
    req.user || null
  );
  res.status(201).json({
    success: true,
    message: `${eventTitle} (${String(totalPax).padStart(2, "0")} tickets) confirmed.`,
    data: booking,
    pricing,
  });
});

export const getMyBookings = asyncHandler(async (req, res) => {
  const bookings = await bookingService.getBookingsForUser(req.user, req.query.tab);
  res.json({ success: true, count: bookings.length, data: bookings });
});

export const getBooking = asyncHandler(async (req, res) => {
  const booking = await bookingService.getBookingByIdentifier(req.params.id, {
    user: req.user || null,
    isAdmin: Boolean(req.admin),
  });
  res.json({ success: true, data: booking });
});

export const requestCancellation = asyncHandler(async (req, res) => {
  const bookingId = req.params.id || req.body.bookingId;
  if (!bookingId) throw new ApiError(400, "bookingId is required.");

  const booking = await bookingService.requestCancellation(bookingId, req.body, {
    user: req.user || null,
    isAdmin: Boolean(req.admin),
  });
  res.json({
    success: true,
    message: `Cancellation request ${booking.cancelRequest.requestId} submitted for ${booking.id}.`,
    data: booking,
    cancelRequest: booking.cancelRequest,
  });
});

export const rejectCancellation = asyncHandler(async (req, res) => {
  const booking = await bookingService.rejectCancellation(
    req.params.id,
    {
      reason: req.body?.reason || "",
      note: req.body?.note || "",
    },
    req.admin || null
  );
  res.json({
    success: true,
    message: `Cancellation request ${booking.cancelRequest?.requestId || ""} rejected. Booking ${booking.id} remains ${booking.status}.`,
    data: booking,
    cancelRequest: booking.cancelRequest,
  });
});

export const withdrawCancellation = asyncHandler(async (req, res) => {
  const booking = await bookingService.withdrawCancellation(req.params.id, {
    user: req.user || null,
    isAdmin: Boolean(req.admin),
  });
  res.json({
    success: true,
    message: `Your booking ${booking.id} remains confirmed.`,
    data: booking,
  });
});

export const listBookingsAdmin = asyncHandler(async (req, res) => {
  const { bookings, total, page, totalPages, summary } =
    await bookingService.listBookingsAdmin(req.query);
  res.json({
    success: true,
    count: bookings.length,
    total,
    page,
    totalPages,
    summary,
    data: bookings,
  });
});

export const exportBookingsCsv = asyncHandler(async (req, res) => {
  const bookings = await bookingService.getBookingsForExport(req.query);
  const header =
    "Booking ID,Payment ID,Customer,Email,Event,Pax,Base Amount,GST (5%),Total Amount,Method,Status,Date";
  const rows = bookings.map((b) =>
    [
      b.id, b.paymentId, b.customer, b.email, b.eventTitle || "Deleted Event",
      b.pax, b.baseAmount, b.gstAmount, b.totalAmount, b.method, b.status, b.date,
    ]
      .map(escapeCsvCell)
      .join(",")
  );

  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", 'attachment; filename="yatracore_payment_records.csv"');
  res.send([header, ...rows].join("\n"));
});

export const getRefundPreview = asyncHandler(async (req, res) => {
  const preview = await bookingService.getRefundPreview(req.params.id, {
    user: req.user || null,
    isAdmin: Boolean(req.admin),
  });
  res.json({ success: true, data: preview });
});

export const processRefund = asyncHandler(async (req, res) => {
  const { booking, refund, refundAmount, razorpayRefundId, policyTier, percentage } =
    await bookingService.processBookingRefund(req.params.id, {
      ...req.body,
      initiatedBy: req.admin?.email || "admin",
    });
  res.json({
    success: true,
    message:
      refundAmount > 0
        ? `₹${refundAmount.toLocaleString("en-IN")} (${percentage}%) refunded to ${booking.customer} (${booking.id})${razorpayRefundId ? ` via Razorpay (${razorpayRefundId})` : ""}.`
        : `Booking ${booking.id} cancelled under ${policyTier} (₹0 refundable).`,
    data: booking,
    refund: refund?.toJSON ? refund.toJSON() : {
      refundAmount,
      razorpayRefundId,
      policyTier,
      percentage,
    },
  });
});

export const updateBookingStatus = asyncHandler(async (req, res) => {
  const booking = await bookingService.updateBookingStatus(req.params.id, req.body.status);
  res.json({
    success: true,
    message: `Booking ${booking.id} updated to ${booking.status}.`,
    data: booking,
  });
});

export const bulkMessageBookings = asyncHandler(async (req, res) => {
  const { bookingIds = [], channel = "email", subject = "", message = "" } = req.body;
  if (!Array.isArray(bookingIds) || !bookingIds.length) {
    throw new ApiError(400, "bookingIds array is required.");
  }
  if (!["email", "whatsapp"].includes(channel)) {
    throw new ApiError(400, "channel must be email or whatsapp.");
  }

  const { sentAt, count } = await bookingService.bulkMessageBookings({
    bookingIds,
    channel,
    subject,
    message,
  });
  res.json({
    success: true,
    message: `Delivered to ${count} recipient(s) at ${sentAt}.`,
    sentAt,
    count,
  });
});

export const deletePendingBooking = asyncHandler(async (req, res) => {
  const booking = await bookingService.deleteBooking(req.params.id);
  res.json({ success: true, message: `Booking ${booking.id} was removed.` });
});
