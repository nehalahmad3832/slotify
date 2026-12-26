
import bcrypt from "bcryptjs";
import User from "../models/User.js";
import Doctor from "../models/Doctor.js";

const createDoctor = async (req, res) => {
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
        message: "Experience and consultation fee must be valid non-negative numbers",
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
      const doctor = await Doctor.findById(newDoctor._id)
        .populate("user", "name email role");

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

export { createDoctor };
