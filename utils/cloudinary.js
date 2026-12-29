import { cloudinary } from "../config/cloudinary.js";
import { env } from "../config/env.js";

const ALLOWED_FOLDERS = new Set([
  "events",
  "blogs",
  "avatars",
  "testimonials",
  "media",
  "misc",
]);

export function resolveFolder(subfolder = "media") {
  const clean = String(subfolder || "media")
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "");
  const safeSub = ALLOWED_FOLDERS.has(clean) ? clean : "media";
  return `${env.cloudinary.baseFolder}/${safeSub}`;
}

export function uploadBufferToCloudinary(buffer, options = {}) {
  const folder = resolveFolder(options.folder);
  const uploadOpts = {
    folder,
    resource_type: "image",
    quality: "auto",
    fetch_format: "auto",
    ...(options.publicId ? { public_id: options.publicId } : {}),
    ...(options.tags ? { tags: options.tags } : {}),
  };

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(uploadOpts, (error, result) => {
      if (error) return reject(error);
      resolve({
        url: result.secure_url,
        publicId: result.public_id,
        folder: result.folder || folder,
        format: result.format || "",
        width: result.width || 0,
        height: result.height || 0,
        bytes: result.bytes || 0,
        resourceType: result.resource_type || "image",
      });
    });
    stream.end(buffer);
  });
}

export async function uploadUrlToCloudinary(imageUrl, options = {}) {
  const folder = resolveFolder(options.folder);
  const result = await cloudinary.uploader.upload(imageUrl, {
    folder,
    resource_type: "image",
    quality: "auto",
    fetch_format: "auto",
    ...(options.publicId ? { public_id: options.publicId } : {}),
    ...(options.tags ? { tags: options.tags } : {}),
  });
  return {
    url: result.secure_url,
    publicId: result.public_id,
    folder: result.folder || folder,
    format: result.format || "",
    width: result.width || 0,
    height: result.height || 0,
    bytes: result.bytes || 0,
    resourceType: result.resource_type || "image",
  };
}

export async function deleteFromCloudinary(publicId) {
  if (!publicId) return { result: "skipped" };
  try {
    return await cloudinary.uploader.destroy(publicId, { resource_type: "image" });
  } catch (err) {
    console.warn(`[Cloudinary] Failed to delete ${publicId}: ${err.message}`);
    return { result: "error", error: err.message };
  }
}
