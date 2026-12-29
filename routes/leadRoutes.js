import express from "express";
import * as leadCtrl from "../controllers/leadController.js";
import { protectAdmin } from "../middleware/auth.js";

const router = express.Router();

router.post("/", leadCtrl.createLead);
router.get("/", protectAdmin, leadCtrl.listLeads);
router.get("/:id", protectAdmin, leadCtrl.getLead);
router.patch("/:id/status", protectAdmin, leadCtrl.updateLeadStatus);
router.post("/:id/message", protectAdmin, leadCtrl.messageLead);
router.delete("/:id", protectAdmin, leadCtrl.deleteLead);

export default router;
