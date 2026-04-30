const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const validator = require("validator");
const { queryOne, run } = require("../db");
const { authenticateToken } = require("../middleware/auth");

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || "your-secret-key-change-in-production";
const JWT_EXPIRY = "7d";

// Helper functions
const hashPassword = async (password) => {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(password, salt);
};

const verifyPassword = (password, hash) => bcrypt.compare(password, hash);

const generateToken = (user) => {
  return jwt.sign(
    { 
      id: user.id, 
      email: user.email, 
      userType: user.user_type,
      walletAddress: user.wallet_address
    },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRY }
  );
};

// Register endpoint
router.post("/register", async (req, res) => {
  try {
    const { email, password, passwordConfirm, userType, walletAddress } = req.body;

    // Validation
    if (!email || !password || !userType) {
      return res.status(400).json({ 
        error: "Email, password, and userType are required" 
      });
    }

    if (!validator.isEmail(email)) {
      return res.status(400).json({ error: "Invalid email format" });
    }

    if (password.length < 8) {
      return res.status(400).json({ 
        error: "Password must be at least 8 characters" 
      });
    }

    if (password !== passwordConfirm) {
      return res.status(400).json({ error: "Passwords do not match" });
    }

    if (!["sponsor", "contributor"].includes(userType)) {
      return res.status(400).json({ 
        error: "Invalid userType. Must be 'sponsor' or 'contributor'" 
      });
    }

    // Check if user exists
    const existingUser = queryOne("SELECT * FROM users WHERE email = ?", [email]);
    if (existingUser) {
      return res.status(409).json({ error: "Email already registered" });
    }

    // Hash password and create user
    const passwordHash = await hashPassword(password);
    const result = run(
      `INSERT INTO users (email, password_hash, user_type, wallet_address, auth_provider)
       VALUES (?, ?, ?, ?, ?)`,
      [email, passwordHash, userType, walletAddress || null, "email"]
    );

    const newUser = queryOne("SELECT * FROM users WHERE id = ?", [result.lastInsertRowid]);
    const token = generateToken(newUser);

    res.status(201).json({
      message: "User registered successfully",
      token,
      user: {
        id: newUser.id,
        email: newUser.email,
        userType: newUser.user_type,
        walletAddress: newUser.wallet_address
      }
    });
  } catch (error) {
    console.error("Registration error:", error);
    res.status(500).json({ error: "Registration failed" });
  }
});

// Login endpoint
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ 
        error: "Email and password are required" 
      });
    }

    const user = queryOne("SELECT * FROM users WHERE email = ?", [email]);
    
    if (!user || !user.password_hash) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    const passwordValid = await verifyPassword(password, user.password_hash);
    if (!passwordValid) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    // Update last login
    run("UPDATE users SET last_login = ? WHERE id = ?", 
      [Math.floor(Date.now() / 1000), user.id]
    );

    const token = generateToken(user);

    res.json({
      message: "Login successful",
      token,
      user: {
        id: user.id,
        email: user.email,
        userType: user.user_type,
        walletAddress: user.wallet_address
      }
    });
  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({ error: "Login failed" });
  }
});

// Get current user
router.get("/me", authenticateToken, (req, res) => {
  try {
    const user = queryOne("SELECT * FROM users WHERE id = ?", [req.user.id]);
    
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    res.json({
      user: {
        id: user.id,
        email: user.email,
        firstName: user.first_name,
        lastName: user.last_name,
        userType: user.user_type,
        walletAddress: user.wallet_address,
        avatarUrl: user.avatar_url,
        isVerified: user.is_verified,
        createdAt: user.created_at
      }
    });
  } catch (error) {
    console.error("Error fetching user:", error);
    res.status(500).json({ error: "Failed to fetch user" });
  }
});

// Update user profile
router.put("/profile", authenticateToken, async (req, res) => {
  try {
    const { firstName, lastName, walletAddress, avatarUrl } = req.body;
    const userId = req.user.id;

    run(
      `UPDATE users 
       SET first_name = ?, last_name = ?, wallet_address = ?, avatar_url = ?, updated_at = ?
       WHERE id = ?`,
      [firstName || null, lastName || null, walletAddress || null, avatarUrl || null, 
       Math.floor(Date.now() / 1000), userId]
    );

    const updatedUser = queryOne("SELECT * FROM users WHERE id = ?", [userId]);

    res.json({
      message: "Profile updated successfully",
      user: {
        id: updatedUser.id,
        email: updatedUser.email,
        firstName: updatedUser.first_name,
        lastName: updatedUser.last_name,
        userType: updatedUser.user_type,
        walletAddress: updatedUser.wallet_address,
        avatarUrl: updatedUser.avatar_url
      }
    });
  } catch (error) {
    console.error("Profile update error:", error);
    res.status(500).json({ error: "Failed to update profile" });
  }
});

// Logout endpoint (token invalidation is handled on frontend)
router.post("/logout", authenticateToken, (req, res) => {
  res.json({ message: "Logged out successfully" });
});

// Google OAuth signin endpoint
router.post("/google-signin", async (req, res) => {
  try {
    const { email, googleId, firstName, lastName, avatarUrl } = req.body;

    if (!email || !googleId) {
      return res.status(400).json({ 
        error: "Email and googleId are required" 
      });
    }

    // Check if user exists
    let user = queryOne("SELECT * FROM users WHERE email = ? OR google_id = ?", 
      [email, googleId]
    );

    if (!user) {
      // Create new user with Google OAuth
      const result = run(
        `INSERT INTO users (email, google_id, first_name, last_name, avatar_url, user_type, auth_provider, is_verified)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [email, googleId, firstName || null, lastName || null, avatarUrl || null, 
         "contributor", "google", 1]
      );
      user = queryOne("SELECT * FROM users WHERE id = ?", [result.lastInsertRowid]);
    } else if (!user.google_id) {
      // Link Google account to existing email user
      run("UPDATE users SET google_id = ?, auth_provider = ? WHERE id = ?",
        [googleId, "google", user.id]
      );
      user = queryOne("SELECT * FROM users WHERE id = ?", [user.id]);
    }

    // Update profile info if provided
    if (firstName || lastName || avatarUrl) {
      run(
        `UPDATE users 
         SET first_name = COALESCE(?, first_name), 
             last_name = COALESCE(?, last_name),
             avatar_url = COALESCE(?, avatar_url),
             updated_at = ?
         WHERE id = ?`,
        [firstName, lastName, avatarUrl, Math.floor(Date.now() / 1000), user.id]
      );
      user = queryOne("SELECT * FROM users WHERE id = ?", [user.id]);
    }

    // Update last login
    run("UPDATE users SET last_login = ? WHERE id = ?", 
      [Math.floor(Date.now() / 1000), user.id]
    );

    const token = generateToken(user);

    res.json({
      message: "Google sign-in successful",
      token,
      user: {
        id: user.id,
        email: user.email,
        userType: user.user_type,
        walletAddress: user.wallet_address,
        firstName: user.first_name,
        lastName: user.last_name,
        avatarUrl: user.avatar_url
      }
    });
  } catch (error) {
    console.error("Google signin error:", error);
    res.status(500).json({ error: "Google sign-in failed" });
  }
});

module.exports = router;
