import mongoose from "mongoose";
import Appointment from "../models/Appointment.js";
import AppointmentCounter from "../models/AppointmentCounter.js";
import Doctor from "../models/Doctor.js";

export const createAppointment = async (req, res) => {
  let counterId = null;
  let tokenNumber = null;

  try {
    const { doctorId, appointmentDate, timeSlot, reason } = req.body;

    // 1. Validate required fields
    if (!doctorId || !appointmentDate || !timeSlot?.trim()) {
      return res.status(400).json({
        success: false,
        message: "Doctor, appointment date and time slot are required",
      });
    }

    // 2. Validate doctor ID
    if (!mongoose.Types.ObjectId.isValid(doctorId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid doctor ID",
      });
    }

    // 3. Validate date format
    if (!/^\d{4}-\d{2}-\d{2}$/.test(appointmentDate)) {
      return res.status(400).json({
        success: false,
        message: "Date must be in YYYY-MM-DD format",
      });
    }

    const selectedDate = new Date(`${appointmentDate}T00:00:00.000Z`);

    if (selectedDate.toISOString().slice(0, 10) !== appointmentDate) {
      return res.status(400).json({
        success: false,
        message: "Invalid appointment date",
      });
    }

    // 4. Prevent past appointments
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);

    if (selectedDate < today) {
      return res.status(400).json({
        success: false,
        message: "Cannot book an appointment in the past",
      });
    }

    // 5. Check doctor availability
    const doctor = await Doctor.findById(doctorId);

    if (!doctor || !doctor.isAvailable) {
      return res.status(404).json({
        success: false,
        message: "Doctor not found or unavailable",
      });
    }


    // 5A. Check doctor's working day
    const days = [
      "Sunday",
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
      "Saturday",
    ];

    const selectedDay = days[selectedDate.getUTCDay()];

    if (!doctor.schedule.workingDays.includes(selectedDay)) {
      return res.status(400).json({
        success: false,
        message: "Doctor is not available on this day",
      });
    }

    // 5B. Generate valid slots from doctor's schedule
    const [startHour, startMinute] = doctor.schedule.startTime
      .split(":")
      .map(Number);

    const [endHour, endMinute] = doctor.schedule.endTime
      .split(":")
      .map(Number);

    const startMinutes = startHour * 60 + startMinute;
    const endMinutes = endHour * 60 + endMinute;

    const duration = doctor.schedule.appointmentDuration;

    const validSlots = [];

    for (
      let currentMinutes = startMinutes;
      currentMinutes + duration <= endMinutes;
      currentMinutes += duration
    ) {
      const slotEnd = currentMinutes + duration;

      const formatTime = (minutes) => {
        const hours = Math.floor(minutes / 60);
        const mins = minutes % 60;

        return `${String(hours).padStart(2, "0")}:${String(
          mins,
        ).padStart(2, "0")}`;
      };

      validSlots.push(
        `${formatTime(currentMinutes)} - ${formatTime(slotEnd)}`
      );
    }

    // 5C. Check whether requested slot is valid
    if (!validSlots.includes(timeSlot.trim())) {
      return res.status(400).json({
        success: false,
        message: "Invalid time slot. Please select an available slot.",
      });
    }


    // 6. Check existing appointment for selected slot
    const existingAppointment = await Appointment.findOne({
      doctor: doctorId,
      appointmentDate: selectedDate,
      timeSlot: timeSlot.trim(),
      status: { $in: ["pending", "confirmed"] },
    });

    if (existingAppointment) {
      return res.status(409).json({
        success: false,
        message: "This time slot is already booked",
      });
    }

    // 7. Atomically create or increment daily token counter
    const counter = await AppointmentCounter.findOneAndUpdate(
      {
        doctor: doctorId,
        appointmentDate: selectedDate,
      },
      {
        $inc: { lastTokenNumber: 1 },
      },
      {
        new: true,
        upsert: true,
        setDefaultsOnInsert: true,
      },
    );

    counterId = counter._id;
    tokenNumber = counter.lastTokenNumber;

    // 8. Create appointment with immediate token assignment
    const appointment = await Appointment.create({
      patient: req.user._id,
      doctor: doctorId,
      appointmentDate: selectedDate,
      timeSlot: timeSlot.trim(),
      reason: reason?.trim() || "",
      tokenNumber,
      status: "pending",
    });

    // 9. Send response
    return res.status(201).json({
      success: true,
      message: "Appointment booked successfully. Waiting for confirmation.",
      appointment,
    });
  } catch (error) {
    console.error("Create Appointment Error:", error);

    // Roll back the counter only if appointment creation failed
    // and this request had already incremented it.
    if (counterId && tokenNumber !== null) {
      try {
        await AppointmentCounter.updateOne(
          {
            _id: counterId,
            lastTokenNumber: tokenNumber,
          },
          {
            $inc: { lastTokenNumber: -1 },
          },
        );
      } catch (rollbackError) {
        console.error("Token rollback failed:", rollbackError);
      }
    }

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Booking conflict. Please try again.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Failed to book appointment",
    });
  }
};

export const confirmAppointment = async (req, res) => {
  try {
    const { appointmentId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(appointmentId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid appointment ID",
      });
    }

    const appointment = await Appointment.findById(appointmentId);

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: "Appointment not found",
      });
    }

    // Only admin or the assigned doctor can confirm
    if (req.user.role === "doctor") {
      const doctor = await Doctor.findOne({ user: req.user._id });

      if (!doctor || !appointment.doctor.equals(doctor._id)) {
        return res.status(403).json({
          success: false,
          message: "You can only confirm your own appointments",
        });
      }
    }

    if (appointment.status !== "pending") {
      return res.status(400).json({
        success: false,
        message: `Cannot confirm an appointment with status: ${appointment.status}`,
      });
    }

    // Update only if the appointment is still pending
    const confirmedAppointment = await Appointment.findOneAndUpdate(
      {
        _id: appointmentId,
        status: "pending",
      },
      {
        $set: { status: "confirmed" },
      },
      { new: true },
    );

    if (!confirmedAppointment) {
      return res.status(409).json({
        success: false,
        message: "Appointment status has already changed",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Appointment confirmed successfully",
      appointment: confirmedAppointment,
    });
  } catch (error) {
    console.error("Confirm Appointment Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to confirm appointment",
    });
  }
};

export const getMyAppointments = async (req, res) => {
  try {
    const { status } = req.query;

    const allowedStatuses = ["pending", "confirmed", "cancelled", "completed"];

    // Validate status filter
    if (status && !allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid appointment status",
      });
    }

    // Build database query
    const query = {
      patient: req.user._id,
    };

    // Add status filter only when provided
    if (status) {
      query.status = status;
    }

    const appointments = await Appointment.find(query)
      .populate({
        path: "doctor",
        select: "specialization qualification consultationFee",
        populate: {
          path: "user",
          select: "name email",
        },
      })
      .sort({ appointmentDate: -1, createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: appointments.length,
      appointments,
    });
  } catch (error) {
    console.error("Get My Appointments Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch appointments",
    });
  }
};
export const cancelAppointment = async (req, res) => {
  try {
    const { appointmentId } = req.params;

    // Validate appointment ID
    if (!mongoose.Types.ObjectId.isValid(appointmentId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid appointment ID",
      });
    }

    // Find appointment belonging to logged-in patient
    const appointment = await Appointment.findOne({
      _id: appointmentId,
      patient: req.user._id,
    });

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: "Appointment not found",
      });
    }

    // Check appointment status
    if (
      appointment.status !== "pending" &&
      appointment.status !== "confirmed"
    ) {
      return res.status(400).json({
        success: false,
        message: "This appointment cannot be cancelled",
      });
    }

    // Update only if status is still pending or confirmed
    const cancelledAppointment = await Appointment.findOneAndUpdate(
      {
        _id: appointmentId,
        patient: req.user._id,
        status: { $in: ["pending", "confirmed"] },
      },
      {
        $set: { status: "cancelled" },
      },
      { new: true },
    );

    if (!cancelledAppointment) {
      return res.status(409).json({
        success: false,
        message: "Appointment status has already changed",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Appointment cancelled successfully",
      appointment: cancelledAppointment,
    });
  } catch (error) {
    console.error("Cancel Appointment Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to cancel appointment",
    });
  }
};

export const getDoctorTodayAppointments = async (req, res) => {
  try {
    const doctor = await Doctor.findOne({
      user: user.user_id,
    });
    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "Doctor profile not found",
      });
    }
    const today = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
    const startOfDay = new Date(`${today}T00:00:00+05:30`);
    const endOfDay = new Date(startOfDay);
    endOfDay.setTime(endOfDay.getTime() + 24 * 60 * 60 * 1000);
    const appointments = await Appointment.find({
      doctor: doctor._id,
      appointmentDate: {
        $gte: startOfDay,
        $lt: endOfDay,
      },
      status: { $in: ["pending", "confirmed"] },
    })
      .populate("patient", "name email")
      .sort({ tokenNumber: 1 });
    return res.status(200).json({
      success: true,
      date: today,
      count: appointments.length,
      appointments,
    });
  } catch (error) {
    console.error("Get Doctor Today Appointments Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch today's appointments",
    });
  }
};

// @desc    Get all appointments of logged-in doctor
// @route   GET /api/appointments/doctor/all
// @access  Doctor
export const getDoctorAllAppointments = async (req, res) => {
  try {
    // Find logged-in doctor's profile
    const doctor = await Doctor.findOne({
      user: req.user._id,
    });

    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "Doctor profile not found",
      });
    }

    // Get all appointments of this doctor
    // Allowed appointment statuses
const allowedStatuses = [
  "pending",
  "confirmed",
  "cancelled",
  "completed",
];

// Get status from query parameters
const { status } = req.query;

// Validate status if provided
if (status && !allowedStatuses.includes(status)) {
  return res.status(400).json({
    success: false,
    message: "Invalid appointment status",
  });
}

// Build filter
const filter = {
  doctor: doctor._id,
};

if (status) {
  filter.status = status;
}

// Fetch appointments
const appointments = await Appointment.find(filter)
  .populate("patient", "name email")
  .sort({
    appointmentDate: -1,
    tokenNumber: 1,
  });
    return res.status(200).json({
      success: true,
      count: appointments.length,
      appointments,
    });
  } catch (error) {
    console.error("Get Doctor All Appointments Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch doctor appointments",
    });
  }
};

// @desc    Mark appointment as completed
// @route   PATCH /api/appointments/:appointmentId/complete
// @access  Doctor
export const completeAppointment = async (req, res) => {
  try {
    const { appointmentId } = req.params;
    // Find logged-in doctor's profile
    const doctor = await Doctor.findOne({
      user: req.user._id,
    });

    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "Doctor profile not found",
      });
    }

    // Find appointment belonging to this doctor
    const appointment = await Appointment.findOne({
      _id: appointmentId,
      doctor: doctor._id,
    });

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: "Appointment not found",
      });
    }

    // Only confirmed appointments can be completed
    if (appointment.status !== "confirmed") {
      return res.status(400).json({
        success: false,
        message: "Only confirmed appointments can be completed",
      });
    }

    // Update appointment status atomically
    const updatedAppointment = await Appointment.findOneAndUpdate(
      {
        _id: appointmentId,
        doctor: doctor._id,
        status: "confirmed",
      },
      {
        $set: {
          status: "completed",
        },
      },
      {
        new: true,
      }
    );

    if (!updatedAppointment) {
      return res.status(409).json({
        success: false,
        message: "Appointment status changed. Please try again.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Appointment marked as completed",
      appointment: updatedAppointment,
    });
  } catch (error) {
    console.error("Complete Appointment Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to complete appointment",
    });
  }
};
// @desc    Admin views all clinic appointments
// @route   GET /api/appointments/admin/all
// @access  Admin
export const getAllAppointmentsAdmin = async (req, res) => {
  try {
    const { status, doctorId, date } = req.query;

    // Allowed appointment statuses
    const allowedStatuses = [
      "pending",
      "confirmed",
      "cancelled",
      "completed",
    ];

    // Validate status
    if (status && !allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid appointment status",
      });
    }

    // Build filter
    const filter = {};

    if (status) {
      filter.status = status;
    }

    // Filter by doctor
    if (doctorId) {
      const doctor = await Doctor.findById(doctorId);

      if (!doctor) {
        return res.status(404).json({
          success: false,
          message: "Doctor not found",
        });
      }

      filter.doctor = doctor._id;
    }

    // Filter by appointment date
    if (date) {
      const isValidDate = /^\d{4}-\d{2}-\d{2}$/.test(date);

      const startOfDay = new Date(`${date}T00:00:00.000Z`);

      if (!isValidDate || Number.isNaN(startOfDay.getTime()) ||
          startOfDay.toISOString().slice(0, 10) !== date) {
        return res.status(400).json({
          success: false,
          message: "Invalid date. Use YYYY-MM-DD format",
        });
      }

      const endOfDay = new Date(startOfDay);
      endOfDay.setUTCDate(endOfDay.getUTCDate() + 1);

      filter.appointmentDate = {
        $gte: startOfDay,
        $lt: endOfDay,
      };
    }

    // Fetch appointments
    const appointments = await Appointment.find(filter)
      .populate("patient", "name email")
      .populate({
        path: "doctor",
        select: "specialization qualification consultationFee",
        populate: {
          path: "user",
          select: "name email",
        },
      })
      .sort({
        appointmentDate: -1,
        createdAt: -1,
      });

    return res.status(200).json({
      success: true,
      count: appointments.length,
      appointments,
    });
  } catch (error) {
    console.error("Get All Admin Appointments Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch appointments",
    });
  }
};
export const getDoctorDashboardStats = async (req, res) => {
  try {
    // 1. Find logged-in doctor's profile
    const doctor = await Doctor.findOne({
      user: req.user._id,
    });

    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "Doctor profile not found",
      });
    }

    // 2. Get today's date in India
    const today = new Date().toLocaleDateString("en-CA", {
      timeZone: "Asia/Kolkata",
    });

    const startOfDay = new Date(`${today}T00:00:00.000Z`);
    const endOfDay = new Date(`${today}T23:59:59.999Z`);

    // 3. Count appointments
    const [
      totalAppointments,
      todayAppointments,
      pendingAppointments,
      confirmedAppointments,
      completedAppointments,
      cancelledAppointments,
    ] = await Promise.all([
      Appointment.countDocuments({ doctor: doctor._id }),

      Appointment.countDocuments({
        doctor: doctor._id,
        appointmentDate: {
          $gte: startOfDay,
          $lte: endOfDay,
        },
      }),

      Appointment.countDocuments({
        doctor: doctor._id,
        status: "pending",
      }),

      Appointment.countDocuments({
        doctor: doctor._id,
        status: "confirmed",
      }),

      Appointment.countDocuments({
        doctor: doctor._id,
        status: "completed",
      }),

      Appointment.countDocuments({
        doctor: doctor._id,
        status: "cancelled",
      }),
    ]);

    // 4. Send response
    return res.status(200).json({
      success: true,
      stats: {
        totalAppointments,
        todayAppointments,
        pendingAppointments,
        confirmedAppointments,
        completedAppointments,
        cancelledAppointments,
      },
    });

  } catch (error) {
    console.error("Doctor dashboard stats error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};
// Get confirmed appointment slip for logged-in patient
export const getAppointmentSlip = async (req, res) => {
  try {
    const { appointmentId } = req.params;

    // 1. Validate appointment ID
    if (!mongoose.Types.ObjectId.isValid(appointmentId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid appointment ID",
      });
    }

    // 2. Find appointment belonging to logged-in patient
    const appointment = await Appointment.findOne({
      _id: appointmentId,
      patient: req.user._id,
      status: "confirmed",
    })
      .populate("patient", "name email")
      .populate({
        path: "doctor",
        select: "specialization qualification consultationFee",
        populate: {
          path: "user",
          select: "name email",
        },
      });

    // 3. Check appointment
    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: "Confirmed appointment not found",
      });
    }

    // 4. Return slip details
    return res.status(200).json({
      success: true,
      message: "Appointment slip fetched successfully",
      slip: {
        appointmentId: appointment._id,
        tokenNumber: appointment.tokenNumber,
        patient: appointment.patient,
        doctor: appointment.doctor,
        appointmentDate: appointment.appointmentDate,
        timeSlot: appointment.timeSlot,
        reason: appointment.reason,
        status: appointment.status,
        consultationFee: appointment.doctor.consultationFee,
      },
    });

  } catch (error) {
    console.error("Get Appointment Slip Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch appointment slip",
    });
  }
};