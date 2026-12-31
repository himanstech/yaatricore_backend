import express from "express";
import * as hostCtrl from "../controllers/hostController.js";
import { protectAdmin, optionalAdmin } from "../middleware/auth.js";

const router = express.Router();

router.get("/", optionalAdmin, hostCtrl.listHosts);
router.get("/:id", optionalAdmin, hostCtrl.getHost);
router.post("/", protectAdmin, hostCtrl.createHost);
router.put("/:id", protectAdmin, hostCtrl.updateHost);
router.delete("/:id", protectAdmin, hostCtrl.deleteHost);

export default router;
