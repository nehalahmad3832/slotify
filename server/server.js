import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import connectDB from "./config/db.js";
import authRoutes from "./routes/authRoutes.js";
import profileRoutes from "./routes/profileRoutes.js";
import doctorRoutes from "./routes/doctorRoutes.js";
import appointmentRoutes from "./routes/appointmentRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";

dotenv.config();

const app = express();

app.use(
  cors({
    origin: "http://localhost:5173",
  }),
);

app.use(express.json());

// Authentication routes
app.use("/api/auth", authRoutes);
app.use("/api/profile",profileRoutes);
app.use("/api/doctors",doctorRoutes);
app.use("/api/appointments", appointmentRoutes);
app.use("/api/admin",adminRoutes);

app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "MediSlot backend is running!"
  });
});
app.get("/api/check", (req, res) => {
  res.status(200).json({
    success: true,
    message: "it is working i create this api",
  });
});
const PORT = process.env.PORT || 5000;

const startServer = async () => {
  await connectDB();

  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
};

startServer();
