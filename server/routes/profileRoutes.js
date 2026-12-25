import express from "express";

import { getProfile,updateProfile,changePassword } from "../controllers/profileController.js";
import authMiddleware from "../middleware/authMiddleware.js";
import { Route } from "react-router-dom";

const router = express.Router();

// Get logged-in user's profile
router.get("/", authMiddleware, getProfile);
router.put("/",authMiddleware,updateProfile);
router.post("/change-password", authMiddleware, changePassword);

export default router;