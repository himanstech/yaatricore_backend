import express from "express";
import * as faqCtrl from "../controllers/faqController.js";
import { protectAdmin, optionalAdmin } from "../middleware/auth.js";

const router = express.Router();

router.get("/", optionalAdmin, faqCtrl.listFaqs);
router.post("/tabs", protectAdmin, faqCtrl.addFaqTab);
router.delete("/tabs/:name", protectAdmin, faqCtrl.deleteFaqTab);

router.post("/", protectAdmin, faqCtrl.createFaq);
router.put("/:id", protectAdmin, faqCtrl.updateFaq);
router.delete("/:id", protectAdmin, faqCtrl.deleteFaq);

export default router;
