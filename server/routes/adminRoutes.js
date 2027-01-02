import express from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import roleMiddleware from "../middleware/roleMiddleware.js";
import {
  getAdminDashboardStats,
  getAllDoctorsAdmin,
  updateDoctorAdmin,
  deactivateDoctorAdmin,
  reactivateDoctorAdmin,
  updateDoctorAvailabilityAdmin,
  deleteDoctorAdmin,
  getAllPatientsAdmin,
  getPatientDetailsAdmin,
  getPatientAppointmentsAdmin,
  updateDoctorScheduleAdmin,
  blockDoctorDate,
  unblockDoctorDate
} from "../controllers/adminController.js";

const router = express.Router();

// Admin dashboard statistics
router.get(
  "/dashboard-stats",
  authMiddleware,
  roleMiddleware("admin"),
  getAdminDashboardStats,
);
// Admin views all doctors
router.get(
  "/doctors",
  authMiddleware,
  roleMiddleware("admin"),
  getAllDoctorsAdmin,
);
// Update doctor details
router.patch(
  "/doctors/:doctorId",
  authMiddleware,
  roleMiddleware("admin"),
  updateDoctorAdmin,
);
// Deactivate doctor
router.patch(
  "/doctors/:doctorId/deactivate",
  authMiddleware,
  roleMiddleware("admin"),
  deactivateDoctorAdmin,
);
// Reactivate doctor
router.patch(
  "/doctors/:doctorId/reactivate",
  authMiddleware,
  roleMiddleware("admin"),
  reactivateDoctorAdmin
);
// Update doctor availability
router.patch(
  "/doctors/:doctorId/availability",
  authMiddleware,
  roleMiddleware("admin"),
  updateDoctorAvailabilityAdmin
);
// Delete doctor (soft delete)
router.patch(
  "/doctors/:doctorId/delete",
  authMiddleware,
  roleMiddleware("admin"),
  deleteDoctorAdmin
);
// Get all patients
router.get(
  "/patients",
  authMiddleware,
  roleMiddleware("admin"),
  getAllPatientsAdmin
);
// Get individual patient details
router.get(
  "/patients/:patientId",
  authMiddleware,
  roleMiddleware("admin"),
  getPatientDetailsAdmin
);
// Get patient's appointment history
router.get(
  "/patients/:patientId/appointments",
  authMiddleware,
  roleMiddleware("admin"),
  getPatientAppointmentsAdmin
);
router.patch(
  "/doctors/:doctorId/schedule",
  authMiddleware,
  roleMiddleware("admin"),
  updateDoctorScheduleAdmin
);
router.patch(
  "/doctors/:doctorId/block-date",
  authMiddleware,
  roleMiddleware("admin"),
  blockDoctorDate
);
router.patch(
  "/doctors/:doctorId/unblock-date",
  authMiddleware,
  roleMiddleware("admin"),
  unblockDoctorDate
);
export default router;
