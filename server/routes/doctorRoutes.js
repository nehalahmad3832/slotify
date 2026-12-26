import express from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import roleMiddleware from "../middleware/roleMiddleware.js";
import { createDoctor,getAllDoctors,getDoctorById } from "../controllers/doctorController.js";

const router =express.Router();
router.get("/",getAllDoctors)
router.get("/:id",getDoctorById)
router.post("/",authMiddleware,roleMiddleware("admin"),createDoctor);
export default router;