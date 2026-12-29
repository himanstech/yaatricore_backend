import { Media } from "../models/index.js";
import { ApiError, generateId, isValidObjectId } from "../utils/helpers.js";
import {
  uploadBufferToCloudinary,
  uploadUrlToCloudinary,
  deleteFromCloudinary,
} from "../utils/cloudinary.js";

export async function uploadAndSaveImage(file, { folder = "media", label, tags = [], adminId = null } = {}) {
  const uploaded = await uploadBufferToCloudinary(file.buffer, { folder, tags });
  return Media.create({
    id: generateId("m"),
    label: label || file.originalname.replace(/\.[^.]+$/, ""),
    url: uploaded.url,
    publicId: uploaded.publicId,
    folder: uploaded.folder,
    format: uploaded.format,
    width: uploaded.width,
    height: uploaded.height,
    bytes: uploaded.bytes,
    resourceType: uploaded.resourceType,
    tags,
    uploadedBy: adminId,
  });
}

export async function uploadAndSaveMultipleImages(files, { folder = "events", adminId = null } = {}) {
  return Promise.all(
    files.map((file) => uploadAndSaveImage(file, { folder, adminId }))
  );
}

export async function mirrorUrlAndSaveImage({ url, folder = "media", label = "Uploaded Image", tags = [], adminId = null }) {
  const uploaded = await uploadUrlToCloudinary(url, {
    folder,
    tags: Array.isArray(tags) ? tags : [],
  });
  return Media.create({
    id: generateId("m"),
    label,
    url: uploaded.url,
    publicId: uploaded.publicId,
    folder: uploaded.folder,
    format: uploaded.format,
    width: uploaded.width,
    height: uploaded.height,
    bytes: uploaded.bytes,
    resourceType: uploaded.resourceType,
    tags: Array.isArray(tags) ? tags : [],
    uploadedBy: adminId,
  });
}

export async function deleteByPublicId(publicId) {
  const result = await deleteFromCloudinary(publicId);
  await Media.deleteOne({ publicId });
  return result;
}

export async function listMedia({ folder, search } = {}) {
  const filter = {};
  if (folder) filter.folder = { $regex: folder, $options: "i" };
  if (search) filter.label = { $regex: search, $options: "i" };
  return Media.find(filter).sort({ createdAt: -1 });
}

export async function createMediaRecord({ id, label, url, publicId = "", folder = "yatracore/media", tags = [], adminId = null }) {
  return Media.create({
    id: id || generateId("m"),
    label,
    url,
    publicId,
    folder,
    tags: Array.isArray(tags) ? tags : [],
    uploadedBy: adminId,
  });
}

export async function deleteMediaById(identifier) {
  const item = isValidObjectId(identifier)
    ? await Media.findById(identifier)
    : await Media.findOne({ id: identifier });
  if (!item) throw new ApiError(404, "Media item not found.");
  if (item.publicId) await deleteFromCloudinary(item.publicId);
  await item.deleteOne();
  return item;
}
