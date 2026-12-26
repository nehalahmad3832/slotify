import express from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import roleMiddleware from "../middleware/roleMiddleware.js";
import { createDoctor } from "../controllers/doctorController.js";

const router =express.Router();
router.post("/",authMiddleware,roleMiddleware("admin"),createDoctor);
export default router;