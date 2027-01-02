import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import User from "../models/User.js";
import Doctor from "../models/Doctor.js";
import Appointment from "../models/Appointment.js";
export const createDoctor = async (req, res) => {
  try {
    // 1. Get details from Admin's request
    const {
      name,
      email,
      password,
      specialization,
      qualification,
      experience,
      consultationFee,
      description,
      profileImage,
    } = req.body;

    // 2. Check required fields
    if (
      !name ||
      !email ||
      !password ||
      !specialization ||
      !qualification ||
      experience === undefined ||
      consultationFee === undefined
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide all required fields",
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 6 characters",
      });
    }

    if (
      !Number.isFinite(Number(experience)) ||
      Number(experience) < 0 ||
      !Number.isFinite(Number(consultationFee)) ||
      Number(consultationFee) < 0
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Experience and consultation fee must be valid non-negative numbers",
      });
    }

    // 3. Normalize email
    const normalizedEmail = email.trim().toLowerCase();

    // 4. Check whether email already exists
    const existingUser = await User.findOne({
      email: normalizedEmail,
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "A user with this email already exists",
      });
    }

    // 5. Hash doctor's password
    const hashedPassword = await bcrypt.hash(password, 12);

    // 6. Create doctor's login account
    const newUser = await User.create({
      name,
      email: normalizedEmail,
      password: hashedPassword,
      role: "doctor",
    });

    try {
      // 7. Create doctor's professional profile
      const newDoctor = await Doctor.create({
        user: newUser._id,
        specialization,
        qualification,
        experience: Number(experience),
        consultationFee: Number(consultationFee),
        description,
        profileImage,
      });

      // 8. Return doctor details
      const doctor = await Doctor.findById(newDoctor._id).populate(
        "user",
        "name email role",
      );

      return res.status(201).json({
        success: true,
        message: "Doctor created successfully",
        doctor,
      });
    } catch (error) {
      // Remove User if Doctor profile creation fails
      await User.findByIdAndDelete(newUser._id).catch(() => {});
      throw error;
    }
  } catch (error) {
    console.error("Create Doctor Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to create doctor",
    });
  }
};

export const getAllDoctors = async (req, res) => {
  try {
    const { search, specialization } = req.query;

    // Build MongoDB filter
    const filter = {
      isAvailable: true,
      isDeleted: false,
    };

    // Filter by specialization
    if (specialization) {
      filter.specialization = {
        $regex: specialization,
        $options: "i",
      };
    }

    // Search by doctor's name
    if (search) {
      const users = await User.find({
        name: {
          $regex: search,
          $options: "i",
        },
        role: "doctor",
        isActive: true,
      }).select("_id");

      const userIds = users.map((user) => user._id);

      filter.user = {
        $in: userIds,
      };
    }

    const doctors = await Doctor.find(filter).populate("user", "name email");

    return res.status(200).json({
      success: true,
      count: doctors.length,
      doctors,
    });
  } catch (error) {
    console.error("Get All Doctors Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch doctors",
    });
  }
};
export const getDoctorById = async (req, res) => {
  try {
    const { id } = req.params;

    // Validate doctor ID
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid doctor Id",
      });
    }

    // Find doctor who is not deleted
    const doctor = await Doctor.findOne({
      _id: id,
      isDeleted: { $ne: true },
    }).populate("user", "name email");

    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "Doctor not found",
      });
    }

    return res.status(200).json({
      success: true,
      doctor,
    });
  } catch (error) {
    console.error("Get Doctor By ID Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch doctor profile",
    });
  }
};

export const getAvailableSlots = async (req, res) => {
  try {
    const { doctorId } = req.params;
    const { date } = req.query;

    // 1. Validate required date
    if (!date) {
      return res.status(400).json({
        success: false,
        message: "Appointment date is required",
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
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({
        success: false,
        message: "Date must be in YYYY-MM-DD format",
      });
    }

    const selectedDate = new Date(`${date}T00:00:00.000Z`);

    if (selectedDate.toISOString().slice(0, 10) !== date) {
      return res.status(400).json({
        success: false,
        message: "Invalid appointment date",
      });
    }

    // 4. Prevent past dates
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);

    if (selectedDate < today) {
      return res.status(400).json({
        success: false,
        message: "Cannot check slots for a past date",
      });
    }

    // 5. Find doctor and linked user
    const doctor = await Doctor.findOne({
      _id: doctorId,
      isDeleted: { $ne: true },
    }).populate("user", "isActive");

    if (!doctor || !doctor.isAvailable || !doctor.user?.isActive) {
      return res.status(404).json({
        success: false,
        message: "Doctor not found or unavailable",
      });
    }

    // 6. Check doctor's working day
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

    // Check whether doctor has blocked this date
    const isDateBlocked = doctor.unavailableDates.some(
      (blockedDate) => blockedDate.toISOString().slice(0, 10) === date,
    );

    if (isDateBlocked) {
      return res.status(200).json({
        success: true,
        message: "Doctor is unavailable on this date",
        date,
        availableSlots: [],
      });
    }

    if (!doctor.schedule.workingDays.includes(selectedDay)) {
      return res.status(200).json({
        success: true,
        date,
        message: "Doctor is not available on this day",
        availableSlots: [],
      });
    }

    // 7. Convert clinic time into minutes
    const [startHour, startMinute] = doctor.schedule.startTime
      .split(":")
      .map(Number);

    const [endHour, endMinute] = doctor.schedule.endTime.split(":").map(Number);

    const startMinutes = startHour * 60 + startMinute;
    const endMinutes = endHour * 60 + endMinute;

    const duration = doctor.schedule.appointmentDuration;

    // 8. Generate all possible slots
    const allSlots = [];

    for (
      let currentMinutes = startMinutes;
      currentMinutes + duration <= endMinutes;
      currentMinutes += duration
    ) {
      const slotEnd = currentMinutes + duration;

      const formatTime = (minutes) => {
        const hours = Math.floor(minutes / 60);
        const mins = minutes % 60;

        return `${String(hours).padStart(2, "0")}:${String(mins).padStart(
          2,
          "0",
        )}`;
      };

      allSlots.push(`${formatTime(currentMinutes)} - ${formatTime(slotEnd)}`);
    }

    // 9. Find already booked slots
    const bookedAppointments = await Appointment.find({
      doctor: doctorId,
      appointmentDate: selectedDate,
      status: { $in: ["pending", "confirmed"] },
    }).select("timeSlot");

    const bookedSlots = bookedAppointments.map(
      (appointment) => appointment.timeSlot,
    );

    // 10. Remove booked slots
    const availableSlots = allSlots.filter(
      (slot) => !bookedSlots.includes(slot),
    );

    // 11. Send response
    return res.status(200).json({
      success: true,
      date,
      doctorId,
      totalSlots: allSlots.length,
      bookedSlots: bookedSlots.length,
      availableSlots,
    });
  } catch (error) {
    console.error("Get Available Slots Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch available slots",
    });
  }
};
