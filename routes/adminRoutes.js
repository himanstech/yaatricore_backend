import express from "express";
import * as adminAuthCtrl from "../controllers/adminAuthController.js";
import { getAdminDashboard } from "../controllers/siteController.js";
import { protectAdmin } from "../middleware/auth.js";
import { upload } from "../middleware/upload.js";

const router = express.Router();

router.post("/auth/login", adminAuthCtrl.login);
router.post("/auth/logout", adminAuthCtrl.logout);
router.post("/auth/forgot-password", adminAuthCtrl.forgotPassword);
router.post("/auth/reset-password", adminAuthCtrl.resetPassword);

router.get("/auth/me", protectAdmin, adminAuthCtrl.getMe);
router.put("/auth/profile", protectAdmin, upload.single("avatar"), adminAuthCtrl.updateProfile);
router.put("/auth/password", protectAdmin, adminAuthCtrl.changePassword);

router.get("/dashboard", protectAdmin, getAdminDashboard);

export default router;
