import { ApiError, asyncHandler } from "../utils/helpers.js";
import { supportService } from "../services/index.js";

export const createTicket = asyncHandler(async (req, res) => {
  if (!req.body.subject || !req.body.details) {
    throw new ApiError(400, "subject and details are required.");
  }
  const ticket = await supportService.createSupportTicket(req.body, {
    user: req.user || null,
    admin: req.admin || null,
  });
  res.status(201).json({
    success: true,
    message: `Ticket ${ticket.id} has been added to Help & Support.`,
    data: ticket,
  });
});

export const listTickets = asyncHandler(async (req, res) => {
  const tickets = await supportService.listSupportTickets(req.query);
  res.json({ success: true, count: tickets.length, data: tickets });
});

export const getMyTickets = asyncHandler(async (req, res) => {
  const tickets = await supportService.getTicketsForUser(req.user);
  res.json({ success: true, count: tickets.length, data: tickets });
});

export const getTicket = asyncHandler(async (req, res) => {
  const ticket = await supportService.getTicketByIdentifier(req.params.id, {
    user: req.user || null,
    isAdmin: Boolean(req.admin),
  });
  res.json({ success: true, data: ticket });
});

export const updateTicketStatus = asyncHandler(async (req, res) => {
  const ticket = await supportService.updateSupportTicketStatus(req.params.id, req.body);
  res.json({ success: true, message: `${ticket.id} marked as ${ticket.status}.`, data: ticket });
});

export const deleteTicket = asyncHandler(async (req, res) => {
  const ticket = await supportService.deleteSupportTicket(req.params.id);
  res.json({ success: true, message: `Ticket ${ticket.id} deleted.` });
});
