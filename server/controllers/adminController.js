import User from "../models/User.js";
import Doctor from "../models/Doctor.js";
import Appointment from "../models/Appointment.js";
import mongoose from "mongoose";
// @desc    Get admin dashboard statistics
// @route   GET /api/admin/dashboard-stats
// @access  Admin
export const getAdminDashboardStats = async (req, res) => {
  try {
    // Get today's date in India
    const today = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());

    // Appointment dates are stored as UTC calendar dates
    const startOfDay = new Date(`${today}T00:00:00.000Z`);

    const endOfDay = new Date(startOfDay);
    endOfDay.setUTCDate(endOfDay.getUTCDate() + 1);

    // Count patients
    const totalPatients = await User.countDocuments({
      role: "patient",
    });

    // Count doctors
    const totalDoctors = await Doctor.countDocuments();

    // Count today's appointments
    const todayAppointments = await Appointment.countDocuments({
      appointmentDate: {
        $gte: startOfDay,
        $lt: endOfDay,
      },
    });

    // Count appointments by status
    const [
      pendingAppointments,
      confirmedAppointments,
      completedAppointments,
      cancelledAppointments,
    ] = await Promise.all([
      Appointment.countDocuments({ status: "pending" }),
      Appointment.countDocuments({ status: "confirmed" }),
      Appointment.countDocuments({ status: "completed" }),
      Appointment.countDocuments({ status: "cancelled" }),
    ]);

    return res.status(200).json({
      success: true,
      date: today,
      statistics: {
        totalPatients,
        totalDoctors,
        todayAppointments,
        pendingAppointments,
        confirmedAppointments,
        completedAppointments,
        cancelledAppointments,
      },
    });
  } catch (error) {
    console.error("Admin Dashboard Stats Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch dashboard statistics",
    });
  }
};
// @desc    Admin views all doctors
// @route   GET /api/admin/doctors
// @access  Admin
export const getAllDoctorsAdmin = async (req, res) => {
  try {
    const doctors = await Doctor.find()
      .populate({
        path: "user",
        select: "name email isActive",
      })
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: doctors.length,
      doctors,
    });
  } catch (error) {
    console.error("Get All Doctors Admin Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch doctors",
    });
  }
};
// @desc    Admin updates doctor details
// @route   PATCH /api/admin/doctors/:doctorId
// @access  Admin
export const updateDoctorAdmin = async (req, res) => {
  try {
    const { doctorId } = req.params;

    const {
      name,
      email,
      specialization,
      qualification,
      experience,
      consultationFee,
      description,
      profileImage,
      isAvailable,
    } = req.body;

    // Find doctor profile
    const doctor = await Doctor.findById(doctorId);
    // Prevent updating deleted doctors
    if (doctor.isDeleted) {
      return res.status(400).json({
        success: false,
        message: "Cannot update a deleted doctor",
      });
    }
    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "Doctor not found",
      });
    }

    // Find linked user account
    const user = await User.findById(doctor.user);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Doctor user account not found",
      });
    }

    // Update user details
    if (name !== undefined) {
      user.name = name;
    }

    if (email !== undefined) {
      const existingUser = await User.findOne({
        email: email.toLowerCase(),
        _id: { $ne: user._id },
      });

      if (existingUser) {
        return res.status(409).json({
          success: false,
          message: "Email already in use",
        });
      }

      user.email = email.toLowerCase();
    }

    // Update doctor professional details
    if (specialization !== undefined) {
      doctor.specialization = specialization;
    }

    if (qualification !== undefined) {
      doctor.qualification = qualification;
    }

    if (experience !== undefined) {
      doctor.experience = experience;
    }

    if (consultationFee !== undefined) {
      doctor.consultationFee = consultationFee;
    }

    if (description !== undefined) {
      doctor.description = description;
    }

    if (profileImage !== undefined) {
      doctor.profileImage = profileImage;
    }

    if (isAvailable !== undefined) {
      doctor.isAvailable = isAvailable;
    }

    await user.save();
    await doctor.save();

    return res.status(200).json({
      success: true,
      message: "Doctor details updated successfully",
      doctor,
      user: {
        name: user.name,
        email: user.email,
        role: user.role,
        isActive: user.isActive,
      },
    });
  } catch (error) {
    console.error("Update Doctor Admin Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update doctor details",
    });
  }
};
// @desc    Admin deactivates a doctor
// @route   PATCH /api/admin/doctors/:doctorId/deactivate
// @access  Admin
export const deactivateDoctorAdmin = async (req, res) => {
  try {
    const { doctorId } = req.params;

    // Find doctor profile
    const doctor = await Doctor.findById(doctorId);

    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "Doctor not found",
      });
    }

    // Find linked user account
    const user = await User.findById(doctor.user);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Doctor user account not found",
      });
    }

    // Check if already deactivated
    if (!user.isActive) {
      return res.status(400).json({
        success: false,
        message: "Doctor is already deactivated",
      });
    }

    // Deactivate doctor
    user.isActive = false;
    doctor.isAvailable = false;

    await user.save();
    await doctor.save();

    return res.status(200).json({
      success: true,
      message: "Doctor deactivated successfully",
    });
  } catch (error) {
    console.error("Deactivate Doctor Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to deactivate doctor",
    });
  }
};
// @desc    Admin reactivates a doctor
// @route   PATCH /api/admin/doctors/:doctorId/reactivate
// @access  Admin
export const reactivateDoctorAdmin = async (req, res) => {
  try {
    const { doctorId } = req.params;

    // Find doctor profile
    const doctor = await Doctor.findById(doctorId);
    if (doctor.isDeleted) {
      return res.status(400).json({
        success: false,
        message: "Deleted doctor cannot be reactivated",
      });
    }
    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "Doctor not found",
      });
    }

    // Find linked user account
    const user = await User.findById(doctor.user);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Doctor user account not found",
      });
    }

    // Check if already active
    if (user.isActive) {
      return res.status(400).json({
        success: false,
        message: "Doctor is already active",
      });
    }

    // Reactivate doctor account
    user.isActive = true;

    // Doctor availability remains false
    doctor.isAvailable = false;

    await user.save();
    await doctor.save();

    return res.status(200).json({
      success: true,
      message: "Doctor reactivated successfully",
    });
  } catch (error) {
    console.error("Reactivate Doctor Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to reactivate doctor",
    });
  }
};
// @desc    Admin updates doctor availability
// @route   PATCH /api/admin/doctors/:doctorId/availability
// @access  Admin
export const updateDoctorAvailabilityAdmin = async (req, res) => {
  try {
    const { doctorId } = req.params;
    const { isAvailable } = req.body;

    // Validate availability value
    if (typeof isAvailable !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "isAvailable must be true or false",
      });
    }

    // Find doctor profile
    const doctor = await Doctor.findById(doctorId);
    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "Doctor not found",
      });
    }
    if (doctor.isDeleted) {
      return res.status(400).json({
        success: false,
        message: "Cannot update availability of a deleted doctor",
      });
    }

    // Find linked user account
    const user = await User.findById(doctor.user);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Doctor user account not found",
      });
    }

    // Prevent availability for deactivated doctors
    if (!user.isActive && isAvailable) {
      return res.status(400).json({
        success: false,
        message: "Cannot make a deactivated doctor available",
      });
    }

    doctor.isAvailable = isAvailable;

    await doctor.save();

    return res.status(200).json({
      success: true,
      message: `Doctor is now ${isAvailable ? "available" : "unavailable"}`,
      isAvailable: doctor.isAvailable,
    });
  } catch (error) {
    console.error("Update Doctor Availability Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update doctor availability",
    });
  }
};
// @desc    Admin deletes a doctor (soft delete)
// @route   PATCH /api/admin/doctors/:doctorId/delete
// @access  Admin
export const deleteDoctorAdmin = async (req, res) => {
  try {
    const { doctorId } = req.params;

    // Find doctor profile
    const doctor = await Doctor.findById(doctorId);

    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "Doctor not found",
      });
    }

    // Check if already deleted
    if (doctor.isDeleted) {
      return res.status(400).json({
        success: false,
        message: "Doctor is already deleted",
      });
    }

    // Find linked user account
    const user = await User.findById(doctor.user);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Doctor user account not found",
      });
    }

    // Soft delete doctor
    doctor.isDeleted = true;
    doctor.isAvailable = false;
    user.isActive = false;

    await user.save();
    await doctor.save();

    return res.status(200).json({
      success: true,
      message: "Doctor deleted successfully",
    });
  } catch (error) {
    console.error("Delete Doctor Admin Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to delete doctor",
    });
  }
};

// @desc    Admin gets all patients
// @route   GET /api/admin/patients
// @access  Admin
export const getAllPatientsAdmin = async (req, res) => {
  try {
    const { search } = req.query;

    // Build filter
    const filter = {
      role: "patient",
    };

    // Search patients by name or email
    if (search) {
      filter.$or = [
        {
          name: {
            $regex: search,
            $options: "i",
          },
        },
        {
          email: {
            $regex: search,
            $options: "i",
          },
        },
      ];
    }

    const patients = await User.find(filter)
      .select("-password")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: patients.length,
      patients,
    });
  } catch (error) {
    console.error("Get All Patients Admin Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch patients",
    });
  }
};
// @desc    Admin gets a single patient's details
// @route   GET /api/admin/patients/:patientId
// @access  Admin
export const getPatientDetailsAdmin = async (req, res) => {
  try {
    const { patientId } = req.params;

    // Validate patient ID
    if (!mongoose.Types.ObjectId.isValid(patientId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid patient ID",
      });
    }

    // Find patient
    const patient = await User.findOne({
      _id: patientId,
      role: "patient",
    }).select("-password");

    if (!patient) {
      return res.status(404).json({
        success: false,
        message: "Patient not found",
      });
    }

    return res.status(200).json({
      success: true,
      patient,
    });
  } catch (error) {
    console.error("Get Patient Details Admin Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch patient details",
    });
  }
};
// @desc    Admin gets a patient's appointment history
// @route   GET /api/admin/patients/:patientId/appointments
// @access  Admin
export const getPatientAppointmentsAdmin = async (req, res) => {
  try {
    const { patientId } = req.params;
    const { status } = req.query;

    // Validate patient ID
    if (!mongoose.Types.ObjectId.isValid(patientId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid patient ID",
      });
    }

    // Check if patient exists
    const patient = await User.findOne({
      _id: patientId,
      role: "patient",
    }).select("name email");

    if (!patient) {
      return res.status(404).json({
        success: false,
        message: "Patient not found",
      });
    }

    // Validate appointment status
    const allowedStatuses = ["pending", "confirmed", "cancelled", "completed"];

    if (status && !allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid appointment status",
      });
    }

    // Build appointment filter
    const filter = {
      patient: patientId,
    };

    if (status) {
      filter.status = status;
    }

    // Fetch patient's appointments
    const appointments = await Appointment.find(filter)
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
      patient,
      count: appointments.length,
      appointments,
    });
  } catch (error) {
    console.error("Get Patient Appointments Admin Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch patient appointments",
    });
  }
};

export const updateDoctorScheduleAdmin = async (req, res) => {
  try {
    const { doctorId } = req.params;

    const { workingDays, startTime, endTime, appointmentDuration } = req.body;

    // Find doctor
    const doctor = await Doctor.findById(doctorId);

    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "Doctor not found",
      });
    }

    if (doctor.isDeleted) {
      return res.status(400).json({
        success: false,
        message: "Cannot update schedule of a deleted doctor",
      });
    }

    // Validate working days
    const validDays = [
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
      "Saturday",
      "Sunday",
    ];

    if (
      !Array.isArray(workingDays) ||
      workingDays.length === 0 ||
      workingDays.some((day) => !validDays.includes(day)) ||
      new Set(workingDays).size !== workingDays.length
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide valid, unique working days",
      });
    }

    // Validate time format (HH:mm)
    const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;

    if (!timeRegex.test(startTime) || !timeRegex.test(endTime)) {
      return res.status(400).json({
        success: false,
        message: "Time must be in HH:mm format",
      });
    }

    // Convert time into minutes
    const [startHour, startMinute] = startTime.split(":").map(Number);
    const [endHour, endMinute] = endTime.split(":").map(Number);

    const startMinutes = startHour * 60 + startMinute;
    const endMinutes = endHour * 60 + endMinute;

    if (endMinutes <= startMinutes) {
      return res.status(400).json({
        success: false,
        message: "End time must be later than start time",
      });
    }

    // Validate appointment duration
    if (![15, 30, 60].includes(appointmentDuration)) {
      return res.status(400).json({
        success: false,
        message: "Appointment duration must be 15, 30, or 60 minutes",
      });
    }

    // Update schedule
    doctor.schedule = {
      workingDays,
      startTime,
      endTime,
      appointmentDuration,
    };

    await doctor.save();

    return res.status(200).json({
      success: true,
      message: "Doctor schedule updated successfully",
      schedule: doctor.schedule,
    });
  } catch (error) {
    console.error("Update Doctor Schedule Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update doctor schedule",
    });
  }
};
export const blockDoctorDate = async (req, res) => {
  try {
    const { doctorId } = req.params;
    const { date, reason } = req.body;

    // 1. Validate date
    if (!date) {
      return res.status(400).json({
        success: false,
        message: "Date is required",
      });
    }

    // 2. Validate date format
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({
        success: false,
        message: "Invalid date format. Use YYYY-MM-DD",
      });
    }

    const selectedDate = new Date(`${date}T00:00:00.000Z`);

    if (selectedDate.toISOString().slice(0, 10) !== date) {
      return res.status(400).json({
        success: false,
        message: "Invalid calendar date",
      });
    }

    // 3. Find doctor
    const doctor = await Doctor.findById(doctorId);

    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "Doctor not found",
      });
    }

    if (doctor.isDeleted) {
      return res.status(400).json({
        success: false,
        message: "Cannot block dates for a deleted doctor",
      });
    }

    // 4. Check whether date is already blocked
    const alreadyBlocked = doctor.unavailableDates.some(
      (blockedDate) =>
        blockedDate.toISOString().slice(0, 10) === date
    );

    if (alreadyBlocked) {
      return res.status(409).json({
        success: false,
        message: "This date is already blocked",
      });
    }

    // 5. Add unavailable date
    doctor.unavailableDates.push(selectedDate);

    await doctor.save();

    return res.status(200).json({
      success: true,
      message: "Doctor date blocked successfully",
      unavailableDates: doctor.unavailableDates,
    });

  } catch (error) {
    console.error("Block doctor date error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

export const unblockDoctorDate = async (req, res) => {
  try {
    const { doctorId } = req.params;
    const { date } = req.body;

    // 1. Validate date
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid date in YYYY-MM-DD format",
      });
    }

    const selectedDate = new Date(`${date}T00:00:00.000Z`);

    if (selectedDate.toISOString().slice(0, 10) !== date) {
      return res.status(400).json({
        success: false,
        message: "Invalid calendar date",
      });
    }

    // 2. Find doctor
    const doctor = await Doctor.findById(doctorId);

    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "Doctor not found",
      });
    }

    // 3. Check whether date is blocked
    const dateExists = doctor.unavailableDates.some(
      (blockedDate) =>
        blockedDate.toISOString().slice(0, 10) === date
    );

    if (!dateExists) {
      return res.status(404).json({
        success: false,
        message: "This date is not blocked",
      });
    }

    // 4. Remove blocked date
    doctor.unavailableDates = doctor.unavailableDates.filter(
      (blockedDate) =>
        blockedDate.toISOString().slice(0, 10) !== date
    );

    await doctor.save();

    return res.status(200).json({
      success: true,
      message: "Doctor date unblocked successfully",
      unavailableDates: doctor.unavailableDates,
    });

  } catch (error) {
    console.error("Unblock doctor date error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};