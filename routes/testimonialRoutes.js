import express from "express";
import * as testimonialCtrl from "../controllers/testimonialController.js";
import { protectAdmin, optionalAdmin } from "../middleware/auth.js";

const router = express.Router();

router.get("/", optionalAdmin, testimonialCtrl.listTestimonials);
router.get("/:id", optionalAdmin, testimonialCtrl.getTestimonial);
router.post("/", protectAdmin, testimonialCtrl.createTestimonial);
router.put("/:id", protectAdmin, testimonialCtrl.updateTestimonial);
router.delete("/:id", protectAdmin, testimonialCtrl.deleteTestimonial);

export default router;
