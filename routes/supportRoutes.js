import express from "express";
import * as supportCtrl from "../controllers/supportController.js";
import { protectAdmin, protectUser, optionalUser, optionalAdmin } from "../middleware/auth.js";

const router = express.Router();

router.post("/", optionalUser, optionalAdmin, supportCtrl.createTicket);
router.get("/my", protectUser, supportCtrl.getMyTickets);
router.get("/", protectAdmin, supportCtrl.listTickets);
router.get("/:id", optionalUser, optionalAdmin, supportCtrl.getTicket);
router.patch("/:id/status", protectAdmin, supportCtrl.updateTicketStatus);
router.delete("/:id", protectAdmin, supportCtrl.deleteTicket);

export default router;
