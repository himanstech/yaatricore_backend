import express from "express";
import * as eventCtrl from "../controllers/eventController.js";
import { protectAdmin, optionalAdmin } from "../middleware/auth.js";

const router = express.Router();

router.get("/", optionalAdmin, eventCtrl.listEvents);
router.get("/:id", optionalAdmin, eventCtrl.getEvent);
router.post("/", protectAdmin, eventCtrl.createEvent);
router.put("/:id", protectAdmin, eventCtrl.updateEvent);
router.patch("/:id/status", protectAdmin, eventCtrl.changeEventStatus);
router.patch("/:id/featured", protectAdmin, eventCtrl.changeEventFeatured);
router.delete("/:id", protectAdmin, eventCtrl.deleteEvent);

export default router;
