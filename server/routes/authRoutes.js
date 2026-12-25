import express from "express";
import { registerUser, loginUser } from "../controllers/authController.js";

const router = express.Router();

// Register route api
router.post("/register", registerUser);
//login api
router.post("/login", loginUser);

export default router;
