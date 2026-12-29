import { env } from "../config/env.js";
import { ApiError, asyncHandler } from "../utils/helpers.js";
import { leadService } from "../services/index.js";

export const createLead = asyncHandler(async (req, res) => {
  const { lead, adminEmail } = await leadService.createLead(req.body);
  res.status(201).json({
    success: true,
    message: `Synced to CRM & admin notified at ${env.defaults.adminNotificationEmail}`,
    data: lead,
    crmPayload: lead.toJSON(),
    adminEmail,
  });
});

export const listLeads = asyncHandler(async (req, res) => {
  const { leads, total, page, totalPages } = await leadService.listLeads(req.query);
  res.json({ success: true, count: leads.length, total, page, totalPages, data: leads });
});

export const getLead = asyncHandler(async (req, res) => {
  const lead = await leadService.getLeadByIdentifier(req.params.id);
  res.json({ success: true, data: lead });
});

export const updateLeadStatus = asyncHandler(async (req, res) => {
  const lead = await leadService.updateLeadStatus(
    req.params.id,
    req.body,
    req.admin?.adminName || "Admin"
  );
  res.json({ success: true, message: `Lead ${lead.id} updated.`, data: lead });
});

export const messageLead = asyncHandler(async (req, res) => {
  const channel = req.body.channel || "email";
  if (!["email", "whatsapp"].includes(channel)) {
    throw new ApiError(400, "channel must be email or whatsapp.");
  }
  const { lead, sentAt } = await leadService.messageLead(req.params.id, req.body);
  res.json({
    success: true,
    message: `${channel === "whatsapp" ? "WhatsApp" : "Email"} sent to ${lead.fullName} at ${sentAt}.`,
    data: lead,
  });
});

export const deleteLead = asyncHandler(async (req, res) => {
  const lead = await leadService.deleteLead(req.params.id);
  res.json({ success: true, message: `Lead ${lead.id} removed.` });
});
