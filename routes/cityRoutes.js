import express from "express";
import * as cityCtrl from "../controllers/cityController.js";
import { optionalAdmin, protectAdmin } from "../middleware/auth.js";

const router = express.Router();

router.get("/", optionalAdmin, cityCtrl.listCities);
router.post("/", protectAdmin, cityCtrl.createCity);
router.put("/:id", protectAdmin, cityCtrl.updateCity);
router.delete("/:id", protectAdmin, cityCtrl.deleteCity);

export default router;
