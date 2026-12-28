import User from "../models/User.js";
import Doctor from "../models/Doctor.js";
import Appointment from "../models/Appointment.js";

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