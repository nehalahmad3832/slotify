import jwt from "jsonwebtoken";
import User from "../models/User.js";

const authMiddleware = async (req, res, next) => {
  try {
    // Get token from request headers
    const authHeader = req.headers.authorization;

    // Check whether token exists
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Not authorized, no token provided",
      });
    }

    // Extract token
    const token = authHeader.split(" ")[1];
    // Verify JWT token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    // Find user using ID stored in JWT
    const user = await User.findById(decoded.id).select("-password");

    // Check whether user exists
    if (!user) {
      return res.status(401).json({
        success: false,
        message: "User not found, authorization denied",
      });
    }

    // Check whether account is active
    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: "Account is inactive",
      });
    }
    // Attach user information to request
    req.user = user;

    // Allow request to continue
    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: "Not authorized, token failed",
    });
  }
};

export default authMiddleware;
