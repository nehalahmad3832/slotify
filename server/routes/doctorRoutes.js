import express from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import roleMiddleware from "../middleware/roleMiddleware.js";

import {
  createDoctor,
  getAllDoctors,
  getDoctorById,
  getAvailableSlots,
} from "../controllers/doctorController.js";

const router = express.Router();

router.get("/", getAllDoctors);

router.get("/:doctorId/available-slots", getAvailableSlots);

router.get("/:id", getDoctorById);

router.post("/", authMiddleware, roleMiddleware("admin"), createDoctor);

export default router;
