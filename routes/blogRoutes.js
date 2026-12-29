import express from "express";
import * as blogCtrl from "../controllers/blogController.js";
import { protectAdmin, optionalAdmin } from "../middleware/auth.js";

const router = express.Router();

router.get("/", optionalAdmin, blogCtrl.listBlogs);
router.get("/:idOrSlug", optionalAdmin, blogCtrl.getBlog);
router.post("/", protectAdmin, blogCtrl.createBlog);
router.put("/:idOrSlug", protectAdmin, blogCtrl.updateBlog);
router.patch("/:idOrSlug/status", protectAdmin, blogCtrl.changeBlogStatus);
router.delete("/:idOrSlug", protectAdmin, blogCtrl.deleteBlog);

export default router;
