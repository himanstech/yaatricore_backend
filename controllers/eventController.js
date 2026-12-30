import { ApiError, asyncHandler } from "../utils/helpers.js";
import { eventService } from "../services/index.js";

export const listEvents = asyncHandler(async (req, res) => {
  const { events, total, page, totalPages } = await eventService.listEvents(req.query, {
    isAdmin: Boolean(req.admin),
  });
  res.json({ success: true, count: events.length, total, page, totalPages, data: events });
});

export const getEvent = asyncHandler(async (req, res) => {
  const event = await eventService.getEventByIdentifier(req.params.id, {
    isAdmin: Boolean(req.admin),
  });
  res.json({ success: true, data: event });
});

export const createEvent = asyncHandler(async (req, res) => {
  const { title, category, city, departureCity, price } = req.body;
  if (!title || !category || !(city || departureCity) || price === undefined) {
    throw new ApiError(400, "title, category, city (or departureCity), and price are required.");
  }
  const event = await eventService.createEvent(req.body, req.admin?._id || null);
  res.status(201).json({
    success: true,
    message: `Event "${event.title}" created as ${event.status}.`,
    data: event,
  });
});

export const updateEvent = asyncHandler(async (req, res) => {
  const event = await eventService.updateEvent(req.params.id, req.body);
  res.json({ success: true, message: `"${event.title}" changes saved.`, data: event });
});

export const changeEventStatus = asyncHandler(async (req, res) => {
  const event = await eventService.updateEventStatus(req.params.id, req.body.status);
  res.json({
    success: true,
    message: `"${event.title}" is now marked as ${event.status}.`,
    data: event,
  });
});

export const changeEventFeatured = asyncHandler(async (req, res) => {
  const event = await eventService.updateEventFeatured(req.params.id, Boolean(req.body.featured));
  res.json({
    success: true,
    message: event.featured
      ? `"${event.title}" marked as featured.`
      : `"${event.title}" removed from featured.`,
    data: event,
  });
});

export const deleteEvent = asyncHandler(async (req, res) => {
  const event = await eventService.deleteEvent(req.params.id);
  res.json({ success: true, message: `"${event.title}" was removed.` });
});
