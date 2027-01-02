import { Event, Host } from "../models/index.js";
import { EVENT_STATUSES, MAX_FEATURED_PER_CATEGORY } from "../config/constants.js";
import { ApiError, slugify, getStateForCity, isValidObjectId } from "../utils/helpers.js";
import { deleteFromCloudinary } from "../utils/cloudinary.js";
import { emitAdmin, emitPublic, emitDashboardRefresh } from "../config/socket.js";

async function broadcastEvent(type, event) {
  if (!event) return;
  if (type !== "deleted" && event.host && typeof event.populate === "function") {
    const isPopulated = typeof event.host === "object" && event.host.name !== undefined;
    if (!isPopulated) {
      await event.populate("host", "id name role email phone city bio avatarUrl status");
    }
  }
  const payload = typeof event.toJSON === "function" ? event.toJSON() : event;
  const isPublic = ["Live", "Sold Out"].includes(payload.status);
  if (type === "deleted") {
    emitAdmin("event:deleted", { id: payload.id, _id: payload._id });
    emitPublic("event:deleted", { id: payload.id, _id: payload._id });
  } else if (type === "created") {
    emitAdmin("event:created", payload);
    if (isPublic) emitPublic("event:created", payload);
  } else {
    emitAdmin("event:updated", payload);
    if (isPublic) emitPublic("event:updated", payload);
    else emitPublic("event:deleted", { id: payload.id, _id: payload._id });
  }
  emitDashboardRefresh(`event:${type}`);
}

function normalizeGallery(input) {
  if (!Array.isArray(input)) return [];
  return input
    .map((item) => {
      if (typeof item === "string") return { url: item, publicId: "", caption: "" };
      if (item && item.url) {
        return {
          url: item.url,
          publicId: item.publicId || "",
          caption: item.caption || "",
        };
      }
      return null;
    })
    .filter(Boolean);
}

function normalizeBulletText(input) {
  return String(input || "")
    .split("\n")
    .map((line) => line.replace(/^\s*[•\-*]\s*$/, "").trimEnd())
    .filter((line, idx, arr) => line.trim() !== "" || (idx > 0 && idx < arr.length - 1))
    .join("\n")
    .trim();
}

function normalizeDayList(input) {
  if (!Array.isArray(input)) return [];
  return input
    .map((day) => {
      if (!day || !String(day.title || "").trim()) return null;
      return {
        title: String(day.title).trim(),
        desc: normalizeBulletText(day.desc),
      };
    })
    .filter(Boolean);
}

function normalizeOtherInfoList(input) {
  if (!Array.isArray(input)) return [];
  return input
    .map((item) => {
      if (!item) return null;
      const title = String(item.title || "").trim();
      const desc = normalizeBulletText(item.desc);
      if (!title && !desc) return null;
      return { title, desc };
    })
    .filter(Boolean);
}

function serializeOtherInfoList(list) {
  return (list || [])
    .map((item) => [item.title, item.desc].filter(Boolean).join("\n"))
    .filter(Boolean)
    .join("\n\n");
}

export async function findEventByIdentifier(identifier) {
  if (isValidObjectId(identifier)) {
    const byObjId = await Event.findById(identifier);
    if (byObjId) return byObjId;
  }
  return Event.findOne({ $or: [{ id: identifier }, { slug: identifier }] });
}

export function getTodayIST() {
  const istMs = Date.now() + 5.5 * 60 * 60 * 1000;
  return new Date(istMs).toISOString().slice(0, 10);
}

export function isEventPast(event) {
  const end = String(event?.endDate || event?.startDate || "").trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(end)) return false;
  return end < getTodayIST();
}

export async function closePastEvents() {
  const today = getTodayIST();
  const result = await Event.updateMany(
    {
      status: { $in: ["Live", "Sold Out"] },
      $or: [
        { endDate: { $regex: /^\d{4}-\d{2}-\d{2}$/, $lt: today } },
        {
          $or: [{ endDate: "" }, { endDate: null }, { endDate: { $exists: false } }],
          startDate: { $regex: /^\d{4}-\d{2}-\d{2}$/, $lt: today },
        },
      ],
    },
    { $set: { status: "Closed" } }
  );
  return result?.modifiedCount || 0;
}

export async function listEvents(query = {}, { isAdmin = false } = {}) {
  await closePastEvents();
  const {
    category,
    subcategory,
    city,
    status,
    search,
    featured,
    strictCity,
    page = 1,
    limit = 50,
    sort = "sortOrder",
  } = query;

  const filter = {};
  if (isAdmin) {
    if (status && status !== "All") filter.status = status;
  } else {
    filter.status =
      status && ["Live", "Sold Out"].includes(status) ? status : { $in: ["Live", "Sold Out"] };
  }

  if (category && category !== "All") filter.category = category;
  if (subcategory && subcategory !== "All") filter.subcategory = subcategory;
  if (featured === "true") filter.featured = true;

  if (city && city !== "All") {
    if (strictCity === "true" || isAdmin) {
      filter.city = { $regex: city, $options: "i" };
    } else {
      filter.$or = [
        { category: "Group Trips" },
        { city: { $regex: city, $options: "i" } },
      ];
    }
  }

  if (search && search.trim()) {
    const q = search.trim();
    const searchCond = {
      $or: [
        { title: { $regex: q, $options: "i" } },
        { description: { $regex: q, $options: "i" } },
        { city: { $regex: q, $options: "i" } },
        { venue: { $regex: q, $options: "i" } },
        { subcategory: { $regex: q, $options: "i" } },
        { category: { $regex: q, $options: "i" } },
        { hostName: { $regex: q, $options: "i" } },
        { id: { $regex: q, $options: "i" } },
      ],
    };
    if (filter.$or) {
      filter.$and = [{ $or: filter.$or }, searchCond];
      delete filter.$or;
    } else {
      Object.assign(filter, searchCond);
    }
  }

  const sortMap = {
    newest: { createdAt: -1 },
    price_asc: { price: 1 },
    price_desc: { price: -1 },
    date_asc: { startDate: 1 },
    date_desc: { startDate: -1 },
    sortOrder: { sortOrder: 1, startDate: 1, createdAt: -1 },
  };
  const sortObj = sortMap[sort] || sortMap.sortOrder;

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 50));
  const skip = (pageNum - 1) * limitNum;

  const [events, total] = await Promise.all([
    Event.find(filter)
      .populate("host", "id name role email phone city bio avatarUrl status")
      .sort(sortObj)
      .skip(skip)
      .limit(limitNum),
    Event.countDocuments(filter),
  ]);

  return { events, total, page: pageNum, totalPages: Math.ceil(total / limitNum) };
}

export async function getEventByIdentifier(identifier, { isAdmin = false } = {}) {
  const event = await findEventByIdentifier(identifier);
  if (!event) throw new ApiError(404, "Event not found.");
  if (["Live", "Sold Out"].includes(event.status) && isEventPast(event)) {
    event.status = "Closed";
    await event.save();
  }
  if (!isAdmin && !["Live", "Sold Out"].includes(event.status)) {
    throw new ApiError(404, "Event not found.");
  }
  if (event.host) {
    await event.populate("host", "id name role email phone city bio avatarUrl status");
  }
  return event;
}

function toNullableNum(val, max = null) {
  if (val === undefined || val === null || val === "") return null;
  const n = Number(val);
  if (!Number.isFinite(n) || n < 0) return null;
  const floored = Math.floor(n);
  return max !== null ? Math.min(max, floored) : floored;
}

function formatHoursMinutes(hours, minutes) {
  const h = hours !== null && hours !== undefined ? hours : 0;
  const m = minutes !== null && minutes !== undefined ? minutes : 0;
  const parts = [];
  if (h > 0) parts.push(`${h} ${h === 1 ? "Hour" : "Hours"}`);
  if (m > 0) parts.push(`${m} ${m === 1 ? "Min" : "Mins"}`);
  return parts.join(" ");
}

function escapeRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function isLocationScopedCategory(category) {
  return category === "Group Experiences" || category === "Things to Do";
}

async function assertFeaturedLimit(category, city = "", excludeObjectId = null) {
  const filter = { category, featured: true };
  const cleanCity = String(city || "").trim();
  const cityScoped = isLocationScopedCategory(category) && Boolean(cleanCity);
  if (cityScoped) {
    filter.city = { $regex: `^${escapeRegex(cleanCity)}$`, $options: "i" };
  }
  if (excludeObjectId) filter._id = { $ne: excludeObjectId };
  const count = await Event.countDocuments(filter);
  if (count >= MAX_FEATURED_PER_CATEGORY) {
    const scopeLabel = cityScoped ? `"${category}" in ${cleanCity}` : `"${category}"`;
    throw new ApiError(
      400,
      `Maximum ${MAX_FEATURED_PER_CATEGORY} events can be marked as featured in ${scopeLabel}. Unfeature one first.`
    );
  }
}

async function resolveHostFields(hostId) {
  if (!hostId || !String(hostId).trim()) {
    return { host: null, hostId: "", hostName: "" };
  }
  const cleanId = String(hostId).trim();
  const found = isValidObjectId(cleanId)
    ? await Host.findById(cleanId)
    : await Host.findOne({ id: cleanId });
  if (!found) {
    throw new ApiError(404, "Selected host not found.");
  }
  return { host: found._id, hostId: found.id, hostName: found.name };
}

export async function createEvent(payload, adminId = null) {
  const isFeatured = Boolean(payload.featured);
  if (isFeatured) {
    await assertFeaturedLimit(payload.category, payload.city || payload.departureCity || "");
  }
  const customId = payload.id || `evt-${Date.now()}`;
  const baseSlug = slugify(payload.slug || payload.title) || customId;
  let slug = baseSlug;
  if (await Event.exists({ slug })) {
    slug = `${baseSlug}-${Date.now().toString(36)}`;
  }

  const capacity = Number(payload.capacity ?? payload.seatsLeft ?? 20);
  const coverImage = payload.coverImage ?? payload.image ?? "";

  const city = String(payload.city || payload.departureCity || "").trim();
  const departureCity = String(payload.departureCity || city || "").trim();
  const departureTime = String(payload.departureTime || payload.startTime || "").trim();
  const durationDays = toNullableNum(payload.durationDays);
  const durationNights = toNullableNum(payload.durationNights);
  const durationHours = toNullableNum(payload.durationHours);
  const durationMinutes = toNullableNum(payload.durationMinutes, 59);
  const formattedDuration =
    durationDays !== null || durationNights !== null
      ? (durationNights || 0) > 0
        ? `${durationDays || 0}D / ${durationNights || 0}N`
        : `${durationDays || 0}D`
      : durationHours !== null || durationMinutes !== null
      ? formatHoursMinutes(durationHours, durationMinutes) || String(payload.duration || "").trim()
      : String(payload.duration || "").trim();

  const hostFields = payload.hostId
    ? await resolveHostFields(payload.hostId)
    : { host: null, hostId: "", hostName: String(payload.hostName || "").trim() };

  const startDate = String(payload.startDate || "").trim();
  const endDate = String(payload.endDate || startDate).trim();
  if (startDate && endDate && endDate < startDate) {
    throw new ApiError(400, "End date cannot be before start date.");
  }

  const created = await Event.create({
    id: customId,
    title: payload.title,
    slug,
    description: payload.description || "",
    category: payload.category,
    subcategory: payload.subcategory || "",
    city,
    departureCity,
    state: getStateForCity(city, payload.state),
    venue: payload.venue || "",
    startDate,
    endDate,
    duration: formattedDuration,
    durationDays,
    durationNights,
    durationHours,
    durationMinutes,
    startTime: payload.startTime !== undefined ? String(payload.startTime).trim() : departureTime,
    departureTime,
    status: payload.status && EVENT_STATUSES.includes(payload.status) ? payload.status : "Draft",
    price: Number(payload.price),
    malePrice: payload.malePrice !== undefined ? Number(payload.malePrice) : Number(payload.price),
    femalePrice: payload.femalePrice !== undefined ? Number(payload.femalePrice) : Number(payload.price),
    capacity,
    seatsLeft: payload.seatsLeft !== undefined ? Number(payload.seatsLeft) : capacity,
    coverImage,
    coverImagePublicId: payload.coverImagePublicId || "",
    galleryImages: normalizeGallery(payload.galleryImages),
    dayList: normalizeDayList(payload.dayList),
    inclusions: Array.isArray(payload.inclusions) ? payload.inclusions : [],
    exclusions: Array.isArray(payload.exclusions) ? payload.exclusions : [],
    ...(() => {
      const otherInfoList = normalizeOtherInfoList(payload.otherInfoList);
      return {
        otherInfoList,
        otherInfo:
          otherInfoList.length > 0
            ? serializeOtherInfoList(otherInfoList)
            : normalizeBulletText(payload.otherInfo),
      };
    })(),
    faqs: Array.isArray(payload.faqs) ? payload.faqs : [],
    seoTitle: payload.seoTitle || payload.title,
    seoDesc: payload.seoDesc || payload.description || "",
    policy: normalizeBulletText(payload.policy),
    featured: Boolean(payload.featured),
    sortOrder: Number(payload.sortOrder || 0),
    ...hostFields,
    createdBy: adminId,
  });
  await broadcastEvent("created", created);
  return created;
}

export async function updateEvent(identifier, payload) {
  const event = await findEventByIdentifier(identifier);
  if (!event) throw new ApiError(404, "Event not found.");

  const nextStart = String(payload.startDate ?? event.startDate ?? "").trim().slice(0, 10);
  const nextEnd = String(payload.endDate ?? event.endDate ?? nextStart).trim().slice(0, 10);
  const willBePast = /^\d{4}-\d{2}-\d{2}$/.test(nextEnd) && nextEnd < getTodayIST();
  const wasClosed = event.status === "Closed";

  if (
    wasClosed &&
    willBePast &&
    payload.status !== undefined &&
    payload.status !== "Closed"
  ) {
    throw new ApiError(400, "Closed events are locked and their status cannot be changed. Move the date to the future to reopen.");
  }

  const scalarFields = [
    "title", "description", "category", "subcategory", "city", "departureCity", "state", "venue",
    "startDate", "endDate", "duration", "startTime", "departureTime", "status", "otherInfo",
    "seoTitle", "seoDesc",
  ];
  scalarFields.forEach((f) => {
    if (payload[f] !== undefined) event[f] = payload[f];
  });
  if (payload.policy !== undefined) event.policy = normalizeBulletText(payload.policy);
  if (event.startDate && event.endDate && String(event.endDate) < String(event.startDate)) {
    throw new ApiError(400, "End date cannot be before start date.");
  }

  if (payload.departureCity !== undefined && payload.city === undefined && !event.city) {
    event.city = String(payload.departureCity).trim();
  }
  if (payload.city !== undefined && payload.departureCity === undefined && !event.departureCity) {
    event.departureCity = String(payload.city).trim();
  }
  if (payload.departureTime !== undefined) {
    const dt = String(payload.departureTime).trim();
    event.departureTime = dt;
    if (event.category === "Group Trips" || payload.startTime === undefined) {
      event.startTime = dt;
    }
  } else if (payload.startTime !== undefined && event.category === "Group Trips") {
    event.departureTime = String(payload.startTime).trim();
  }

  if (payload.durationDays !== undefined) {
    event.durationDays = toNullableNum(payload.durationDays);
  }
  if (payload.durationNights !== undefined) {
    event.durationNights = toNullableNum(payload.durationNights);
  }
  if (payload.durationHours !== undefined) {
    event.durationHours = toNullableNum(payload.durationHours);
  }
  if (payload.durationMinutes !== undefined) {
    event.durationMinutes = toNullableNum(payload.durationMinutes, 59);
  }
  const hasDurationParts =
    payload.durationDays !== undefined ||
    payload.durationNights !== undefined ||
    payload.durationHours !== undefined ||
    payload.durationMinutes !== undefined;
  if (hasDurationParts) {
    const hasDays = event.durationDays !== null && event.durationDays !== undefined;
    const hasNights = event.durationNights !== null && event.durationNights !== undefined;
    const hasHours = event.durationHours !== null && event.durationHours !== undefined;
    const hasMins = event.durationMinutes !== null && event.durationMinutes !== undefined;
    if (hasDays || hasNights) {
      const d = hasDays ? event.durationDays : 0;
      const n = hasNights ? event.durationNights : 0;
      event.duration = n > 0 ? `${d}D / ${n}N` : `${d}D`;
    } else if (hasHours || hasMins) {
      event.duration = formatHoursMinutes(event.durationHours, event.durationMinutes);
    } else if (payload.duration !== undefined) {
      event.duration = String(payload.duration).trim();
    }
  }

  if (payload.slug) event.slug = slugify(payload.slug);
  if (payload.price !== undefined) event.price = Number(payload.price);
  if (payload.malePrice !== undefined) event.malePrice = Number(payload.malePrice);
  if (payload.femalePrice !== undefined) event.femalePrice = Number(payload.femalePrice);
  const oldCapacity = Number(event.capacity || 0);
  const oldSeatsLeft = Number(event.seatsLeft ?? oldCapacity);
  if (payload.capacity !== undefined) {
    event.capacity = Math.max(1, Math.floor(Number(payload.capacity) || 1));
    if (payload.seatsLeft === undefined || Number(payload.seatsLeft) === oldSeatsLeft) {
      event.seatsLeft = Math.max(0, oldSeatsLeft + (event.capacity - oldCapacity));
    }
  }
  if (
    payload.seatsLeft !== undefined &&
    (payload.capacity === undefined || Number(payload.seatsLeft) !== oldSeatsLeft)
  ) {
    event.seatsLeft = Math.max(0, Math.floor(Number(payload.seatsLeft) || 0));
  }
  if (event.seatsLeft > event.capacity) {
    event.seatsLeft = event.capacity;
  }

  // Automatic status transitions based on date and seat availability
  if (["Live", "Sold Out"].includes(event.status) && isEventPast(event)) {
    event.status = "Closed";
  } else if (event.status === "Closed" && !isEventPast(event) && (event.endDate || event.startDate)) {
    event.status = event.seatsLeft > 0 ? "Live" : "Sold Out";
  } else if (event.status === "Sold Out" && event.seatsLeft > 0) {
    event.status = "Live";
  } else if (event.status === "Live" && event.seatsLeft === 0) {
    event.status = "Sold Out";
  }
  if (payload.featured !== undefined) event.featured = Boolean(payload.featured);
  if (event.featured) {
    await assertFeaturedLimit(event.category, event.city, event._id);
  }
  if (payload.sortOrder !== undefined) event.sortOrder = Number(payload.sortOrder);
  if (payload.duration !== undefined && !hasDurationParts) {
    event.duration = String(payload.duration).trim();
  }

  if (payload.coverImage !== undefined || payload.image !== undefined) {
    const newImg = payload.coverImage ?? payload.image;
    if (
      payload.coverImagePublicId &&
      event.coverImagePublicId &&
      payload.coverImagePublicId !== event.coverImagePublicId
    ) {
      await deleteFromCloudinary(event.coverImagePublicId);
    }
    event.coverImage = newImg;
    if (payload.coverImagePublicId !== undefined) {
      event.coverImagePublicId = payload.coverImagePublicId;
    }
  }

  if (payload.hostId !== undefined) {
    const hostFields = await resolveHostFields(payload.hostId);
    event.host = hostFields.host;
    event.hostId = hostFields.hostId;
    event.hostName = hostFields.hostName;
  } else if (payload.hostName !== undefined) {
    event.hostName = String(payload.hostName).trim();
  }

  if (payload.galleryImages !== undefined) event.galleryImages = normalizeGallery(payload.galleryImages);
  if (payload.dayList !== undefined) event.dayList = normalizeDayList(payload.dayList);
  if (payload.otherInfoList !== undefined) {
    const list = normalizeOtherInfoList(payload.otherInfoList);
    event.otherInfoList = list;
    event.otherInfo =
      list.length > 0
        ? serializeOtherInfoList(list)
        : payload.otherInfo !== undefined
        ? normalizeBulletText(payload.otherInfo)
        : "";
  }
  if (payload.inclusions !== undefined) event.inclusions = Array.isArray(payload.inclusions) ? payload.inclusions : [];
  if (payload.exclusions !== undefined) event.exclusions = Array.isArray(payload.exclusions) ? payload.exclusions : [];
  if (payload.faqs !== undefined) event.faqs = Array.isArray(payload.faqs) ? payload.faqs : [];

  await event.save();
  await broadcastEvent("updated", event);
  return event;
}

export async function updateEventStatus(identifier, status) {
  if (!EVENT_STATUSES.includes(status)) {
    throw new ApiError(400, `Status must be one of: ${EVENT_STATUSES.join(", ")}`);
  }
  const event = await findEventByIdentifier(identifier);
  if (!event) throw new ApiError(404, "Event not found.");
  if (event.status === "Closed" && status !== "Closed") {
    throw new ApiError(400, "Closed events are locked and their status cannot be changed.");
  }
  event.status = status;
  await event.save();
  await broadcastEvent("updated", event);
  return event;
}

export async function updateEventFeatured(identifier, featured) {
  if (typeof featured !== "boolean") {
    throw new ApiError(400, "featured must be a boolean.");
  }
  const event = await findEventByIdentifier(identifier);
  if (!event) throw new ApiError(404, "Event not found.");
  if (featured && !event.featured) {
    await assertFeaturedLimit(event.category, event.city, event._id);
  }
  event.featured = featured;
  await event.save();
  await broadcastEvent("updated", event);
  return event;
}

export async function deleteEvent(identifier) {
  const event = await findEventByIdentifier(identifier);
  if (!event) throw new ApiError(404, "Event not found.");

  if (event.coverImagePublicId) await deleteFromCloudinary(event.coverImagePublicId);
  for (const img of event.galleryImages || []) {
    if (img.publicId) await deleteFromCloudinary(img.publicId);
  }

  await event.deleteOne();
  await broadcastEvent("deleted", event);
  return event;
}
