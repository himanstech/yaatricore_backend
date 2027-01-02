import { Testimonial, Event } from "../models/index.js";
import { ApiError, getInitials, isValidObjectId } from "../utils/helpers.js";
import { deleteFromCloudinary } from "../utils/cloudinary.js";
import { emitAdmin, emitPublic, emitDashboardRefresh } from "../config/socket.js";

export async function findTestimonialByIdentifier(identifier) {
  if (isValidObjectId(identifier)) {
    const byObjId = await Testimonial.findById(identifier);
    if (byObjId) return byObjId;
  }
  return Testimonial.findOne({ id: identifier });
}

export async function listTestimonials(query = {}, { isAdmin = false } = {}) {
  const { status, category, eventId, location } = query;
  const filter = {};
  if (isAdmin) {
    if (status && status !== "All") filter.status = status;
  } else {
    filter.status = "Published";
  }
  if (category && category !== "All") filter.category = category;
  if (eventId) filter.eventId = eventId;
  if (location) filter.location = { $regex: location, $options: "i" };

  return Testimonial.find(filter).sort({ order: 1, createdAt: -1 });
}

export async function getTestimonialByIdentifier(identifier) {
  const item = await findTestimonialByIdentifier(identifier);
  if (!item) throw new ApiError(404, "Testimonial not found.");
  return item;
}

export async function createTestimonial(payload) {
  const customerName = (payload.customerName || payload.name || "").trim();
  let linkedEvent = null;
  if (payload.eventId) {
    linkedEvent = isValidObjectId(payload.eventId)
      ? await Event.findById(payload.eventId)
      : await Event.findOne({ id: payload.eventId });
  }

  const item = await Testimonial.create({
    id: payload.id || `tst-${Date.now()}`,
    quote: String(payload.quote).trim(),
    customerName,
    initials: payload.initials || getInitials(customerName),
    avatarType: payload.avatarType || "female",
    avatarUrl: payload.avatarUrl || "",
    avatarPublicId: payload.avatarPublicId || "",
    category: payload.category || linkedEvent?.category || "Group Trips",
    event: linkedEvent?._id || null,
    eventId: payload.eventId || linkedEvent?.id || "",
    eventTitle: payload.eventTitle || payload.trip || linkedEvent?.title || "",
    location: payload.location || payload.city || linkedEvent?.city || "",
    rating: Number(payload.rating || 5),
    status: payload.status || "Published",
    order: Number(payload.order || 0),
  });
  const out = item.toJSON();
  emitAdmin("testimonial:created", out);
  if (out.status === "Published") emitPublic("testimonial:created", out);
  emitDashboardRefresh("testimonial:created");
  return item;
}

export async function updateTestimonial(identifier, payload) {
  const item = await findTestimonialByIdentifier(identifier);
  if (!item) throw new ApiError(404, "Testimonial not found.");

  if (payload.quote !== undefined) item.quote = String(payload.quote).trim();
  if (payload.customerName !== undefined || payload.name !== undefined) {
    item.customerName = String(payload.customerName ?? payload.name).trim();
    if (!payload.initials) item.initials = getInitials(item.customerName);
  }
  if (payload.initials !== undefined) item.initials = payload.initials;
  if (payload.avatarType !== undefined) item.avatarType = payload.avatarType;
  if (payload.category !== undefined) item.category = payload.category;
  if (payload.eventTitle !== undefined || payload.trip !== undefined) {
    item.eventTitle = payload.eventTitle ?? payload.trip;
  }
  if (payload.location !== undefined || payload.city !== undefined) {
    item.location = payload.location ?? payload.city;
  }
  if (payload.rating !== undefined) item.rating = Number(payload.rating);
  if (payload.status !== undefined) item.status = payload.status;
  if (payload.order !== undefined) item.order = Number(payload.order);

  if (payload.eventId !== undefined) {
    item.eventId = payload.eventId;
    const linked = payload.eventId ? await Event.findOne({ id: payload.eventId }) : null;
    item.event = linked?._id || null;
  }

  if (payload.avatarUrl !== undefined) {
    if (
      payload.avatarPublicId &&
      item.avatarPublicId &&
      payload.avatarPublicId !== item.avatarPublicId
    ) {
      await deleteFromCloudinary(item.avatarPublicId);
    }
    item.avatarUrl = payload.avatarUrl;
    if (payload.avatarPublicId !== undefined) item.avatarPublicId = payload.avatarPublicId;
  }

  await item.save();
  const out = item.toJSON();
  emitAdmin("testimonial:updated", out);
  if (out.status === "Published") emitPublic("testimonial:updated", out);
  else emitPublic("testimonial:deleted", { id: out.id });
  emitDashboardRefresh("testimonial:updated");
  return item;
}

export async function deleteTestimonial(identifier) {
  const item = await findTestimonialByIdentifier(identifier);
  if (!item) throw new ApiError(404, "Testimonial not found.");
  if (item.avatarPublicId) await deleteFromCloudinary(item.avatarPublicId);
  await item.deleteOne();
  emitAdmin("testimonial:deleted", { id: item.id });
  emitPublic("testimonial:deleted", { id: item.id });
  emitDashboardRefresh("testimonial:deleted");
  return item;
}
