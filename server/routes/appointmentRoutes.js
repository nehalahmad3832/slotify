import express from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import roleMiddleware from "../middleware/roleMiddleware.js";
import {
  createAppointment,
  confirmAppointment,
  getMyAppointments,
  cancelAppointment,
  getDoctorTodayAppointments,
  getDoctorAllAppointments,
  completeAppointment,
  getAllAppointmentsAdmin,
  getDoctorDashboardStats,
  getAppointmentSlip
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
// Doctor views all appointments
router.get(
  "/doctor/all",
  authMiddleware,
  roleMiddleware("doctor"),
  getDoctorAllAppointments
);
// Doctor marks appointment as completed
router.patch(
  "/:appointmentId/complete",
  authMiddleware,
  roleMiddleware("doctor"),
  completeAppointment
);
// Admin views all clinic appointments
router.get(
  "/admin/all",
  authMiddleware,
  roleMiddleware("admin"),
  getAllAppointmentsAdmin
);
router.get(
  "/doctor/dashboard-stats",
  authMiddleware,
  roleMiddleware("doctor"),
  getDoctorDashboardStats
);
router.get(
  "/:appointmentId/slip",
  authMiddleware,
  roleMiddleware("patient"),
  getAppointmentSlip
);
export default router;
