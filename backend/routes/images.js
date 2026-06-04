import express from 'express';
import multer from 'multer';
import Image from '../models/Image.js';
import Folder from '../models/Folder.js';
import { auth } from '../middleware/auth.js';

const router = express.Router();

// Multer configuration: store file in memory as buffer
const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  },
  fileFilter(req, file, cb) {
    if (!file.mimetype.startsWith('image/')) {
      return cb(new Error('Only image files are allowed!'), false);
    }
    cb(null, true);
  },
});

// Upload image
router.post('/', auth, upload.single('image'), async (req, res) => {
  try {
    const { name, folder } = req.body;

    if (!name) {
      return res.status(400).json({ error: 'Image name is required' });
    }

    if (!req.file) {
      return res.status(400).json({ error: 'Please upload an image file' });
    }

    let parentFolderId = null;
    if (folder && folder !== 'null' && folder !== '') {
      const parentFolder = await Folder.findOne({ _id: folder, user: req.user._id });
      if (!parentFolder) {
        return res.status(404).json({ error: 'Folder not found' });
      }
      parentFolderId = parentFolder._id;
    }

    const image = new Image({
      name,
      data: req.file.buffer,
      contentType: req.file.mimetype,
      size: req.file.size,
      folder: parentFolderId,
      user: req.user._id,
    });

    await image.save();

    // Return the response without sending back the binary data block
    res.status(201).json({
      id: image._id,
      name: image.name,
      contentType: image.contentType,
      size: image.size,
      folder: image.folder,
      createdAt: image.createdAt
    });
  } catch (error) {
    console.error('Image upload error:', error);
    res.status(500).json({ error: error.message || 'Server error during image upload' });
  }
});

// Serve raw image file stream by ID
router.get('/:id', auth, async (req, res) => {
  try {
    const image = await Image.findOne({ _id: req.params.id, user: req.user._id });
    
    if (!image) {
      return res.status(404).json({ error: 'Image not found' });
    }

    res.set('Content-Type', image.contentType);
    res.send(image.data);
  } catch (error) {
    console.error('Stream image error:', error);
    res.status(500).json({ error: 'Server error retrieving image file' });
  }
});

// Get image metadata
router.get('/:id/metadata', auth, async (req, res) => {
  try {
    const image = await Image.findOne({ _id: req.params.id, user: req.user._id }).select('-data');
    if (!image) {
      return res.status(404).json({ error: 'Image not found' });
    }
    res.json(image);
  } catch (error) {
    console.error('Fetch image metadata error:', error);
    res.status(500).json({ error: 'Server error fetching image metadata' });
  }
});

// Delete image
router.delete('/:id', auth, async (req, res) => {
  try {
    const image = await Image.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    if (!image) {
      return res.status(404).json({ error: 'Image not found' });
    }
    res.json({ message: 'Image deleted successfully' });
  } catch (error) {
    console.error('Delete image error:', error);
    res.status(500).json({ error: 'Server error during image deletion' });
  }
});

export default router;
