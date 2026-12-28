import express from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import roleMiddleware from "../middleware/roleMiddleware.js";
import {
  createAppointment,
  confirmAppointment,
  getMyAppointments,
  cancelAppointment,
  getDoctorTodayAppointments
} from "../controllers/appointmentController.js";

const router = express.Router();

// Patient books an appointment
router.post("/", authMiddleware, roleMiddleware("patient"), createAppointment);
router.patch(
  "/:appointmentId/confirm",
  authMiddleware,
  roleMiddleware("admin", "doctor"),
  confirmAppointment,
);

router.get(
  "/my-appointments",
  authMiddleware,
  roleMiddleware("patient"),
  getMyAppointments,
);

router.patch(
  "/:appointmentId/cancel",
  authMiddleware,
  roleMiddleware("patient"),
  cancelAppointment
)
// Doctor views today's appointments
router.get(
  "/doctor/today",
  authMiddleware,
  roleMiddleware("doctor"),
  getDoctorTodayAppointments
);
export default router;
