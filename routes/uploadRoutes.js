import express from "express";
import * as uploadCtrl from "../controllers/uploadController.js";
import { protectAdmin, optionalUser, optionalAdmin } from "../middleware/auth.js";
import { upload } from "../middleware/upload.js";

function requireUserOrAdmin(req, res, next) {
  if (req.admin || req.user) return next();
  return res.status(401).json({ success: false, message: "Authentication required to upload images." });
}

export const uploadRouter = express.Router();

uploadRouter.post(
  "/image",
  optionalUser,
  optionalAdmin,
  requireUserOrAdmin,
  upload.single("image"),
  uploadCtrl.uploadSingleImage
);
uploadRouter.post(
  "/file",
  optionalUser,
  optionalAdmin,
  requireUserOrAdmin,
  upload.single("file"),
  uploadCtrl.uploadSingleImage
);
uploadRouter.post(
  "/images",
  protectAdmin,
  upload.array("images", 10),
  uploadCtrl.uploadMultipleImages
);
uploadRouter.post("/from-url", protectAdmin, uploadCtrl.uploadFromUrl);
uploadRouter.delete("/*", protectAdmin, uploadCtrl.deleteUploadedImage);

export const mediaRouter = express.Router();

mediaRouter.get("/", protectAdmin, uploadCtrl.listMedia);
mediaRouter.post("/", protectAdmin, uploadCtrl.createMediaRecord);
mediaRouter.delete("/:id", protectAdmin, uploadCtrl.deleteMediaRecord);
