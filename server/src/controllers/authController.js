import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import {
  AUTH_COOKIE_NAME,
  CSRF_COOKIE_NAME,
  extractAuthToken,
  getAuthCookieOptions,
  getClearAuthCookieOptions,
  getClearCsrfCookieOptions,
  issueCsrfCookie,
} from "../utils/cookies.js";
import generateToken from "../utils/generateToken.js";
import { isValidObjectId, validateTextField } from "../utils/validators.js";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const BCRYPT_SALT_ROUNDS = 12;

// @desc    Issue a CSRF cookie and return the matching token for SPA requests
// @route   GET /api/auth/csrf-token
// @access  Public
export const getCsrfToken = (_req, res) => {
  const csrfToken = issueCsrfCookie(res);
  return res.status(200).json({
    success: true,
    csrfToken,
  });
};

const formatUser = (user, includeCreatedAt = false) => {
  const formatted = {
    id: user._id,
    name: user.name,
    email: user.email,
    avatar: user.avatar,
  };

  if (includeCreatedAt) {
    formatted.createdAt = user.createdAt;
  }

  return formatted;
};

// @desc    Register a new user
// @route   POST /api/auth/register
// @access  Public
export const registerUser = async (req, res) => {
  try {
    const { name, email, password } = req.body || {};

    const nameCheck = validateTextField(name, "Name", {
      required: true,
      min: 2,
      max: 50,
    });
    if (nameCheck.error) {
      return res.status(400).json({ success: false, message: nameCheck.error });
    }

    if (typeof email !== "string" || !email.trim()) {
      return res.status(400).json({
        success: false,
        message: "Email is required",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    if (!EMAIL_REGEX.test(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid email address",
      });
    }

    if (
      typeof password !== "string" ||
      password.length < 8 ||
      password.length > 128
    ) {
      return res.status(400).json({
        success: false,
        message: "Password must contain between 8 and 128 characters",
      });
    }

    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "An account with this email already exists",
      });
    }

    const hashedPassword = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);

    const user = await User.create({
      name: nameCheck.value,
      email: normalizedEmail,
      password: hashedPassword,
    });

    const token = generateToken(user._id.toString(), user.tokenVersion);
    res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions());
    const csrfToken = issueCsrfCookie(res);

    return res.status(201).json({
      success: true,
      message: "Registration successful",
      csrfToken,
      user: formatUser(user, true),
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "An account with this email already exists",
      });
    }

    console.error("Registration error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Internal server error during registration",
    });
  }
};

// @desc    Login an existing user
// @route   POST /api/auth/login
// @access  Public
export const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body || {};

    if (
      typeof email !== "string" ||
      typeof password !== "string" ||
      !email.trim() ||
      !password
    ) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail }).select(
      "+password"
    );

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    const token = generateToken(user._id.toString(), user.tokenVersion);
    res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions());
    const csrfToken = issueCsrfCookie(res);

    return res.status(200).json({
      success: true,
      message: "Login successful",
      csrfToken,
      user: formatUser(user, true),
    });
  } catch (error) {
    console.error("Login error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Internal server error during login",
    });
  }
};

// @desc    Get current logged-in user
// @route   GET /api/auth/me
// @access  Private
export const getMe = async (req, res) => {
  return res.status(200).json({
    success: true,
    user: formatUser(req.user, true),
  });
};

// @desc    Update current user profile (name)
// @route   PUT /api/auth/profile
// @access  Private
export const updateProfile = async (req, res) => {
  try {
    const { name } = req.body || {};

    const nameCheck = validateTextField(name, "Name", {
      required: true,
      min: 2,
      max: 50,
    });
    if (nameCheck.error) {
      return res.status(400).json({ success: false, message: nameCheck.error });
    }

    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      { name: nameCheck.value },
      { returnDocument: "after", runValidators: true }
    );

    if (!updatedUser) {
      return res.status(404).json({
        success: false,
        message: "User account not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Profile updated successfully",
      user: formatUser(updatedUser, true),
    });
  } catch (error) {
    console.error("Update profile error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Internal server error while updating profile",
    });
  }
};

// @desc    Change current user password
// @route   PUT /api/auth/password
// @access  Private
export const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body || {};

    if (
      typeof currentPassword !== "string" ||
      typeof newPassword !== "string" ||
      !currentPassword ||
      !newPassword
    ) {
      return res.status(400).json({
        success: false,
        message: "Current password and new password are required",
      });
    }

    if (newPassword.length < 8 || newPassword.length > 128) {
      return res.status(400).json({
        success: false,
        message: "New password must contain between 8 and 128 characters",
      });
    }

    if (newPassword === currentPassword) {
      return res.status(400).json({
        success: false,
        message: "New password must be different from your current password",
      });
    }

    const user = await User.findById(req.user._id).select("+password");
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User account not found",
      });
    }

    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: "Current password is incorrect",
      });
    }

    user.password = await bcrypt.hash(newPassword, BCRYPT_SALT_ROUNDS);
    user.tokenVersion = (user.tokenVersion ?? 0) + 1;
    await user.save();

    // Issue a refreshed HttpOnly cookie for the active session while revoking prior tokens
    const token = generateToken(user._id.toString(), user.tokenVersion);
    res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions());
    const csrfToken = issueCsrfCookie(res);

    return res.status(200).json({
      success: true,
      message: "Password updated successfully",
      csrfToken,
    });
  } catch (error) {
    console.error("Change password error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Internal server error while changing password",
    });
  }
};

// @desc    Logout user and invalidate current token version when provided
// @route   POST /api/auth/logout
// @access  Public
export const logoutUser = async (req, res) => {
  try {
    const token = extractAuthToken(req);

    if (token && process.env.JWT_SECRET) {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      if (decoded && isValidObjectId(decoded.userId)) {
        const user = await User.findById(decoded.userId);

        if (user && (user.tokenVersion ?? 0) === (decoded.tokenVersion ?? 0)) {
          user.tokenVersion = (user.tokenVersion ?? 0) + 1;
          await user.save();
        }
      }
    }
  } catch {
    // Expired or invalid tokens still complete logout cleanly
  }

  res.clearCookie(AUTH_COOKIE_NAME, getClearAuthCookieOptions());
  res.clearCookie(CSRF_COOKIE_NAME, getClearCsrfCookieOptions());

  return res.status(200).json({
    success: true,
    message: "Logged out successfully",
  });
};
