import express from "express";
import * as authCtrl from "../controllers/authController.js";
import { protectUser } from "../middleware/auth.js";
import { upload } from "../middleware/upload.js";

const router = express.Router();

router.post("/register", authCtrl.register);
router.post("/login", authCtrl.login);
router.post("/forgot-password", authCtrl.forgotPassword);
router.post("/reset-password", authCtrl.resetPassword);

router.get("/me", protectUser, authCtrl.getMe);
router.put("/profile", protectUser, upload.single("avatar"), authCtrl.updateProfile);
router.put("/password", protectUser, authCtrl.changePassword);
router.put("/settings", protectUser, authCtrl.updateSettings);
router.delete("/account", protectUser, authCtrl.deleteAccount);

router.get("/recent-searches", protectUser, authCtrl.getRecentSearches);
router.post("/recent-searches", protectUser, authCtrl.addRecentSearch);
router.delete("/recent-searches", protectUser, authCtrl.deleteRecentSearch);
router.delete("/recent-searches/:term", protectUser, authCtrl.deleteRecentSearch);

export default router;
