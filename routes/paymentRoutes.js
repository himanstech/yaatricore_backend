import express from "express";
import * as paymentCtrl from "../controllers/paymentController.js";
import { optionalUser, protectAdmin } from "../middleware/auth.js";

const router = express.Router();

router.get("/config", paymentCtrl.getPaymentConfig);
router.get("/refund-policy", paymentCtrl.getRefundPolicy);
router.post("/create-order", optionalUser, paymentCtrl.createOrder);
router.post("/verify", optionalUser, paymentCtrl.verifyPayment);
router.post("/webhook", paymentCtrl.webhook);

router.get("/", protectAdmin, paymentCtrl.listPaymentsAdmin);
router.get("/refunds", protectAdmin, paymentCtrl.listRefundsAdmin);
router.get("/refunds/:refundId", protectAdmin, paymentCtrl.getRefundStatus);
router.get("/:paymentId", protectAdmin, paymentCtrl.getPaymentDetails);

export default router;
