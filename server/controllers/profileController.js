import User from "../models/User.js";

export const getProfile = async(req,res)=>{
    try{
        const userId =req.user._id;
        const user =await User.findById(userId).select("-password");
        if(!user){
            return res.status(404).json({
                success:false,
                message:"user not found",
            });
        }
        return res.status(500).json({
            success:true,
            message:"Profile fetched Successfully",
            user,
        });
    }catch(error){
        console.error("Get profile error",error);
        return res.status(500).json({
            success:false,
            message:"Server error While fetching profile",
        });
    }
}

// Update logged-in user's profile
export const updateProfile = async (req, res) => {
  try {
    const { name, email } = req.body;

    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    // Validate input
    if (!name || !email) {
      return res.status(400).json({
        success: false,
        message: "Name and email are required",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    // Check whether another user already uses this email
    const existingUser = await User.findOne({
      email: normalizedEmail,
      _id: { $ne: user._id },
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "Email is already in use",
      });
    }

    // Update user details
    user.name = name.trim();
    user.email = normalizedEmail;

    await user.save();

    // Send updated profile
    return res.status(200).json({
      success: true,
      message: "Profile updated successfully",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });

  } catch (error) {
    console.error("Update profile error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error while updating profile",
    });
  }
};