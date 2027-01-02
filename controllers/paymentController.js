import { asyncHandler } from "../utils/helpers.js";
import { paymentService, bookingService } from "../services/index.js";

export const getPaymentConfig = asyncHandler(async (_req, res) => {
  res.json({ success: true, data: paymentService.getPublicPaymentConfig() });
});

export const getRefundPolicy = asyncHandler(async (_req, res) => {
  res.json({ success: true, data: paymentService.getRefundPolicy() });
});

export const createOrder = asyncHandler(async (req, res) => {
  const order = await paymentService.createRazorpayOrder(req.body, req.user || null);
  res.status(201).json({ success: true, data: order });
});

export const verifyPayment = asyncHandler(async (req, res) => {
  const { booking, pricing, eventTitle, totalPax, duplicate } =
    await paymentService.verifyAndConfirmPayment(
      req.body,
      req.user || null,
      bookingService.createBooking
    );
  res.status(duplicate ? 200 : 201).json({
    success: true,
    duplicate: Boolean(duplicate),
    message: duplicate
      ? `Booking ${booking.id} was already confirmed.`
      : `${eventTitle} (${String(totalPax).padStart(2, "0")} tickets) confirmed via Razorpay.`,
    data: booking,
    pricing,
  });
});

export const webhook = asyncHandler(async (req, res) => {
  const signature = req.headers["x-razorpay-signature"];
  const result = await paymentService.handleRazorpayWebhook({
    rawBody: req.rawBody || JSON.stringify(req.body || {}),
    signature,
    body: req.body,
  });
  res.json({ success: true, ...result });
});

export const getPaymentDetails = asyncHandler(async (req, res) => {
  const payment = await paymentService.fetchRazorpayPayment(req.params.paymentId);
  res.json({ success: true, data: payment });
});

export const getRefundStatus = asyncHandler(async (req, res) => {
  const refund = await paymentService.fetchRazorpayRefund(req.params.refundId);
  res.json({ success: true, data: refund });
});

export const listPaymentsAdmin = asyncHandler(async (req, res) => {
  const { payments, total, page, totalPages, summary } =
    await paymentService.listPaymentsAdmin(req.query);
  res.json({
    success: true,
    count: payments.length,
    total,
    page,
    totalPages,
    summary,
    data: payments,
  });
});

export const listRefundsAdmin = asyncHandler(async (req, res) => {
  const { refunds, total, page, totalPages, summary } =
    await paymentService.listRefundsAdmin(req.query);
  res.json({
    success: true,
    count: refunds.length,
    total,
    page,
    totalPages,
    summary,
    data: refunds,
  });
});
