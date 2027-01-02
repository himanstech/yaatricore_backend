import { SupportTicket, NotificationLog } from "../models/index.js";
import { SUPPORT_STATUSES } from "../config/constants.js";
import {
  ApiError,
  formatDateLabel,
  generateNumericCode,
  isValidObjectId,
} from "../utils/helpers.js";
import { emitAdmin, emitUser, emitDashboardRefresh } from "../config/socket.js";

export async function findTicketByIdentifier(identifier) {
  if (isValidObjectId(identifier)) {
    const byObjId = await SupportTicket.findById(identifier);
    if (byObjId) return byObjId;
  }
  return SupportTicket.findOne({ id: identifier });
}

export async function createSupportTicket(payload, { user = null, admin = null } = {}) {
  const rawType = String(payload.type || "Complaint");
  const normalizedType = rawType.toLowerCase() === "suggestion" ? "Suggestion" : "Complaint";

  const count = await SupportTicket.countDocuments();
  let ticketId = `SUP-${101 + count}`;
  while (await SupportTicket.exists({ id: ticketId })) {
    ticketId = generateNumericCode("SUP", 4);
  }

  const customerName =
    payload.customerName || user?.fullName || admin?.adminName || "Guest User";
  const email = (payload.email || user?.email || admin?.email || "guest@yatracore.in")
    .trim()
    .toLowerCase();
  const mobile = payload.mobile || user?.phone || admin?.phone || "";

  const ticket = await SupportTicket.create({
    id: ticketId,
    type: normalizedType,
    user: user?._id || null,
    customerName,
    email,
    mobile,
    subject: String(payload.subject).trim(),
    details: String(payload.details).trim(),
    status: "Open",
    createdAtLabel: formatDateLabel(),
  });

  await NotificationLog.create({
    channel: "email",
    to: "admin@yatracore.in",
    from: "noreply@yatracore.in",
    subject: `[Support ${normalizedType}] ${ticket.id} — ${ticket.subject}`,
    body: `From: ${customerName} (${email})\n\n${ticket.details}`,
    context: "support",
    relatedId: ticket.id,
    status: "Logged",
  });

  const ticketPayload = ticket.toJSON();
  emitAdmin("support:created", ticketPayload);
  if (ticket.user) emitUser(ticket.user, "support:created", ticketPayload);
  emitDashboardRefresh("support:created");

  return ticket;
}

export async function listSupportTickets(query = {}) {
  const { type, status, search } = query;
  const filter = {};
  if (type && type !== "All") filter.type = type;
  if (status && status !== "All") filter.status = status;
  if (search && search.trim()) {
    const q = search.trim();
    filter.$or = [
      { id: { $regex: q, $options: "i" } },
      { subject: { $regex: q, $options: "i" } },
      { details: { $regex: q, $options: "i" } },
      { customerName: { $regex: q, $options: "i" } },
      { email: { $regex: q, $options: "i" } },
    ];
  }
  return SupportTicket.find(filter).sort({ createdAt: -1 });
}

export async function getTicketsForUser(user) {
  return SupportTicket.find({
    $or: [{ user: user._id }, { email: user.email }],
  }).sort({ createdAt: -1 });
}

export async function getTicketByIdentifier(identifier, { user = null, isAdmin = false } = {}) {
  const ticket = await findTicketByIdentifier(identifier);
  if (!ticket) throw new ApiError(404, "Support ticket not found.");
  if (!isAdmin) {
    const isOwner =
      user && ((ticket.user && ticket.user.equals(user._id)) || ticket.email === user.email);
    if (!isOwner) throw new ApiError(403, "Not authorized to view this ticket.");
  }
  return ticket;
}

export async function updateSupportTicketStatus(identifier, { status, adminReply }) {
  if (status && !SUPPORT_STATUSES.includes(status)) {
    throw new ApiError(400, `Status must be one of: ${SUPPORT_STATUSES.join(", ")}`);
  }
  const ticket = await findTicketByIdentifier(identifier);
  if (!ticket) throw new ApiError(404, "Support ticket not found.");

  if (status) {
    ticket.status = status;
    if (status === "Resolved") ticket.resolvedAt = new Date();
  }
  if (adminReply !== undefined) ticket.adminReply = String(adminReply);
  await ticket.save();
  const ticketPayload = ticket.toJSON();
  emitAdmin("support:updated", ticketPayload);
  if (ticket.user) emitUser(ticket.user, "support:updated", ticketPayload);
  emitDashboardRefresh("support:updated");
  return ticket;
}

export async function deleteSupportTicket(identifier) {
  const ticket = await findTicketByIdentifier(identifier);
  if (!ticket) throw new ApiError(404, "Support ticket not found.");
  await ticket.deleteOne();
  emitAdmin("support:deleted", { id: ticket.id });
  if (ticket.user) emitUser(ticket.user, "support:deleted", { id: ticket.id });
  emitDashboardRefresh("support:deleted");
  return ticket;
}
