import { ApiError, asyncHandler } from "../utils/helpers.js";
import { mediaService } from "../services/index.js";

export const uploadSingleImage = asyncHandler(async (req, res) => {
  const file = req.file || (req.files && req.files[0]);
  if (!file) {
    throw new ApiError(400, "No image file provided. Send multipart field 'image' or 'file'.");
  }

  const folder = req.body.folder || req.query.folder || "media";
  const label = req.body.label || undefined;
  const tags = req.body.tags
    ? String(req.body.tags).split(",").map((t) => t.trim()).filter(Boolean)
    : [];

  const mediaDoc = await mediaService.uploadAndSaveImage(file, {
    folder,
    label,
    tags,
    adminId: req.admin?._id || null,
  });

  res.status(201).json({ success: true, message: "Image uploaded to Cloudinary.", data: mediaDoc });
});

export const uploadMultipleImages = asyncHandler(async (req, res) => {
  const files = req.files || [];
  if (!files.length) throw new ApiError(400, "No image files provided. Send field 'images'.");

  const folder = req.body.folder || req.query.folder || "events";
  const results = await mediaService.uploadAndSaveMultipleImages(files, {
    folder,
    adminId: req.admin?._id || null,
  });

  res.status(201).json({
    success: true,
    count: results.length,
    message: `${results.length} image(s) uploaded to Cloudinary.`,
    data: results,
  });
});

export const uploadFromUrl = asyncHandler(async (req, res) => {
  const { url, folder = "media", label = "Uploaded Image", tags = [] } = req.body;
  if (!url || !/^https?:\/\//i.test(url)) {
    throw new ApiError(400, "A valid http(s) image URL is required.");
  }

  const mediaDoc = await mediaService.mirrorUrlAndSaveImage({
    url,
    folder,
    label,
    tags,
    adminId: req.admin?._id || null,
  });

  res.status(201).json({ success: true, message: "Image mirrored to Cloudinary.", data: mediaDoc });
});

export const deleteUploadedImage = asyncHandler(async (req, res) => {
  const publicId = decodeURIComponent(req.params[0] || req.params.publicId || req.body.publicId || "");
  if (!publicId) throw new ApiError(400, "Cloudinary publicId is required.");

  const result = await mediaService.deleteByPublicId(publicId);
  res.json({ success: true, message: "Image deleted from Cloudinary.", result });
});

export const listMedia = asyncHandler(async (req, res) => {
  const items = await mediaService.listMedia(req.query);
  res.json({ success: true, count: items.length, data: items });
});

export const createMediaRecord = asyncHandler(async (req, res) => {
  if (!req.body.label || !req.body.url) {
    throw new ApiError(400, "label and url are required.");
  }
  const item = await mediaService.createMediaRecord({
    ...req.body,
    adminId: req.admin?._id || null,
  });
  res.status(201).json({ success: true, data: item });
});

export const deleteMediaRecord = asyncHandler(async (req, res) => {
  await mediaService.deleteMediaById(req.params.id);
  res.json({ success: true, message: "Media item removed." });
});
