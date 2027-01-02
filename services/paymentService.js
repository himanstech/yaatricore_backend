import { Booking, Event, NotificationLog, Payment, Refund } from "../models/index.js";
import { env } from "../config/env.js";
import { REFUND_POLICY } from "../config/constants.js";
import {
  extractRazorpayErrorMessage,
  getRazorpayClient,
  isRazorpayConfigured,
  mapRazorpayMethod,
  verifyPaymentSignature,
  verifyWebhookSignature,
} from "../config/razorpay.js";
import { ApiError, calculateBookingPrice, generateId, isValidObjectId } from "../utils/helpers.js";
import { emitAdmin, emitDashboardRefresh, emitUser } from "../config/socket.js";
import { isEventPast } from "./eventService.js";

function parseDateOnly(dateStr) {
  if (!dateStr) return null;
  const iso = String(dateStr).slice(0, 10);
  const parts = iso.split("-").map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return null;
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

export function getPublicPaymentConfig() {
  return {
    enabled: isRazorpayConfigured(),
    keyId: env.razorpay.keyId || "",
    currency: "INR",
    webhookConfigured: Boolean(env.razorpay.webhookSecret),
  };
}

export function getRefundPolicy() {
  return REFUND_POLICY;
}

export function calculateRefundEligibility(booking, event = null) {
  const totalPaid = Number(booking?.totalAmount || 0);
  const eventDateStr = booking?.eventDate || event?.startDate || "";
  const eventDate = parseDateOnly(eventDateStr);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  let daysUntilEvent = null;
  if (eventDate) {
    daysUntilEvent = Math.round((eventDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  }

  let matchedTier = REFUND_POLICY.tiers[0];
  if (daysUntilEvent !== null) {
    matchedTier =
      REFUND_POLICY.tiers.find((t) => {
        const minOk = daysUntilEvent >= t.minDaysBefore;
        const maxOk = t.maxDaysBefore === null || daysUntilEvent <= t.maxDaysBefore;
        return minOk && maxOk;
      }) || REFUND_POLICY.tiers[REFUND_POLICY.tiers.length - 1];
  }

  const percentage = matchedTier.percentage;
  const refundAmount = Math.round((totalPaid * percentage) / 100);
  const cancellationFee = Math.max(0, totalPaid - refundAmount);
  const isRazorpayPayment = Boolean(booking?.razorpayOrderId && booking?.paymentId);

  return {
    eligible: refundAmount > 0,
    alreadyRefunded: booking?.status === "Refunded",
    alreadyCancelled: ["Refunded", "Cancelled"].includes(booking?.status),
    daysUntilEvent,
    eventDate: eventDateStr,
    eventPolicy: event?.policy || "",
    tierId: matchedTier.id,
    policyTier: matchedTier.label,
    description: matchedTier.description,
    percentage,
    totalPaid,
    refundAmount,
    cancellationFee,
    timelineText: REFUND_POLICY.timelineText,
    method: booking?.method || "Razorpay",
    paymentId: booking?.paymentId || "",
    razorpayOrderId: booking?.razorpayOrderId || "",
    isRazorpayPayment,
    organiserTier: REFUND_POLICY.organiserCancellation,
  };
}

export async function createRazorpayOrder(payload, user = null) {
  const { eventId, pax, qty, maleCount = 0, femaleCount = 0 } = payload;
  if (!eventId) throw new ApiError(400, "eventId is required.");

  const event = isValidObjectId(eventId)
    ? await Event.findById(eventId)
    : await Event.findOne({ id: eventId });
  if (!event) throw new ApiError(404, "Event not found.");
  if (["Live", "Sold Out"].includes(event.status) && isEventPast(event)) {
    event.status = "Closed";
    await event.save();
    throw new ApiError(400, "This event has already ended and is closed for bookings.");
  }
  if (event.status !== "Live") {
    throw new ApiError(400, `Event is currently "${event.status}" and not open for bookings.`);
  }

  const totalPax = Math.max(
    1,
    Number(pax ?? qty ?? (Number(maleCount) + Number(femaleCount) || 1))
  );

  if (event.seatsLeft < totalPax) {
    throw new ApiError(400, `Only ${event.seatsLeft} seat(s) left for this event.`);
  }

  const pricing = calculateBookingPrice({
    qty: totalPax,
    maleCount: Number(maleCount || 0),
    femaleCount: Number(femaleCount || 0),
    event,
  });

  if (pricing.totalAmount <= 0) {
    throw new ApiError(400, "Order amount must be greater than ₹0.");
  }

  const customerEmail = (payload.email || user?.email || "").trim().toLowerCase();
  const customerName = payload.customer || payload.name || user?.fullName || "Guest Traveller";
  const customerPhone = (payload.phone || payload.mobile || user?.phone || "").trim();

  const razorpay = getRazorpayClient();
  const receipt = `yc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const amountPaise = Math.round(pricing.totalAmount * 100);
  const orderNotes = {
    eventId: event.id,
    eventTitle: String(event.title || "").slice(0, 80),
    customer: String(customerName).slice(0, 60),
    email: customerEmail.slice(0, 80),
    pax: String(totalPax),
    maleCount: String(Number(maleCount || 0)),
    femaleCount: String(Number(femaleCount || 0)),
  };

  let order;
  try {
    order = await razorpay.orders.create({
      amount: amountPaise,
      currency: "INR",
      receipt,
      notes: orderNotes,
    });
  } catch (err) {
    throw new ApiError(
      502,
      extractRazorpayErrorMessage(err, "Failed to create Razorpay order.")
    );
  }

  // Persist Payment record immediately so created / abandoned / failed orders are tracked
  const paymentDoc = await Payment.create({
    id: generateId("PAY"),
    event: event._id,
    eventId: event.id,
    eventTitle: event.title,
    user: user?._id || null,
    customer: customerName,
    email: customerEmail,
    phone: customerPhone,
    pax: totalPax,
    maleCount: Number(maleCount || 0),
    femaleCount: Number(femaleCount || 0),
    baseAmount: pricing.baseAmount,
    platformFee: pricing.platformFee,
    gstOnFee: pricing.gstOnFee,
    gstAmount: pricing.gstAmount,
    roundOff: pricing.roundOff,
    amount: pricing.totalAmount,
    amountPaise,
    currency: order.currency || "INR",
    provider: "razorpay",
    receipt: order.receipt || receipt,
    razorpayOrderId: order.id,
    status: "created",
    notes: orderNotes,
    gatewayPayload: order,
  });

  return {
    paymentRecordId: paymentDoc.id,
    orderId: order.id,
    receipt: order.receipt,
    amount: order.amount,
    amountInr: pricing.totalAmount,
    currency: order.currency || "INR",
    keyId: env.razorpay.keyId,
    pricing,
    event: {
      id: event.id,
      title: event.title,
      city: event.city,
      startDate: event.startDate,
    },
    pax: totalPax,
  };
}

export async function verifyAndConfirmPayment(payload, user = null, createBookingFn) {
  const {
    razorpay_order_id,
    razorpay_payment_id,
    razorpay_signature,
    orderId,
    paymentId,
    signature,
  } = payload;

  const finalOrderId = razorpay_order_id || orderId;
  const finalPaymentId = razorpay_payment_id || paymentId;
  const finalSignature = razorpay_signature || signature;

  if (!finalOrderId || !finalPaymentId || !finalSignature) {
    throw new ApiError(
      400,
      "razorpay_order_id, razorpay_payment_id, and razorpay_signature are required."
    );
  }

  const existing = await Booking.findOne({
    $or: [{ paymentId: finalPaymentId }, { razorpayOrderId: finalOrderId }],
  });
  if (existing) {
    return {
      booking: existing,
      pricing: null,
      eventTitle: existing.eventTitle,
      totalPax: existing.pax,
      duplicate: true,
    };
  }

  const isValid = verifyPaymentSignature({
    orderId: finalOrderId,
    paymentId: finalPaymentId,
    signature: finalSignature,
  });
  if (!isValid) {
    await Payment.findOneAndUpdate(
      { razorpayOrderId: finalOrderId },
      {
        $set: {
          status: "failed",
          razorpayPaymentId: finalPaymentId,
          errorCode: "INVALID_SIGNATURE",
          errorDescription: "Razorpay HMAC signature verification failed.",
          failedAt: new Date(),
        },
      }
    );
    throw new ApiError(400, "Invalid Razorpay payment signature. Payment could not be verified.");
  }

  const razorpay = getRazorpayClient();
  let payment;
  try {
    payment = await razorpay.payments.fetch(finalPaymentId);
  } catch (err) {
    throw new ApiError(
      502,
      extractRazorpayErrorMessage(err, "Unable to verify payment with Razorpay.")
    );
  }

  if (payment.order_id && payment.order_id !== finalOrderId) {
    throw new ApiError(400, "Payment does not match the provided Razorpay order.");
  }
  if (!["captured", "authorized"].includes(payment.status)) {
    await Payment.findOneAndUpdate(
      { razorpayOrderId: finalOrderId },
      {
        $set: {
          status: "failed",
          razorpayPaymentId: finalPaymentId,
          errorCode: payment.error_code || "",
          errorReason: payment.error_reason || "",
          errorDescription: payment.error_description || `Payment status: ${payment.status}`,
          gatewayPayload: payment,
          failedAt: new Date(),
        },
      }
    );
    throw new ApiError(400, `Payment is not completed (status: ${payment.status}).`);
  }

  const notes = payment.notes || {};
  const eventId = payload.eventId || notes.eventId;
  const totalPax = Number(payload.pax ?? payload.qty ?? notes.pax ?? 1);
  const maleCount = Number(payload.maleCount ?? notes.maleCount ?? 0);
  const femaleCount = Number(payload.femaleCount ?? notes.femaleCount ?? 0);

  if (!eventId) {
    throw new ApiError(400, "eventId is required to finalize the booking.");
  }

  const method = mapRazorpayMethod(payment);

  let paymentDoc = await Payment.findOne({ razorpayOrderId: finalOrderId });
  if (paymentDoc) {
    paymentDoc.razorpayPaymentId = finalPaymentId;
    paymentDoc.razorpaySignature = finalSignature;
    paymentDoc.signatureVerified = true;
    paymentDoc.status = payment.status === "captured" ? "captured" : "authorized";
    paymentDoc.method = method;
    paymentDoc.rawMethod = payment.method || "";
    paymentDoc.vpa = payment.vpa || "";
    paymentDoc.bank = payment.bank || "";
    paymentDoc.wallet = payment.wallet || "";
    paymentDoc.cardNetwork = payment.card?.network || "";
    paymentDoc.cardLast4 = payment.card?.last4 || "";
    paymentDoc.gatewayPayload = payment;
    paymentDoc.capturedAt = new Date();
    await paymentDoc.save();
  }

  const bookingResult = await createBookingFn(
    {
      ...payload,
      eventId,
      pax: totalPax,
      maleCount,
      femaleCount,
      paymentId: finalPaymentId,
      paymentDocId: paymentDoc?._id || null,
      razorpayOrderId: finalOrderId,
      razorpaySignature: finalSignature,
      razorpayPaymentStatus: payment.status,
      currency: payment.currency || "INR",
      method,
      status: "Paid",
    },
    user
  );

  // Link Payment <-> Booking bidirectionally
  if (paymentDoc) {
    paymentDoc.booking = bookingResult.booking._id;
    paymentDoc.bookingId = bookingResult.booking.id;
    await paymentDoc.save();
  } else {
    paymentDoc = await Payment.create({
      id: generateId("PAY"),
      booking: bookingResult.booking._id,
      bookingId: bookingResult.booking.id,
      event: bookingResult.booking.event,
      eventId: bookingResult.booking.eventId,
      eventTitle: bookingResult.booking.eventTitle,
      user: user?._id || null,
      customer: bookingResult.booking.customer,
      email: bookingResult.booking.email,
      phone: bookingResult.booking.phone,
      pax: bookingResult.booking.pax,
      maleCount: bookingResult.booking.maleCount,
      femaleCount: bookingResult.booking.femaleCount,
      baseAmount: bookingResult.booking.baseAmount,
      platformFee: bookingResult.booking.platformFee,
      gstOnFee: bookingResult.booking.gstOnFee,
      gstAmount: bookingResult.booking.gstAmount,
      roundOff: bookingResult.booking.roundOff,
      amount: bookingResult.booking.totalAmount,
      amountPaise: Math.round(Number(bookingResult.booking.totalAmount) * 100),
      currency: payment.currency || "INR",
      provider: "razorpay",
      razorpayOrderId: finalOrderId,
      razorpayPaymentId: finalPaymentId,
      razorpaySignature: finalSignature,
      signatureVerified: true,
      method,
      rawMethod: payment.method || "",
      vpa: payment.vpa || "",
      bank: payment.bank || "",
      wallet: payment.wallet || "",
      cardNetwork: payment.card?.network || "",
      cardLast4: payment.card?.last4 || "",
      status: payment.status === "captured" ? "captured" : "authorized",
      gatewayPayload: payment,
      capturedAt: new Date(),
    });
    bookingResult.booking.payment = paymentDoc._id;
    await bookingResult.booking.save();
  }

  const expectedPaise = Math.round(Number(bookingResult.pricing.totalAmount) * 100);
  if (Math.abs(Number(payment.amount) - expectedPaise) > 100) {
    await NotificationLog.create({
      channel: "email",
      to: env.defaults.adminNotificationEmail || "admin@yatracore.in",
      from: "noreply@yatracore.in",
      subject: `[Payment Amount Mismatch] ${bookingResult.booking.id}`,
      body: `Razorpay payment ${finalPaymentId} captured ${payment.amount} paise, expected ${expectedPaise} paise.`,
      context: "payment_mismatch",
      relatedId: bookingResult.booking.id,
      status: "Logged",
    });
  }

  return bookingResult;
}

export async function initiateRazorpayRefund({
  paymentId,
  amountInr,
  speed = "normal",
  notes = {},
}) {
  const razorpay = getRazorpayClient();
  try {
    const refund = await razorpay.payments.refund(paymentId, {
      amount: Math.round(Number(amountInr) * 100),
      speed: speed === "optimum" ? "optimum" : "normal",
      notes,
    });
    return refund;
  } catch (err) {
    throw new ApiError(
      400,
      extractRazorpayErrorMessage(err, "Razorpay refund failed.")
    );
  }
}

export async function listPaymentsAdmin(query = {}) {
  const { status, provider, search, page = 1, limit = 50 } = query;
  const filter = {};
  if (status && status !== "All") filter.status = status;
  if (provider && provider !== "All") filter.provider = provider;
  if (search && search.trim()) {
    const q = search.trim();
    filter.$or = [
      { id: { $regex: q, $options: "i" } },
      { bookingId: { $regex: q, $options: "i" } },
      { razorpayOrderId: { $regex: q, $options: "i" } },
      { razorpayPaymentId: { $regex: q, $options: "i" } },
      { customer: { $regex: q, $options: "i" } },
      { email: { $regex: q, $options: "i" } },
      { eventTitle: { $regex: q, $options: "i" } },
    ];
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(200, Math.max(1, parseInt(limit, 10) || 50));
  const skip = (pageNum - 1) * limitNum;

  const [payments, total, summaryAgg] = await Promise.all([
    Payment.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limitNum),
    Payment.countDocuments(filter),
    Payment.aggregate([
      {
        $group: {
          _id: "$status",
          count: { $sum: 1 },
          amount: { $sum: "$amount" },
          refunded: { $sum: "$amountRefunded" },
        },
      },
    ]),
  ]);

  const summary = {
    capturedAmount: 0,
    refundedAmount: 0,
    failedCount: 0,
    createdCount: 0,
    capturedCount: 0,
  };
  summaryAgg.forEach((row) => {
    summary.refundedAmount += row.refunded || 0;
    if (["captured", "authorized", "partially_refunded", "refunded"].includes(row._id)) {
      summary.capturedAmount += row.amount || 0;
      summary.capturedCount += row.count;
    } else if (row._id === "failed") {
      summary.failedCount += row.count;
    } else if (row._id === "created") {
      summary.createdCount += row.count;
    }
  });

  return { payments, total, page: pageNum, totalPages: Math.ceil(total / limitNum), summary };
}

export async function listRefundsAdmin(query = {}) {
  const { status, provider, search, page = 1, limit = 50 } = query;
  const filter = {};
  if (status && status !== "All") filter.status = status;
  if (provider && provider !== "All") filter.provider = provider;
  if (search && search.trim()) {
    const q = search.trim();
    filter.$or = [
      { id: { $regex: q, $options: "i" } },
      { bookingId: { $regex: q, $options: "i" } },
      { paymentId: { $regex: q, $options: "i" } },
      { razorpayRefundId: { $regex: q, $options: "i" } },
      { customer: { $regex: q, $options: "i" } },
      { email: { $regex: q, $options: "i" } },
      { eventTitle: { $regex: q, $options: "i" } },
    ];
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(200, Math.max(1, parseInt(limit, 10) || 50));
  const skip = (pageNum - 1) * limitNum;

  const [refunds, total, summaryAgg] = await Promise.all([
    Refund.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limitNum),
    Refund.countDocuments(filter),
    Refund.aggregate([
      {
        $group: {
          _id: "$status",
          count: { $sum: 1 },
          amount: { $sum: "$amount" },
        },
      },
    ]),
  ]);

  const summary = {
    processedAmount: 0,
    processedCount: 0,
    pendingCount: 0,
    failedCount: 0,
  };
  summaryAgg.forEach((row) => {
    if (row._id === "processed") {
      summary.processedAmount += row.amount || 0;
      summary.processedCount += row.count;
    } else if (row._id === "pending") {
      summary.pendingCount += row.count;
    } else if (row._id === "failed") {
      summary.failedCount += row.count;
    }
  });

  return { refunds, total, page: pageNum, totalPages: Math.ceil(total / limitNum), summary };
}

export async function fetchRazorpayPayment(paymentId) {
  const razorpay = getRazorpayClient();
  try {
    return await razorpay.payments.fetch(paymentId);
  } catch (err) {
    throw new ApiError(
      400,
      extractRazorpayErrorMessage(err, "Unable to fetch Razorpay payment.")
    );
  }
}

export async function fetchRazorpayRefund(refundId) {
  const razorpay = getRazorpayClient();
  try {
    return await razorpay.refunds.fetch(refundId);
  } catch (err) {
    throw new ApiError(
      400,
      extractRazorpayErrorMessage(err, "Unable to fetch Razorpay refund.")
    );
  }
}

export async function handleRazorpayWebhook({ rawBody, signature, body }) {
  if (!env.razorpay.webhookSecret) {
    throw new ApiError(503, "RAZORPAY_WEBHOOK_SECRET is not configured.");
  }
  const valid = verifyWebhookSignature(rawBody, signature);
  if (!valid) {
    throw new ApiError(400, "Invalid Razorpay webhook signature.");
  }

  const eventType = body?.event || "";
  const paymentEntity = body?.payload?.payment?.entity;
  const refundEntity = body?.payload?.refund?.entity;

  if (eventType === "payment.captured" && paymentEntity) {
    await Payment.findOneAndUpdate(
      {
        $or: [
          { razorpayPaymentId: paymentEntity.id },
          ...(paymentEntity.order_id ? [{ razorpayOrderId: paymentEntity.order_id }] : []),
        ],
      },
      {
        $set: {
          razorpayPaymentId: paymentEntity.id,
          status: "captured",
          method: mapRazorpayMethod(paymentEntity),
          rawMethod: paymentEntity.method || "",
          vpa: paymentEntity.vpa || "",
          bank: paymentEntity.bank || "",
          wallet: paymentEntity.wallet || "",
          cardNetwork: paymentEntity.card?.network || "",
          cardLast4: paymentEntity.card?.last4 || "",
          gatewayPayload: paymentEntity,
          capturedAt: new Date(),
        },
        $push: {
          webhookEvents: { event: eventType, receivedAt: new Date(), payload: paymentEntity },
        },
      }
    );

    const booking = await Booking.findOne({
      $or: [
        { paymentId: paymentEntity.id },
        ...(paymentEntity.order_id ? [{ razorpayOrderId: paymentEntity.order_id }] : []),
      ],
    });
    if (booking && booking.status === "Pending") {
      booking.status = "Paid";
      booking.paymentId = paymentEntity.id;
      booking.razorpayPaymentStatus = "captured";
      booking.method = mapRazorpayMethod(paymentEntity);
      await booking.save();
      const payload = booking.toJSON();
      emitAdmin("booking:updated", payload);
      if (booking.user) emitUser(booking.user, "booking:updated", payload);
      emitDashboardRefresh("webhook:payment.captured");
    }
  } else if (eventType === "payment.failed" && paymentEntity) {
    await Payment.findOneAndUpdate(
      {
        $or: [
          { razorpayPaymentId: paymentEntity.id },
          ...(paymentEntity.order_id ? [{ razorpayOrderId: paymentEntity.order_id }] : []),
        ],
      },
      {
        $set: {
          razorpayPaymentId: paymentEntity.id,
          status: "failed",
          errorCode: paymentEntity.error_code || "",
          errorReason: paymentEntity.error_reason || "",
          errorDescription: paymentEntity.error_description || "",
          gatewayPayload: paymentEntity,
          failedAt: new Date(),
        },
        $push: {
          webhookEvents: { event: eventType, receivedAt: new Date(), payload: paymentEntity },
        },
      }
    );

    const booking = await Booking.findOne({
      $or: [
        { paymentId: paymentEntity.id },
        ...(paymentEntity.order_id ? [{ razorpayOrderId: paymentEntity.order_id }] : []),
      ],
    });
    if (booking && booking.status === "Pending") {
      booking.razorpayPaymentStatus = "failed";
      await booking.save();
      emitAdmin("booking:updated", booking.toJSON());
    }
    await NotificationLog.create({
      channel: "email",
      to: env.defaults.adminNotificationEmail || "admin@yatracore.in",
      from: "noreply@yatracore.in",
      subject: `[Payment Failed] ${paymentEntity.order_id || paymentEntity.id}`,
      body: `Razorpay payment ${paymentEntity.id} failed: ${paymentEntity.error_description || "Unknown reason"}`,
      context: "payment_failed",
      relatedId: paymentEntity.order_id || paymentEntity.id,
      status: "Logged",
    });
  } else if (
    (eventType === "refund.processed" || eventType === "refund.created") &&
    refundEntity
  ) {
    const amountInr = Math.round(Number(refundEntity.amount || 0) / 100);
    const booking = await Booking.findOne({
      $or: [
        { paymentId: refundEntity.payment_id },
        { "refundDetails.razorpayRefundId": refundEntity.id },
        { "refundDetails.refundId": refundEntity.id },
      ],
    });

    let refundDoc = await Refund.findOne({
      $or: [{ razorpayRefundId: refundEntity.id }, { id: refundEntity.id }],
    });
    if (refundDoc) {
      refundDoc.status = refundEntity.status === "failed" ? "failed" : refundEntity.status || "processed";
      refundDoc.speedProcessed = refundEntity.speed_processed || refundDoc.speedProcessed;
      refundDoc.gatewayPayload = refundEntity;
      if (refundDoc.status === "processed" && !refundDoc.processedAt) {
        refundDoc.processedAt = new Date();
      }
      refundDoc.webhookEvents.push({ event: eventType, receivedAt: new Date(), payload: refundEntity });
      await refundDoc.save();
    } else if (booking) {
      refundDoc = await Refund.create({
        id: refundEntity.id,
        booking: booking._id,
        bookingId: booking.id,
        payment: booking.payment || null,
        paymentId: refundEntity.payment_id || booking.paymentId,
        razorpayOrderId: booking.razorpayOrderId || "",
        razorpayRefundId: refundEntity.id,
        event: booking.event || null,
        eventId: booking.eventId,
        eventTitle: booking.eventTitle,
        user: booking.user || null,
        customer: booking.customer,
        email: booking.email,
        provider: "razorpay",
        totalPaid: booking.totalAmount,
        amount: amountInr || booking.totalAmount,
        amountPaise: Number(refundEntity.amount || 0),
        currency: refundEntity.currency || "INR",
        percentage: booking.totalAmount > 0 ? Math.round(((amountInr || booking.totalAmount) / booking.totalAmount) * 100) : 100,
        policyTier: "Razorpay Dashboard Refund",
        mode: "webhook",
        speedRequested: refundEntity.speed_requested === "optimum" ? "optimum" : "normal",
        speedProcessed: refundEntity.speed_processed || "",
        status: refundEntity.status || "processed",
        initiatedBy: "webhook",
        gatewayPayload: refundEntity,
        webhookEvents: [{ event: eventType, receivedAt: new Date(), payload: refundEntity }],
        processedAt: refundEntity.status === "processed" ? new Date() : null,
      });
      booking.refunds = Array.from(new Set([...(booking.refunds || []), refundDoc._id]));
    }

    if (booking) {
      const refundedAmt = amountInr || booking.refundDetails?.amount || booking.totalAmount;
      booking.status = "Refunded";
      booking.razorpayPaymentStatus =
        refundedAmt >= booking.totalAmount ? "refunded" : "partially_refunded";
      booking.refundDetails = {
        ...(booking.refundDetails?.toObject?.() || booking.refundDetails || {}),
        refundId: refundEntity.id,
        razorpayRefundId: refundEntity.id,
        amount: refundedAmt,
        status: refundEntity.status || "processed",
        speed: refundEntity.speed_processed === "optimum" ? "optimum" : booking.refundDetails?.speed || "normal",
        refundedAt: booking.refundDetails?.refundedAt || new Date(),
      };
      await booking.save();

      if (booking.payment) {
        await Payment.findByIdAndUpdate(booking.payment, {
          $set: {
            status: refundedAmt >= booking.totalAmount ? "refunded" : "partially_refunded",
            amountRefunded: refundedAmt,
          },
          $push: {
            webhookEvents: { event: eventType, receivedAt: new Date(), payload: refundEntity },
          },
        });
      }

      const payload = booking.toJSON();
      emitAdmin("booking:updated", payload);
      if (booking.user) emitUser(booking.user, "booking:updated", payload);
      emitDashboardRefresh(`webhook:${eventType}`);
    }
  } else if (eventType === "refund.failed" && refundEntity) {
    await Refund.findOneAndUpdate(
      { $or: [{ razorpayRefundId: refundEntity.id }, { id: refundEntity.id }] },
      {
        $set: {
          status: "failed",
          failedAt: new Date(),
          errorDescription: refundEntity.notes?.error || "Razorpay refund failed",
          gatewayPayload: refundEntity,
        },
        $push: {
          webhookEvents: { event: eventType, receivedAt: new Date(), payload: refundEntity },
        },
      }
    );

    const booking = await Booking.findOne({
      $or: [
        { paymentId: refundEntity.payment_id },
        { "refundDetails.razorpayRefundId": refundEntity.id },
        { "refundDetails.refundId": refundEntity.id },
      ],
    });
    if (booking) {
      booking.refundDetails = {
        ...(booking.refundDetails?.toObject?.() || booking.refundDetails || {}),
        razorpayRefundId: refundEntity.id,
        status: "failed",
      };
      await booking.save();
      emitAdmin("booking:updated", booking.toJSON());
      await NotificationLog.create({
        channel: "email",
        to: env.defaults.adminNotificationEmail || "admin@yatracore.in",
        from: "noreply@yatracore.in",
        subject: `[Refund Failed] ${booking.id} (${refundEntity.id})`,
        body: `Razorpay refund ${refundEntity.id} failed for payment ${refundEntity.payment_id}.`,
        context: "refund_failed",
        relatedId: booking.id,
        status: "Logged",
      });
    }
  }

  return { received: true, event: eventType };
}
