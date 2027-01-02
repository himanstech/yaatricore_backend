import { City, Event } from "../models/index.js";
import * as constants from "../config/constants.js";
import { ApiError, isValidObjectId } from "../utils/helpers.js";
import { emitAdmin, emitPublic } from "../config/socket.js";

function escapeRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

async function ensureDefaultCities() {
  const count = await City.countDocuments();
  if (count > 0) return;
  const docs = constants.CITIES.map((name, idx) => ({
    name,
    state: constants.CITY_TO_STATE[name] || "",
    active: true,
    sortOrder: idx,
  }));
  await City.insertMany(docs);
}

export async function listCities({ includeInactive = false } = {}) {
  await ensureDefaultCities();
  const filter = includeInactive ? {} : { active: true };
  return City.find(filter).sort({ sortOrder: 1, name: 1 });
}

export async function getActiveCityConfig() {
  const docs = await listCities({ includeInactive: false });
  const cities = docs.map((d) => d.name);
  const cityToState = {};
  docs.forEach((d) => {
    cityToState[d.name] = d.state || constants.CITY_TO_STATE[d.name] || "";
  });
  return { cities, cityToState, cityItems: docs };
}

export async function createCity(payload) {
  await ensureDefaultCities();
  const name = String(payload.name || "").trim();
  const state = String(payload.state || "").trim();
  if (!name) throw new ApiError(400, "City name is required.");

  const exists = await City.findOne({
    name: { $regex: `^${escapeRegex(name)}$`, $options: "i" },
  });
  if (exists) {
    throw new ApiError(409, `City "${exists.name}" already exists.`);
  }

  const maxSortDoc = await City.findOne().sort({ sortOrder: -1 }).lean();
  const sortOrder =
    payload.sortOrder !== undefined
      ? Number(payload.sortOrder) || 0
      : (maxSortDoc?.sortOrder ?? -1) + 1;

  const created = await City.create({
    name,
    state: state || constants.CITY_TO_STATE[name] || "",
    active: payload.active !== undefined ? Boolean(payload.active) : true,
    sortOrder,
  });
  emitAdmin("city:created", created.toJSON());
  if (created.active) emitPublic("city:created", created.toJSON());
  return created;
}

export async function updateCity(id, payload) {
  const city = isValidObjectId(id)
    ? await City.findById(id)
    : await City.findOne({ name: { $regex: `^${escapeRegex(id)}$`, $options: "i" } });
  if (!city) throw new ApiError(404, "City not found.");

  if (payload.name !== undefined) {
    const nextName = String(payload.name).trim();
    if (!nextName) throw new ApiError(400, "City name cannot be empty.");
    const dup = await City.findOne({
      _id: { $ne: city._id },
      name: { $regex: `^${escapeRegex(nextName)}$`, $options: "i" },
    });
    if (dup) throw new ApiError(409, `City "${dup.name}" already exists.`);
    city.name = nextName;
  }
  if (payload.state !== undefined) city.state = String(payload.state).trim();
  if (payload.active !== undefined) city.active = Boolean(payload.active);
  if (payload.sortOrder !== undefined) city.sortOrder = Number(payload.sortOrder) || 0;

  await city.save();
  const payloadOut = city.toJSON();
  emitAdmin("city:updated", payloadOut);
  emitPublic("city:updated", payloadOut);
  return city;
}

export async function deleteCity(id) {
  const city = isValidObjectId(id)
    ? await City.findById(id)
    : await City.findOne({ name: { $regex: `^${escapeRegex(id)}$`, $options: "i" } });
  if (!city) throw new ApiError(404, "City not found.");

  const cityRegex = new RegExp(`^${escapeRegex(city.name)}$`, "i");
  const activeCount = await Event.countDocuments({
    $or: [{ city: cityRegex }, { departureCity: cityRegex }],
    status: { $in: ["Live", "Sold Out"] },
  });
  if (activeCount > 0) {
    throw new ApiError(
      409,
      `Cannot delete "${city.name}" while ${activeCount} active event${activeCount === 1 ? " is" : "s are"} running. Close or reassign them first.`
    );
  }

  await city.deleteOne();
  emitAdmin("city:deleted", { id: String(city._id), name: city.name });
  emitPublic("city:deleted", { id: String(city._id), name: city.name });
  return city;
}
