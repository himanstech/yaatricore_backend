import { Host, Event } from "../models/index.js";
import { ApiError, isValidObjectId } from "../utils/helpers.js";
import { deleteFromCloudinary } from "../utils/cloudinary.js";
import { emitAdmin, emitPublic } from "../config/socket.js";

export async function findHostByIdentifier(identifier) {
  if (!identifier) return null;
  if (isValidObjectId(identifier)) {
    const byObjId = await Host.findById(identifier);
    if (byObjId) return byObjId;
  }
  return Host.findOne({ id: identifier });
}

export async function listHosts(query = {}, { isAdmin = false } = {}) {
  const { status, search } = query;
  const filter = {};

  if (isAdmin) {
    if (status && status !== "All") filter.status = status;
  } else {
    filter.status = "Active";
  }

  if (search && search.trim()) {
    const q = search.trim();
    filter.$or = [
      { name: { $regex: q, $options: "i" } },
      { role: { $regex: q, $options: "i" } },
      { city: { $regex: q, $options: "i" } },
      { email: { $regex: q, $options: "i" } },
      { phone: { $regex: q, $options: "i" } },
    ];
  }

  return Host.find(filter).sort({ name: 1, createdAt: -1 });
}

export async function getHostByIdentifier(identifier, { isAdmin = false } = {}) {
  const host = await findHostByIdentifier(identifier);
  if (!host) throw new ApiError(404, "Host not found.");
  if (!isAdmin && host.status !== "Active") throw new ApiError(404, "Host not found.");
  return host;
}

export async function createHost(payload) {
  const name = String(payload.name || "").trim();
  if (!name) throw new ApiError(400, "Host name is required.");

  const status = ["Active", "Inactive"].includes(payload.status) ? payload.status : "Active";
  const host = await Host.create({
    id: payload.id || `host-${Date.now()}`,
    name,
    role: String(payload.role || "Trip Host").trim(),
    email: String(payload.email || "").trim().toLowerCase(),
    phone: String(payload.phone || "").trim(),
    city: String(payload.city || "").trim(),
    bio: String(payload.bio || "").trim(),
    avatarUrl: String(payload.avatarUrl || "").trim(),
    avatarPublicId: String(payload.avatarPublicId || "").trim(),
    status,
  });
  emitAdmin("host:created", host.toJSON());
  return host;
}

export async function updateHost(identifier, payload) {
  const host = await findHostByIdentifier(identifier);
  if (!host) throw new ApiError(404, "Host not found.");

  const prevName = host.name;

  if (payload.name !== undefined) {
    const name = String(payload.name).trim();
    if (!name) throw new ApiError(400, "Host name cannot be empty.");
    host.name = name;
  }
  if (payload.role !== undefined) host.role = String(payload.role).trim();
  if (payload.email !== undefined) host.email = String(payload.email).trim().toLowerCase();
  if (payload.phone !== undefined) host.phone = String(payload.phone).trim();
  if (payload.city !== undefined) host.city = String(payload.city).trim();
  if (payload.bio !== undefined) host.bio = String(payload.bio).trim();
  if (payload.status !== undefined && ["Active", "Inactive"].includes(payload.status)) {
    host.status = payload.status;
  }

  if (payload.avatarUrl !== undefined) {
    if (
      payload.avatarPublicId &&
      host.avatarPublicId &&
      payload.avatarPublicId !== host.avatarPublicId
    ) {
      await deleteFromCloudinary(host.avatarPublicId);
    }
    host.avatarUrl = String(payload.avatarUrl || "").trim();
    if (payload.avatarPublicId !== undefined) {
      host.avatarPublicId = String(payload.avatarPublicId || "").trim();
    }
  }

  await host.save();

  // Keep denormalized hostName in sync on linked events
  if (host.name !== prevName) {
    await Event.updateMany(
      { $or: [{ host: host._id }, { hostId: host.id }] },
      { $set: { hostName: host.name } }
    );
  }
  const out = host.toJSON();
  emitPublic("host:updated", {
    id: out.id,
    name: out.name,
    role: out.role,
    city: out.city,
    bio: out.bio,
    phone: out.phone,
    email: out.email,
    avatarUrl: out.avatarUrl,
    status: out.status,
  });
  emitAdmin("host:updated", out);

  return host;
}

export async function deleteHost(identifier) {
  const host = await findHostByIdentifier(identifier);
  if (!host) throw new ApiError(404, "Host not found.");

  if (host.avatarPublicId) {
    await deleteFromCloudinary(host.avatarPublicId);
  }

  // Clear host link from events without deleting the events themselves
  await Event.updateMany(
    { $or: [{ host: host._id }, { hostId: host.id }] },
    { $set: { host: null, hostId: "", hostName: "" } }
  );

  await host.deleteOne();
  emitAdmin("host:deleted", { id: host.id });
  emitPublic("host:deleted", { id: host.id });
  return host;
}
