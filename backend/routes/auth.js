import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import fs from 'fs';
import path from 'path';
import multer from 'multer';
import User from '../models/User.js';
import { auth } from '../middleware/auth.js';

const router = express.Router();

// Multer config for profile picture
const profileStorage = multer.memoryStorage();
const profileUpload = multer({
  storage: profileStorage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter(req, file, cb) {
    if (!file.mimetype.startsWith('image/')) {
      return cb(new Error('Only image files are allowed!'), false);
    }
    cb(null, true);
  },
});

// Helper to write MCP session file
const updateMcpSession = (user) => {
  try {
    const sessionData = {
      userId: user._id.toString(),
      email: user.email,
      name: user.name,
      updatedAt: new Date().toISOString()
    };
    
    // Write to backend folder and root folder for reliability
    const paths = [
      path.join(process.cwd(), '.mcp-session.json'),
      path.join(process.cwd(), '..', '.mcp-session.json')
    ];
    
    for (const p of paths) {
      try {
        fs.writeFileSync(p, JSON.stringify(sessionData, null, 2), 'utf-8');
      } catch (err) {
        // Ignore write errors for paths that don't exist
      }
    }
  } catch (error) {
    console.error('Failed to write MCP session file:', error);
  }
};

// Helper to clear MCP session file
const clearMcpSession = () => {
  try {
    const paths = [
      path.join(process.cwd(), '.mcp-session.json'),
      path.join(process.cwd(), '..', '.mcp-session.json')
    ];
    
    for (const p of paths) {
      if (fs.existsSync(p)) {
        try {
          fs.unlinkSync(p);
        } catch (err) {
          // Ignore
        }
      }
    }
  } catch (error) {
    console.error('Failed to clear MCP session file:', error);
  }
};

// Generate JWT Token
const generateToken = (userId) => {
  return jwt.sign({ id: userId }, process.env.JWT_SECRET || 'dobby_secret_key', {
    expiresIn: '7d',
  });
};

// Signup Route
router.post('/signup', async (req, res) => {
  try {
    const { name, email, password } = req.body;
    
    if (!name || !email || !password) {
      return res.status(400).json({ error: 'All fields are required' });
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ error: 'Email already in use' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = new User({
      name,
      email,
      password: hashedPassword,
    });

    await user.save();
    const token = generateToken(user._id);
    
    // Set active MCP session
    updateMcpSession(user);

    res.status(201).json({
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        username: user.username || '',
        hasProfilePicture: !!user.profilePicture,
        createdAt: user.createdAt,
      },
    });
  } catch (error) {
    console.error('Signup error:', error);
    res.status(500).json({ error: 'Server error during signup' });
  }
});

// Login Route
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(400).json({ error: 'Invalid email or password' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ error: 'Invalid email or password' });
    }

    const token = generateToken(user._id);

    // Set active MCP session
    updateMcpSession(user);

    res.json({
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        username: user.username || '',
        hasProfilePicture: !!user.profilePicture,
        createdAt: user.createdAt,
      },
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Server error during login' });
  }
});

// Logout Route
router.post('/logout', auth, async (req, res) => {
  try {
    // Clear the MCP session file on logout
    clearMcpSession();
    res.json({ message: 'Logged out successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Server error during logout' });
  }
});

// Get User Profile Route
router.get('/me', auth, async (req, res) => {
  res.json({
    id: req.user._id,
    name: req.user.name,
    email: req.user.email,
    username: req.user.username || '',
    hasProfilePicture: !!req.user.profilePicture,
    createdAt: req.user.createdAt,
  });
});

// Update Profile (name, username)
router.put('/profile', auth, async (req, res) => {
  try {
    const { name, username } = req.body;
    const updates = {};

    if (name && name.trim()) {
      updates.name = name.trim();
    }
    if (username !== undefined) {
      updates.username = username.trim();
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ error: 'No valid fields to update' });
    }

    const user = await User.findByIdAndUpdate(req.user._id, updates, { new: true });
    
    updateMcpSession(user);

    res.json({
      id: user._id,
      name: user.name,
      email: user.email,
      username: user.username || '',
      hasProfilePicture: !!user.profilePicture,
      createdAt: user.createdAt,
    });
  } catch (error) {
    console.error('Profile update error:', error);
    res.status(500).json({ error: 'Server error updating profile' });
  }
});

// Change Password
router.put('/password', auth, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Current and new passwords are required' });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ error: 'New password must be at least 6 characters' });
    }

    const user = await User.findById(req.user._id);
    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) {
      return res.status(400).json({ error: 'Current password is incorrect' });
    }

    user.password = await bcrypt.hash(newPassword, 10);
    await user.save();

    res.json({ message: 'Password updated successfully' });
  } catch (error) {
    console.error('Password change error:', error);
    res.status(500).json({ error: 'Server error changing password' });
  }
});

// Upload Profile Picture
router.post('/profile-picture', auth, profileUpload.single('avatar'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Please upload an image file' });
    }

    const user = await User.findById(req.user._id);
    user.profilePicture = req.file.buffer;
    user.profilePictureContentType = req.file.mimetype;
    await user.save();

    res.json({ message: 'Profile picture updated', hasProfilePicture: true });
  } catch (error) {
    console.error('Profile picture upload error:', error);
    res.status(500).json({ error: 'Server error uploading profile picture' });
  }
});

// Serve Profile Picture
router.get('/profile-picture', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user || !user.profilePicture) {
      return res.status(404).json({ error: 'No profile picture found' });
    }
    res.set('Content-Type', user.profilePictureContentType);
    res.send(user.profilePicture);
  } catch (error) {
    console.error('Serve profile picture error:', error);
    res.status(500).json({ error: 'Server error serving profile picture' });
  }
});

// Delete Profile Picture
router.delete('/profile-picture', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    user.profilePicture = null;
    user.profilePictureContentType = null;
    await user.save();

    res.json({ message: 'Profile picture removed', hasProfilePicture: false });
  } catch (error) {
    console.error('Delete profile picture error:', error);
    res.status(500).json({ error: 'Server error removing profile picture' });
  }
});

export default router;
export { updateMcpSession };
