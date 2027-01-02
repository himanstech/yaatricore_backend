import { Booking, Event, NotificationLog, Payment, Refund } from "../models/index.js";
import {
  ApiError,
  calculateBookingPrice,
  getStateForCity,
  formatDateLabel,
  formatDateTimeLabel,
  generateId,
  generateNumericCode,
  isValidObjectId,
} from "../utils/helpers.js";
import { emitAdmin, emitPublic, emitUser, emitDashboardRefresh } from "../config/socket.js";
import { isRazorpayConfigured } from "../config/razorpay.js";
import { calculateRefundEligibility, initiateRazorpayRefund } from "./paymentService.js";

async function emitEventSeatUpdate(ev) {
  if (!ev) return;
  if (ev.host && typeof ev.populate === "function") {
    const isPopulated = typeof ev.host === "object" && ev.host.name !== undefined;
    if (!isPopulated) {
      await ev.populate("host", "id name role email phone city bio avatarUrl status");
    }
  }
  const payload = typeof ev.toJSON === "function" ? ev.toJSON() : ev;
  emitAdmin("event:updated", payload);
  if (["Live", "Sold Out"].includes(payload.status)) {
    emitPublic("event:updated", payload);
  } else {
    emitPublic("event:deleted", { id: payload.id, _id: payload._id });
  }
}

export async function findBookingByIdentifier(identifier) {
  if (isValidObjectId(identifier)) {
    const byObjId = await Booking.findById(identifier);
    if (byObjId) return byObjId;
  }
  return Booking.findOne({ id: identifier });
}

export async function previewBookingPrice({ eventId, unitPrice, qty = 1, maleCount = 0, femaleCount = 0 }) {
  let event = null;
  if (eventId) {
    event = isValidObjectId(eventId)
      ? await Event.findById(eventId)
      : await Event.findOne({ id: eventId });
    if (!event) throw new ApiError(404, "Event not found.");
  }
  return calculateBookingPrice({ unitPrice, qty, maleCount, femaleCount, event });
}

import { isEventPast } from "./eventService.js";

export async function createBooking(payload, user = null) {
  const {
    eventId,
    pax,
    qty,
    maleCount = 0,
    femaleCount = 0,
    method = "Razorpay · UPI",
    paymentId,
    paymentDocId = null,
    razorpayOrderId = "",
    razorpaySignature = "",
    razorpayPaymentStatus = "",
    currency = "INR",
    status,
  } = payload;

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

  // Atomically reserve seats
  const updatedEvent = await Event.findOneAndUpdate(
    { _id: event._id, seatsLeft: { $gte: totalPax } },
    { $inc: { seatsLeft: -totalPax } },
    { new: true }
  );
  if (!updatedEvent) {
    throw new ApiError(400, `Only ${event.seatsLeft} seat(s) left for this event.`);
  }
  if (updatedEvent.seatsLeft === 0) {
    updatedEvent.status = "Sold Out";
    await updatedEvent.save();
  }

  const pricing = calculateBookingPrice({
    qty: totalPax,
    maleCount: Number(maleCount || 0),
    femaleCount: Number(femaleCount || 0),
    event: updatedEvent,
  });

  const customerName = payload.customer || payload.name || user?.fullName || "Guest Traveller";
  const customerEmail = (payload.email || payload.contact?.email || user?.email || "")
    .trim()
    .toLowerCase();
  const customerPhone = (
    payload.phone || payload.mobile || payload.contact?.mobile || user?.phone || ""
  ).trim();
  const state = getStateForCity(
    updatedEvent.city,
    payload.state || payload.contact?.state || user?.state
  );

  if (!customerEmail) {
    await Event.findByIdAndUpdate(event._id, {
      $inc: { seatsLeft: totalPax },
      ...(updatedEvent.status === "Sold Out" ? { $set: { status: "Live" } } : {}),
    });
    throw new ApiError(400, "Customer email is required.");
  }

  let bookingId = generateNumericCode("BKG", 4);
  while (await Booking.exists({ id: bookingId })) {
    bookingId = generateNumericCode("BKG", 5);
  }

  const allowedCreateStatuses = ["Paid", "Confirmed", "Pending"];
  const bookingStatus = allowedCreateStatuses.includes(status)
    ? status
    : paymentId
      ? "Paid"
      : "Confirmed";

  const finalPaymentId = paymentId || `pay_${Date.now().toString(36).toUpperCase()}`;

  const booking = await Booking.create({
    id: bookingId,
    event: updatedEvent._id,
    eventId: updatedEvent.id,
    eventTitle: updatedEvent.title,
    city: updatedEvent.city,
    eventDate: updatedEvent.startDate,
    user: user?._id || null,
    customer: customerName,
    phone: customerPhone,
    email: customerEmail,
    state,
    pax: totalPax,
    maleCount: Number(maleCount || 0),
    femaleCount: Number(femaleCount || 0),
    baseAmount: pricing.baseAmount,
    platformFee: pricing.platformFee,
    gstOnFee: pricing.gstOnFee,
    gstAmount: pricing.gstAmount,
    roundOff: pricing.roundOff,
    totalAmount: pricing.totalAmount,
    payment: paymentDocId || null,
    paymentId: finalPaymentId,
    razorpayOrderId,
    razorpaySignature,
    razorpayPaymentStatus: razorpayPaymentStatus || (paymentId ? "captured" : ""),
    currency,
    method,
    status: bookingStatus,
    date: new Date().toISOString().slice(0, 10),
    lastEmailSent: formatDateTimeLabel(),
  });

  // Ensure every booking (including manual/direct bookings) has a Payment record
  if (!paymentDocId) {
    const manualPayment = await Payment.create({
      id: generateId("PAY"),
      booking: booking._id,
      bookingId: booking.id,
      event: updatedEvent._id,
      eventId: updatedEvent.id,
      eventTitle: updatedEvent.title,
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
      amountPaise: Math.round(Number(pricing.totalAmount) * 100),
      currency,
      provider: razorpayOrderId ? "razorpay" : "manual",
      razorpayOrderId,
      razorpayPaymentId: finalPaymentId,
      method,
      status: bookingStatus === "Pending" ? "created" : "captured",
      capturedAt: bookingStatus === "Pending" ? null : new Date(),
    });
    booking.payment = manualPayment._id;
    await booking.save();
  }

  await NotificationLog.create({
    channel: "email",
    to: customerEmail,
    from: "noreply@yatracore.in",
    subject: `Booking Confirmed: ${booking.eventTitle} (${booking.id})`,
    body: `Hi ${customerName}, your booking ${booking.id} for ${booking.eventTitle} (${totalPax} pax) totaling ₹${booking.totalAmount.toLocaleString("en-IN")} is ${booking.status}.`,
    context: "booking_confirmation",
    relatedId: booking.id,
    status: "Logged",
  });

  const bookingPayload = booking.toJSON();
  emitAdmin("booking:created", bookingPayload);
  if (booking.user) emitUser(booking.user, "booking:created", bookingPayload);
  await emitEventSeatUpdate(updatedEvent);
  emitDashboardRefresh("booking:created");

  return { booking, pricing, eventTitle: updatedEvent.title, totalPax };
}

export async function getBookingsForUser(user, tab) {
  const today = new Date().toISOString().slice(0, 10);
  const filter = { $or: [{ user: user._id }, { email: user.email }] };

  if (tab === "cancelled") {
    filter.status = { $in: ["Refunded", "Cancelled", "Cancellation Requested"] };
  } else if (tab === "past") {
    filter.eventDate = { $lt: today };
    filter.status = { $in: ["Paid", "Confirmed"] };
  } else if (tab === "upcoming") {
    filter.$and = [
      { $or: [{ eventDate: { $gte: today } }, { eventDate: "" }] },
      { status: { $in: ["Paid", "Confirmed", "Pending", "Cancellation Requested"] } },
    ];
  }

  return Booking.find(filter).sort({ createdAt: -1 });
}

export async function getBookingByIdentifier(identifier, { user = null, isAdmin = false } = {}) {
  const booking = await findBookingByIdentifier(identifier);
  if (!booking) throw new ApiError(404, "Booking not found.");

  if (!isAdmin) {
    const isOwner =
      user && ((booking.user && booking.user.equals(user._id)) || booking.email === user.email);
    if (!isOwner) throw new ApiError(403, "Not authorized to view this booking.");
  }
  return booking;
}

function upsertCancelRequestHistory(booking, entry) {
  if (!entry || !entry.requestId) return;
  const plain = typeof entry.toObject === "function" ? entry.toObject() : { ...entry };
  const history = Array.isArray(booking.cancelRequestHistory)
    ? booking.cancelRequestHistory.map((item) =>
        typeof item.toObject === "function" ? item.toObject() : { ...item }
      )
    : [];
  const idx = history.findIndex((item) => item.requestId === plain.requestId);
  if (idx >= 0) {
    history[idx] = { ...history[idx], ...plain };
  } else {
    history.unshift(plain);
  }
  booking.cancelRequestHistory = history;
}

export async function requestCancellation(bookingId, { reason, note = "", details = "" }, { user = null, isAdmin = false } = {}) {
  const booking = await findBookingByIdentifier(bookingId);
  if (!booking) throw new ApiError(404, "Booking not found.");

  if (!isAdmin && user) {
    const isOwner =
      (booking.user && booking.user.equals(user._id)) || booking.email === user.email;
    if (!isOwner) throw new ApiError(403, "Not authorized to modify this booking.");
  }

  if (["Refunded", "Cancelled"].includes(booking.status)) {
    throw new ApiError(400, "This booking has already been cancelled/refunded.");
  }

  // Preserve any previous request record permanently before creating a new one
  if (booking.cancelRequest?.requestId) {
    upsertCancelRequestHistory(booking, booking.cancelRequest);
  }

  const previousStatus =
    booking.status === "Cancellation Requested"
      ? booking.cancelRequest?.previousStatus || (booking.paymentId ? "Paid" : "Confirmed")
      : booking.status;

  const requestId = generateNumericCode("CNL", 5);
  booking.status = "Cancellation Requested";
  booking.cancelRequest = {
    requestId,
    reason: reason || "Schedule conflict",
    details: details || note,
    note: note || details,
    requestedAt: formatDateLabel(),
    previousStatus,
    status: "Pending Review",
    reviewedAt: "",
    reviewedBy: "",
    rejectionReason: "",
    adminNote: "",
  };
  upsertCancelRequestHistory(booking, booking.cancelRequest);
  await booking.save();

  await NotificationLog.create({
    channel: "email",
    to: "admin@yatracore.in",
    from: "noreply@yatracore.in",
    subject: `[Cancellation Request] ${requestId} — ${booking.id} (${booking.eventTitle})`,
    body: `Booking ${booking.id} by ${booking.customer} (${booking.email}) requested cancellation.\nReason: ${booking.cancelRequest.reason}\nDetails: ${booking.cancelRequest.details}`,
    context: "cancel_request",
    relatedId: booking.id,
    status: "Logged",
  });

  const bookingPayload = booking.toJSON();
  emitAdmin("booking:updated", bookingPayload);
  if (booking.user) emitUser(booking.user, "booking:updated", bookingPayload);
  emitDashboardRefresh("booking:cancel_request");

  return booking;
}

export async function rejectCancellation(identifier, { reason = "", note = "" } = {}, admin = null) {
  const booking = await findBookingByIdentifier(identifier);
  if (!booking) throw new ApiError(404, "Booking not found.");

  if (["Refunded", "Cancelled"].includes(booking.status)) {
    throw new ApiError(400, "Cannot reject cancellation for an already refunded or cancelled booking.");
  }

  const hasPendingRequest =
    booking.cancelRequest &&
    (booking.status === "Cancellation Requested" ||
      booking.cancelRequest.status === "Pending Review");

  if (!hasPendingRequest) {
    throw new ApiError(400, "No pending cancellation request found for this booking.");
  }

  const cleanReason = String(reason || note || "").trim();
  if (!cleanReason) {
    throw new ApiError(400, "Rejection reason is required.");
  }
  const cleanNote = String(note || "").trim();
  const reviewedAt = formatDateTimeLabel();
  const reviewedBy = admin?.email || admin?.adminName || "admin";

  const prev = booking.cancelRequest.previousStatus;
  const restoredStatus = ["Paid", "Confirmed", "Pending"].includes(prev)
    ? prev
    : booking.paymentId
      ? "Paid"
      : "Confirmed";

  const reqObj =
    typeof booking.cancelRequest.toObject === "function"
      ? booking.cancelRequest.toObject()
      : { ...booking.cancelRequest };

  const rejectedRecord = {
    ...reqObj,
    status: "Rejected",
    rejectionReason: cleanReason,
    adminNote: cleanNote,
    reviewedAt,
    reviewedBy,
  };

  booking.cancelRequest = rejectedRecord;
  upsertCancelRequestHistory(booking, rejectedRecord);
  booking.status = restoredStatus;
  await booking.save();

  await NotificationLog.create({
    channel: "email",
    to: booking.email,
    from: "noreply@yatracore.in",
    subject: `Cancellation Request Declined — ${booking.id} (${booking.eventTitle})`,
    body: `Hi ${booking.customer}, your cancellation request ${rejectedRecord.requestId} for ${booking.eventTitle} (${booking.id}) has been declined.\nReason: ${cleanReason}${cleanNote ? `\nNote: ${cleanNote}` : ""}\nYour booking remains ${restoredStatus}.`,
    context: "cancel_request",
    relatedId: booking.id,
    status: "Logged",
  });

  const bookingPayload = booking.toJSON();
  emitAdmin("booking:updated", bookingPayload);
  if (booking.user) emitUser(booking.user, "booking:updated", bookingPayload);
  emitDashboardRefresh("booking:cancel_rejected");

  return booking;
}

export async function withdrawCancellation(identifier, { user = null, isAdmin = false } = {}) {
  const booking = await findBookingByIdentifier(identifier);
  if (!booking) throw new ApiError(404, "Booking not found.");

  if (!isAdmin && user) {
    const isOwner =
      (booking.user && booking.user.equals(user._id)) || booking.email === user.email;
    if (!isOwner) throw new ApiError(403, "Not authorized to modify this booking.");
  }

  const prev = booking.cancelRequest?.previousStatus;
  const restoredStatus = ["Paid", "Confirmed", "Pending"].includes(prev)
    ? prev
    : "Confirmed";

  if (booking.cancelRequest?.requestId) {
    const reqObj =
      typeof booking.cancelRequest.toObject === "function"
        ? booking.cancelRequest.toObject()
        : { ...booking.cancelRequest };
    upsertCancelRequestHistory(booking, {
      ...reqObj,
      status: "Withdrawn",
      reviewedAt: formatDateTimeLabel(),
      reviewedBy: isAdmin ? "admin" : user?.email || "customer",
    });
  }

  booking.status = restoredStatus;
  booking.cancelRequest = null;
  await booking.save();

  const bookingPayload = booking.toJSON();
  emitAdmin("booking:updated", bookingPayload);
  if (booking.user) emitUser(booking.user, "booking:updated", bookingPayload);
  emitDashboardRefresh("booking:cancel_withdrawn");

  return booking;
}

export async function listBookingsAdmin(query = {}) {
  const { status, eventId, search, page = 1, limit = 50 } = query;
  const filter = {};

  if (status && status !== "All") filter.status = status;
  if (eventId && eventId !== "All") filter.eventId = eventId;
  if (search && search.trim()) {
    const q = search.trim();
    filter.$or = [
      { id: { $regex: q, $options: "i" } },
      { paymentId: { $regex: q, $options: "i" } },
      { customer: { $regex: q, $options: "i" } },
      { email: { $regex: q, $options: "i" } },
      { phone: { $regex: q, $options: "i" } },
      { eventTitle: { $regex: q, $options: "i" } },
    ];
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(200, Math.max(1, parseInt(limit, 10) || 50));
  const skip = (pageNum - 1) * limitNum;

  const [bookings, total, summaryAgg] = await Promise.all([
    Booking.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limitNum),
    Booking.countDocuments(filter),
    Booking.aggregate([
      {
        $group: {
          _id: "$status",
          count: { $sum: 1 },
          amount: { $sum: "$totalAmount" },
          gst: { $sum: "$gstAmount" },
        },
      },
    ]),
  ]);

  const summary = {
    totalRevenue: 0,
    totalGst: 0,
    paidCount: 0,
    pendingCount: 0,
    refundedCount: 0,
    cancelRequestCount: 0,
  };
  summaryAgg.forEach((row) => {
    if (["Paid", "Confirmed"].includes(row._id)) {
      summary.totalRevenue += row.amount;
      summary.totalGst += row.gst;
      summary.paidCount += row.count;
    } else if (row._id === "Pending") {
      summary.pendingCount += row.count;
    } else if (row._id === "Refunded") {
      summary.refundedCount += row.count;
    } else if (row._id === "Cancellation Requested") {
      summary.cancelRequestCount += row.count;
    }
  });

  return { bookings, total, page: pageNum, totalPages: Math.ceil(total / limitNum), summary };
}

export async function getBookingsForExport({ status, eventId } = {}) {
  const filter = {};
  if (status && status !== "All") filter.status = status;
  if (eventId && eventId !== "All") filter.eventId = eventId;
  return Booking.find(filter).sort({ createdAt: -1 });
}

export async function getRefundPreview(identifier, { user = null, isAdmin = false } = {}) {
  const booking = await findBookingByIdentifier(identifier);
  if (!booking) throw new ApiError(404, "Booking not found.");

  if (!isAdmin) {
    const isOwner =
      user && ((booking.user && booking.user.equals(user._id)) || booking.email === user.email);
    if (!isOwner) throw new ApiError(403, "Not authorized to view this booking.");
  }

  const event = booking.event
    ? await Event.findById(booking.event)
    : await Event.findOne({ id: booking.eventId });

  return calculateRefundEligibility(booking, event);
}

export async function processBookingRefund(
  identifier,
  { amount, refundId, note, speed = "normal", usePolicy = false, mode = "", initiatedBy = "admin" } = {}
) {
  const booking = await findBookingByIdentifier(identifier);
  if (!booking) throw new ApiError(404, "Booking not found.");
  if (booking.status === "Refunded") {
    throw new ApiError(400, "This booking has already been refunded.");
  }

  const event = booking.event
    ? await Event.findById(booking.event)
    : await Event.findOne({ id: booking.eventId });
  const eligibility = calculateRefundEligibility(booking, event);

  const requestedAmount = usePolicy
    ? eligibility.refundAmount
    : amount !== undefined && amount !== null && amount !== ""
      ? Number(amount)
      : Number(booking.totalAmount);

  if (Number.isNaN(requestedAmount) || requestedAmount < 0) {
    throw new ApiError(400, "Refund amount must be a valid non-negative number.");
  }
  if (requestedAmount > Number(booking.totalAmount)) {
    throw new ApiError(
      400,
      `Refund amount (₹${requestedAmount}) cannot exceed total paid (₹${booking.totalAmount}).`
    );
  }

  const refundAmount = Math.round(requestedAmount);
  const percentage =
    Number(booking.totalAmount) > 0
      ? Math.round((refundAmount / Number(booking.totalAmount)) * 100)
      : 0;
  const refundMode = ["policy", "full", "custom", "webhook"].includes(mode)
    ? mode
    : usePolicy
      ? "policy"
      : percentage === 100
        ? "full"
        : "custom";
  const policyTier =
    refundMode === "full" || percentage === 100
      ? "Full Refund (100%)"
      : refundMode === "policy"
        ? eligibility.policyTier
        : `Custom / Partial Refund (${percentage}%)`;
  const refundSpeed = speed === "optimum" ? "optimum" : "normal";

  let finalRefundId = refundId || "";
  let razorpayRefundId = "";
  let refundStatus = "processed";
  let provider = "manual";
  let speedProcessed = "";
  let gatewayPayload = null;
  let noteSuffix = "";

  // Execute a real Razorpay API refund for Razorpay-captured bookings when refundAmount > 0
  if (refundAmount > 0 && booking.razorpayOrderId && booking.paymentId && isRazorpayConfigured()) {
    const rzpRefund = await initiateRazorpayRefund({
      paymentId: booking.paymentId,
      amountInr: refundAmount,
      speed: refundSpeed,
      notes: {
        bookingId: booking.id,
        eventTitle: String(booking.eventTitle || "").slice(0, 80),
        policyTier,
        reason: String(note || policyTier).slice(0, 120),
      },
    });
    finalRefundId = rzpRefund.id;
    razorpayRefundId = rzpRefund.id;
    refundStatus = rzpRefund.status || "processed";
    provider = "razorpay";
    speedProcessed = rzpRefund.speed_processed || "";
    gatewayPayload = rzpRefund;
    booking.razorpayPaymentStatus = refundAmount >= booking.totalAmount ? "refunded" : "partially_refunded";
  } else if (refundAmount > 0) {
    finalRefundId = finalRefundId || `rfnd_manual_${Date.now().toString(36).toUpperCase()}`;
    provider = "manual";
    noteSuffix = booking.razorpayOrderId
      ? " (Recorded manually — Razorpay not configured)"
      : " (Manual refund — legacy payment outside Razorpay)";
  } else {
    finalRefundId = generateId("NORFND");
    provider = "none";
    refundStatus = "not_applicable";
  }

  const finalNote = `${note || (refundAmount > 0 ? "Refund approved by admin" : "Cancelled under non-refundable policy window")}${noteSuffix}`;

  // Create dedicated Refund record in `refunds` collection
  const refundDoc = await Refund.create({
    id: finalRefundId,
    booking: booking._id,
    bookingId: booking.id,
    payment: booking.payment || null,
    paymentId: booking.paymentId || "",
    razorpayOrderId: booking.razorpayOrderId || "",
    razorpayRefundId,
    event: booking.event || null,
    eventId: booking.eventId,
    eventTitle: booking.eventTitle,
    user: booking.user || null,
    customer: booking.customer,
    email: booking.email,
    provider,
    totalPaid: booking.totalAmount,
    amount: refundAmount,
    amountPaise: Math.round(refundAmount * 100),
    currency: booking.currency || "INR",
    percentage,
    cancellationFee: Math.max(0, Number(booking.totalAmount) - refundAmount),
    policyTier,
    daysUntilEvent: eligibility.daysUntilEvent,
    mode: refundMode,
    speedRequested: refundSpeed,
    speedProcessed,
    status: refundStatus,
    note: finalNote,
    cancelRequestId: booking.cancelRequest?.requestId || "",
    initiatedBy,
    gatewayPayload,
    processedAt: refundStatus === "processed" ? new Date() : null,
  });

  // Update linked Payment record if present
  if (booking.payment || booking.razorpayOrderId || booking.paymentId) {
    const paymentFilter = booking.payment
      ? { _id: booking.payment }
      : booking.razorpayOrderId
        ? { razorpayOrderId: booking.razorpayOrderId }
        : { razorpayPaymentId: booking.paymentId };
    if (refundAmount > 0) {
      await Payment.findOneAndUpdate(paymentFilter, {
        $inc: { amountRefunded: refundAmount },
        $set: {
          status: refundAmount >= booking.totalAmount ? "refunded" : "partially_refunded",
        },
      });
    }
  }

  booking.status = refundAmount > 0 ? "Refunded" : "Cancelled";
  booking.eventCancelled = true;
  if (booking.cancelRequest) {
    booking.cancelRequest.status =
      refundAmount > 0 ? "Approved & Refunded" : "Rejected";
    booking.cancelRequest.reviewedAt = formatDateTimeLabel();
    booking.cancelRequest.reviewedBy = initiatedBy;
    booking.cancelRequest.adminNote = finalNote;
    upsertCancelRequestHistory(booking, booking.cancelRequest);
  }
  booking.refunds = [...(booking.refunds || []), refundDoc._id];
  booking.refundDetails = {
    refundId: refundAmount > 0 ? finalRefundId : "NO_REFUND",
    razorpayRefundId,
    amount: refundAmount,
    percentage,
    policyTier,
    speed: refundSpeed,
    status: refundStatus,
    refundedAt: new Date(),
    note: finalNote,
  };
  await booking.save();

  if (booking.event) {
    const ev = await Event.findByIdAndUpdate(
      booking.event,
      { $inc: { seatsLeft: booking.pax } },
      { new: true }
    );
    if (ev && ev.status === "Sold Out" && ev.seatsLeft > 0) {
      ev.status = isEventPast(ev) ? "Closed" : "Live";
      await ev.save();
    }
    await emitEventSeatUpdate(ev);
  }

  await NotificationLog.create({
    channel: "email",
    to: booking.email,
    from: "noreply@yatracore.in",
    subject:
      refundAmount > 0
        ? `Refund Processed for ${booking.id} (${booking.eventTitle})`
        : `Booking Cancelled for ${booking.id} (${booking.eventTitle})`,
    body:
      refundAmount > 0
        ? `₹${refundAmount.toLocaleString("en-IN")} (${percentage}% — ${policyTier}) has been refunded to your original payment method${razorpayRefundId ? " via Razorpay" : ""}. Refund ID: ${finalRefundId}.`
        : `Your booking ${booking.id} has been cancelled under the "${policyTier}" policy window (₹0 refundable).`,
    context: "refund",
    relatedId: booking.id,
    status: "Logged",
  });

  const bookingPayload = booking.toJSON();
  emitAdmin("booking:updated", bookingPayload);
  if (booking.user) emitUser(booking.user, "booking:updated", bookingPayload);
  emitDashboardRefresh("booking:refunded");

  return { booking, refund: refundDoc, refundAmount, razorpayRefundId, policyTier, percentage };
}

export async function updateBookingStatus(identifier, status) {
  const booking = await findBookingByIdentifier(identifier);
  if (!booking) throw new ApiError(404, "Booking not found.");
  booking.status = status;
  await booking.save();

  const bookingPayload = booking.toJSON();
  emitAdmin("booking:updated", bookingPayload);
  if (booking.user) emitUser(booking.user, "booking:updated", bookingPayload);
  emitDashboardRefresh("booking:status");

  return booking;
}

export async function bulkMessageBookings({ bookingIds, channel = "email", subject = "", message = "" }) {
  const stamp = formatDateTimeLabel();
  const field = channel === "whatsapp" ? "lastWhatsappSent" : "lastEmailSent";

  const targets = await Booking.find({ id: { $in: bookingIds } });
  await Booking.updateMany({ id: { $in: bookingIds } }, { $set: { [field]: stamp } });

  if (targets.length) {
    await NotificationLog.insertMany(
      targets.map((b) => ({
        channel,
        to: channel === "whatsapp" ? b.phone : b.email,
        from: "noreply@yatracore.in",
        subject: subject || `Update for ${b.eventTitle} (${b.id})`,
        body: message || `Reminder sent to ${b.customer} at ${stamp}.`,
        context: "booking_reminder",
        relatedId: b.id,
        status: "Logged",
      }))
    );
    emitAdmin("booking:messaged", { bookingIds, channel, sentAt: stamp, field });
  }

  return { sentAt: stamp, count: targets.length };
}

export async function deleteBooking(identifier) {
  const booking = await findBookingByIdentifier(identifier);
  if (!booking) throw new ApiError(404, "Booking not found.");

  if (booking.event && !["Refunded", "Cancelled"].includes(booking.status)) {
    const ev = await Event.findByIdAndUpdate(
      booking.event,
      { $inc: { seatsLeft: booking.pax } },
      { new: true }
    );
    if (ev && ev.status === "Sold Out" && ev.seatsLeft > 0) {
      ev.status = isEventPast(ev) ? "Closed" : "Live";
      await ev.save();
    }
    await emitEventSeatUpdate(ev);
  }
  await booking.deleteOne();
  emitAdmin("booking:deleted", { id: booking.id, _id: booking._id });
  if (booking.user) emitUser(booking.user, "booking:deleted", { id: booking.id, _id: booking._id });
  emitDashboardRefresh("booking:deleted");
  return booking;
}
