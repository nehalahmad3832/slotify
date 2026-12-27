import express from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import roleMiddleware from "../middleware/roleMiddleware.js";
import { createAppointment,confirmAppointment} from "../controllers/appointmentController.js";

const router = express.Router();

// Patient books an appointment
router.post(
  "/",
  authMiddleware,
  roleMiddleware("patient"),
  createAppointment
);
router.patch(
  "/:appointmentId/confirm",
  authMiddleware,
  roleMiddleware("admin", "doctor"),
  confirmAppointment
);

export default router;
