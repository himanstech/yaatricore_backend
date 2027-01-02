import { Lead, NotificationLog } from "../models/index.js";
import { LEAD_STATUSES } from "../config/constants.js";
import { env } from "../config/env.js";
import {
  ApiError,
  formatDateLabel,
  formatDateTimeLabel,
  generateNumericCode,
  isValidObjectId,
} from "../utils/helpers.js";
import { emitAdmin, emitDashboardRefresh } from "../config/socket.js";

export async function findLeadByIdentifier(identifier) {
  if (isValidObjectId(identifier)) {
    const byObjId = await Lead.findById(identifier);
    if (byObjId) return byObjId;
  }
  return Lead.findOne({ id: identifier });
}

export async function createLead(payload) {
  const fullName = String(payload.fullName || payload.contact?.name || payload.name || "").trim();
  const email = String(payload.email || payload.contact?.email || "").trim().toLowerCase();
  const mobile = String(payload.mobile || payload.contact?.phone || payload.phone || "").trim();
  const destination = String(payload.destination || "").trim();

  if (!fullName || !email || !mobile || !destination) {
    throw new ApiError(400, "fullName, email, mobile, and destination are required.");
  }

  let leadId = payload.requestId || payload.id || generateNumericCode("LEAD", 3);
  if (!payload.requestId && !payload.id) {
    const existingCount = await Lead.countDocuments();
    leadId = `LEAD-${101 + existingCount}`;
    while (await Lead.exists({ id: leadId })) {
      leadId = generateNumericCode("CT", 5);
    }
  }

  const styles = Array.isArray(payload.styles)
    ? payload.styles
    : Array.isArray(payload.tripStyles)
      ? payload.tripStyles
      : [];

  const rawDepartureCity = String(payload.departureCity || "").trim();
  const customDepartureCity = String(payload.customDepartureCity || "").trim();
  if (rawDepartureCity.toLowerCase() === "other" && !customDepartureCity) {
    throw new ApiError(400, "Please specify your departure city.");
  }
  const departureCity =
    rawDepartureCity.toLowerCase() === "other" ? customDepartureCity : rawDepartureCity;

  const lead = await Lead.create({
    id: leadId,
    fullName,
    email,
    mobile,
    departureCity,
    destination,
    startDate: payload.startDate || "",
    endDate: payload.endDate || "",
    travellers: Math.max(1, Number(payload.travellers || 1)),
    budget: payload.budget || payload.budgetPerPerson || "",
    styles,
    specialRequests: String(payload.specialRequests || "").trim(),
    source: payload.source || "YatraCore Website — Custom Trip Form",
    crmStatus: "New Lead Synced",
    adminEmailTo: env.defaults.adminNotificationEmail,
    status: "New",
    createdAtLabel: formatDateLabel(),
  });

  const adminEmailBody = [
    "Hello YatraCore Admin Team,\n",
    "A new custom trip request has been submitted and synced to the CRM.\n",
    `Request ID: ${lead.id}`,
    `Submitted At: ${new Date().toISOString()}`,
    `CRM Status: ${lead.crmStatus}\n`,
    "--- TRIP DETAILS ---",
    `Destination: ${lead.destination}`,
    `Departure City: ${lead.departureCity || "Not specified"}`,
    `Preferred Dates: ${lead.startDate} to ${lead.endDate}`,
    `Travellers: ${lead.travellers}`,
    `Estimated Budget / Person: ${lead.budget}`,
    `Trip Styles: ${lead.styles.length ? lead.styles.join(", ") : "Not specified"}`,
    `Special Requests: ${lead.specialRequests || "None"}\n`,
    "--- CONTACT DETAILS ---",
    `Name: ${lead.fullName}`,
    `Email: ${lead.email}`,
    `Mobile: ${lead.mobile}`,
  ].join("\n");

  const adminEmail = {
    to: env.defaults.adminNotificationEmail,
    from: "noreply@yatracore.in",
    subject: `[New Custom Trip Lead] ${lead.id} — ${lead.destination} (${lead.travellers} pax)`,
    body: adminEmailBody,
  };

  await NotificationLog.create({
    channel: "email",
    ...adminEmail,
    context: "custom_trip",
    relatedId: lead.id,
    status: "Logged",
  });

  emitAdmin("lead:created", lead.toJSON());
  emitDashboardRefresh("lead:created");

  return { lead, adminEmail };
}

export async function listLeads(query = {}) {
  const { status, search, page = 1, limit = 50 } = query;
  const filter = {};
  if (status && status !== "All") filter.status = status;
  if (search && search.trim()) {
    const q = search.trim();
    filter.$or = [
      { id: { $regex: q, $options: "i" } },
      { fullName: { $regex: q, $options: "i" } },
      { email: { $regex: q, $options: "i" } },
      { mobile: { $regex: q, $options: "i" } },
      { departureCity: { $regex: q, $options: "i" } },
      { destination: { $regex: q, $options: "i" } },
      { styles: { $in: [new RegExp(q, "i")] } },
    ];
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(200, Math.max(1, parseInt(limit, 10) || 50));
  const skip = (pageNum - 1) * limitNum;

  const [leads, total] = await Promise.all([
    Lead.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limitNum),
    Lead.countDocuments(filter),
  ]);

  return { leads, total, page: pageNum, totalPages: Math.ceil(total / limitNum) };
}

export async function getLeadByIdentifier(identifier) {
  const lead = await findLeadByIdentifier(identifier);
  if (!lead) throw new ApiError(404, "Lead not found.");
  return lead;
}

export async function updateLeadStatus(identifier, { status, note }, by = "Admin") {
  if (status && !LEAD_STATUSES.includes(status)) {
    throw new ApiError(400, `Status must be one of: ${LEAD_STATUSES.join(", ")}`);
  }
  const lead = await findLeadByIdentifier(identifier);
  if (!lead) throw new ApiError(404, "Lead not found.");
  if (status) lead.status = status;
  if (note) {
    lead.notes.push({ text: String(note).trim(), by, createdAt: new Date() });
  }
  await lead.save();
  emitAdmin("lead:updated", lead.toJSON());
  emitDashboardRefresh("lead:updated");
  return lead;
}

export async function messageLead(identifier, { channel = "email", subject = "", message = "" }) {
  const lead = await findLeadByIdentifier(identifier);
  if (!lead) throw new ApiError(404, "Lead not found.");

  const stamp = formatDateTimeLabel();
  if (channel === "whatsapp") lead.lastWhatsappSent = stamp;
  else lead.lastEmailSent = stamp;
  await lead.save();

  await NotificationLog.create({
    channel,
    to: channel === "whatsapp" ? lead.mobile : lead.email,
    from: "noreply@yatracore.in",
    subject: subject || `Custom Trip Proposal — ${lead.destination} (${lead.id})`,
    body: message || `Follow-up sent to ${lead.fullName} via ${channel}.`,
    context: "lead_followup",
    relatedId: lead.id,
    status: "Logged",
  });

  emitAdmin("lead:updated", lead.toJSON());
  return { lead, sentAt: stamp };
}

export async function deleteLead(identifier) {
  const lead = await findLeadByIdentifier(identifier);
  if (!lead) throw new ApiError(404, "Lead not found.");
  await lead.deleteOne();
  emitAdmin("lead:deleted", { id: lead.id });
  emitDashboardRefresh("lead:deleted");
  return lead;
}
