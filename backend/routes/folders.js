import express from 'express';
import Folder from '../models/Folder.js';
import Image from '../models/Image.js';
import { auth } from '../middleware/auth.js';

const router = express.Router();

// Create a new folder
router.post('/', auth, async (req, res) => {
  try {
    const { name, parent } = req.body;

    if (!name) {
      return res.status(400).json({ error: 'Folder name is required' });
    }

    // Verify parent exists and belongs to the user if parent is provided
    let parentId = null;
    if (parent) {
      const parentFolder = await Folder.findOne({ _id: parent, user: req.user._id });
      if (!parentFolder) {
        return res.status(404).json({ error: 'Parent folder not found' });
      }
      parentId = parentFolder._id;
    }

    // Check if a folder with the same name already exists in the same parent directory
    const existingFolder = await Folder.findOne({
      name,
      parent: parentId,
      user: req.user._id
    });

    if (existingFolder) {
      return res.status(400).json({ error: 'A folder with this name already exists in this location' });
    }

    const folder = new Folder({
      name,
      parent: parentId,
      user: req.user._id,
    });

    await folder.save();
    res.status(201).json(folder);
  } catch (error) {
    console.error('Folder creation error:', error);
    res.status(500).json({ error: 'Server error during folder creation' });
  }
});

// List user's folders and calculate size recursively
router.get('/', auth, async (req, res) => {
  try {
    const userId = req.user._id;

    // Fetch all folders & image metadata (excluding raw buffer for speed) for the user
    const folders = await Folder.find({ user: userId }).lean();
    const images = await Image.find({ user: userId }).select('_id name size folder createdAt').lean();

    // Memoization map for folder sizes
    const folderSizes = new Map();

    const getFolderSize = (folderId) => {
      const folderIdStr = folderId.toString();
      if (folderSizes.has(folderIdStr)) {
        return folderSizes.get(folderIdStr);
      }

      // Sum sizes of images directly inside this folder
      const directImageSize = images
        .filter(img => img.folder && img.folder.toString() === folderIdStr)
        .reduce((sum, img) => sum + img.size, 0);

      // Sum sizes of subfolders recursively
      const subfolderSize = folders
        .filter(f => f.parent && f.parent.toString() === folderIdStr)
        .reduce((sum, f) => sum + getFolderSize(f._id), 0);

      const totalSize = directImageSize + subfolderSize;
      folderSizes.set(folderIdStr, totalSize);
      return totalSize;
    };

    // Attach calculated size to each folder
    const foldersWithSizes = folders.map(f => ({
      ...f,
      size: getFolderSize(f._id)
    }));

    res.json(foldersWithSizes);
  } catch (error) {
    console.error('Fetch folders error:', error);
    res.status(500).json({ error: 'Server error fetching folders' });
  }
});

// Fetch hierarchical folder and image tree
router.get('/tree', auth, async (req, res) => {
  try {
    const userId = req.user._id;

    const folders = await Folder.find({ user: userId }).lean();
    const images = await Image.find({ user: userId }).select('_id name size folder contentType createdAt').lean();

    // Memoized size helper
    const folderSizes = new Map();
    const getFolderSize = (folderId) => {
      const folderIdStr = folderId.toString();
      if (folderSizes.has(folderIdStr)) {
        return folderSizes.get(folderIdStr);
      }

      const directImageSize = images
        .filter(img => img.folder && img.folder.toString() === folderIdStr)
        .reduce((sum, img) => sum + img.size, 0);

      const subfolderSize = folders
        .filter(f => f.parent && f.parent.toString() === folderIdStr)
        .reduce((sum, f) => sum + getFolderSize(f._id), 0);

      const totalSize = directImageSize + subfolderSize;
      folderSizes.set(folderIdStr, totalSize);
      return totalSize;
    };

    // Helper to build tree recursively
    const buildTree = (parentId = null) => {
      const currentLevelFolders = folders.filter(f => 
        parentId === null ? f.parent == null : f.parent && f.parent.toString() === parentId.toString()
      );

      const currentLevelImages = images.filter(img => 
        parentId === null ? img.folder == null : img.folder && img.folder.toString() === parentId.toString()
      );

      return {
        id: parentId ? parentId.toString() : null,
        name: parentId ? folders.find(f => f._id.toString() === parentId.toString()).name : 'Root',
        folders: currentLevelFolders.map(f => ({
          id: f._id.toString(),
          name: f.name,
          parent: f.parent ? f.parent.toString() : null,
          size: getFolderSize(f._id),
          createdAt: f.createdAt,
          ...buildTree(f._id)
        })),
        images: currentLevelImages.map(img => ({
          id: img._id.toString(),
          name: img.name,
          size: img.size,
          contentType: img.contentType,
          createdAt: img.createdAt
        })),
        size: parentId 
          ? getFolderSize(parentId) 
          : (images.reduce((sum, img) => sum + img.size, 0)) // root size is sum of all user's images
      };
    };

    const tree = buildTree(null);
    res.json(tree);
  } catch (error) {
    console.error('Fetch tree error:', error);
    res.status(500).json({ error: 'Server error building folder tree' });
  }
});

// Delete a folder and all its contents recursively
router.delete('/:id', auth, async (req, res) => {
  try {
    const folderId = req.params.id;
    const userId = req.user._id;

    // Verify folder belongs to user
    const folder = await Folder.findOne({ _id: folderId, user: userId });
    if (!folder) {
      return res.status(404).json({ error: 'Folder not found' });
    }

    // Helper to recursively collect all child folder IDs
    const getAllSubfolderIds = async (id) => {
      let ids = [id];
      const subfolders = await Folder.find({ parent: id, user: userId });
      for (const subfolder of subfolders) {
        const subIds = await getAllSubfolderIds(subfolder._id);
        ids = ids.concat(subIds);
      }
      return ids;
    };

    const allFolderIds = await getAllSubfolderIds(folderId);

    // Delete all images in these folders
    await Image.deleteMany({ folder: { $in: allFolderIds }, user: userId });

    // Delete all the folders
    await Folder.deleteMany({ _id: { $in: allFolderIds }, user: userId });

    res.json({ message: 'Folder and all nested files/folders deleted successfully' });
  } catch (error) {
    console.error('Delete folder error:', error);
    res.status(500).json({ error: 'Server error during folder deletion' });
  }
});

export default router;
