// Fallback in-memory cache if IndexedDB is blocked or unsupported in the browser sandbox
const memoryStore = new Map();

// IndexedDB initialization for storing raw image files (Blobs) offline
const dbPromise = new Promise((resolve) => {
  try {
    if (typeof indexedDB === 'undefined') {
      console.warn('IndexedDB not supported in this environment, falling back to memory store.');
      resolve(null);
      return;
    }
    const request = indexedDB.open('dobby_guest_db', 1);
    
    request.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains('images')) {
        db.createObjectStore('images');
      }
    };
    
    request.onsuccess = (e) => {
      resolve(e.target.result);
    };
    
    request.onerror = (e) => {
      console.warn('IndexedDB open failed, falling back to memory store:', e.target.error);
      resolve(null);
    };
  } catch (err) {
    console.warn('IndexedDB open error, falling back to memory store:', err);
    resolve(null);
  }
});

// Retrieve guest image Blob from IndexedDB or memory store
export const getGuestImage = async (id) => {
  try {
    const db = await dbPromise;
    if (!db) {
      return memoryStore.get(id) || null;
    }
    return new Promise((resolve) => {
      const tx = db.transaction('images', 'readonly');
      const store = tx.objectStore('images');
      const req = store.get(id);
      req.onsuccess = () => resolve(req.result || memoryStore.get(id) || null);
      req.onerror = () => {
        console.warn('IndexedDB read failed, trying memory store fallback');
        resolve(memoryStore.get(id) || null);
      };
    });
  } catch (err) {
    console.error('Error fetching image from IndexedDB:', err);
    return memoryStore.get(id) || null;
  }
};

// Save guest image Blob to IndexedDB or memory store
export const saveGuestImage = async (id, fileOrBlob) => {
  try {
    const db = await dbPromise;
    memoryStore.set(id, fileOrBlob); // always cache in memory as well
    if (!db) {
      return true;
    }
    return new Promise((resolve) => {
      const tx = db.transaction('images', 'readwrite');
      const store = tx.objectStore('images');
      const req = store.put(fileOrBlob, id);
      req.onsuccess = () => resolve(true);
      req.onerror = () => {
        console.warn('IndexedDB write failed, using memory store fallback');
        resolve(true);
      };
    });
  } catch (err) {
    console.error('Error saving image to IndexedDB:', err);
    memoryStore.set(id, fileOrBlob);
    return true;
  }
};

// Delete guest image Blob from IndexedDB or memory store
export const deleteGuestImage = async (id) => {
  try {
    const db = await dbPromise;
    memoryStore.delete(id);
    if (!db) {
      return true;
    }
    return new Promise((resolve) => {
      const tx = db.transaction('images', 'readwrite');
      const store = tx.objectStore('images');
      const req = store.delete(id);
      req.onsuccess = () => resolve(true);
      req.onerror = () => resolve(true);
    });
  } catch (err) {
    console.error('Error deleting image from IndexedDB:', err);
    return true;
  }
};

// Helper to generate a beautiful gradient sample image as a Blob in the browser
const generateGradientBlob = (title, subtitle, color1, color2) => {
  return new Promise((resolve) => {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 1200;
      canvas.height = 800;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(new Blob());
        return;
      }

      // Draw background linear gradient
      const grad = ctx.createLinearGradient(0, 0, 1200, 800);
      grad.addColorStop(0, color1);
      grad.addColorStop(1, color2);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1200, 800);

      // Draw abstract glowing shapes
      ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
      ctx.beginPath();
      ctx.arc(300, 250, 250, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(201, 168, 76, 0.12)';
      ctx.beginPath();
      ctx.arc(900, 550, 350, 0, Math.PI * 2);
      ctx.fill();

      // Premium text formatting
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 52px "Inter", "SF Pro Display", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(title, 600, 380);

      ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
      ctx.font = '500 24px "Inter", sans-serif';
      ctx.fillText(subtitle, 600, 450);

      // Gold styling strip at the bottom
      ctx.fillStyle = '#B8860B';
      ctx.fillRect(0, 770, 1200, 30);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 14px "Inter", sans-serif';
      ctx.fillText('DOBBY DRIVE • LOCAL SANDBOX SESSION', 600, 785);

      canvas.toBlob((blob) => {
        resolve(blob || new Blob());
      }, 'image/png');
    } catch (err) {
      console.error('Failed to generate gradient blob, returning empty blob', err);
      resolve(new Blob());
    }
  });
};

// Default initial guest tree structure
const INITIAL_TREE = {
  id: null,
  name: 'My Drive',
  parent: null,
  size: 0,
  createdAt: new Date().toISOString(),
  folders: [
    {
      id: 'folder_welcome',
      name: 'Welcome to Dobby',
      parent: null,
      size: 154200,
      createdAt: new Date().toISOString(),
      folders: [],
      images: [
        {
          id: 'img_welcome',
          name: 'Dobby Welcome.png',
          size: 154200,
          createdAt: new Date().toISOString(),
          folder: 'folder_welcome'
        }
      ]
    }
  ],
  images: [
    {
      id: 'img_getting_started',
      name: 'Getting Started.png',
      size: 210500,
      createdAt: new Date().toISOString(),
      folder: null
    }
  ]
};

// Retrieve and calculate size of the folder tree recursively
const calculateTreeSizes = (node) => {
  let totalSize = 0;
  
  if (node.images) {
    node.images.forEach(img => {
      totalSize += img.size;
    });
  }
  
  if (node.folders) {
    node.folders.forEach(child => {
      calculateTreeSizes(child);
      totalSize += child.size;
    });
  }
  
  node.size = totalSize;
  return node;
};

// Get current guest tree, initializing if necessary
export const getGuestTree = async () => {
  const treeStr = localStorage.getItem('dobby_guest_tree');
  if (treeStr) {
    try {
      const parsed = JSON.parse(treeStr);
      return calculateTreeSizes(parsed);
    } catch (e) {
      console.error('Error parsing guest tree, recreating default', e);
    }
  }

  // Pre-populate with canvas blobs saved in IndexedDB
  const welcomeBlob = await generateGradientBlob(
    'Welcome to Dobby Drive',
    'Experience Elegant Storage',
    '#1A1A1A',
    '#3A3A34'
  );
  const gettingStartedBlob = await generateGradientBlob(
    'Getting Started Offline',
    'Create folders, upload images, enjoy the sandbox!',
    '#3A301A',
    '#7D6432'
  );

  await saveGuestImage('img_welcome', welcomeBlob);
  await saveGuestImage('img_getting_started', gettingStartedBlob);

  // Deep clone to prevent direct mutation of state-connected constants
  const tree = JSON.parse(JSON.stringify(INITIAL_TREE));
  const sizedTree = calculateTreeSizes(tree);
  localStorage.setItem('dobby_guest_tree', JSON.stringify(sizedTree));
  return sizedTree;
};

// Recursively find a folder node in the tree
const findFolderInTree = (node, folderId) => {
  if (node.id === folderId) return node;
  if (node.folders) {
    for (const folder of node.folders) {
      const found = findFolderInTree(folder, folderId);
      if (found) return found;
    }
  }
  return null;
};

// Create a new folder under a parent
export const createGuestFolder = async (name, parentId = null) => {
  const tree = await getGuestTree();
  const targetParent = findFolderInTree(tree, parentId);
  if (!targetParent) throw new Error('Parent folder not found');

  const newFolder = {
    id: 'folder_' + Math.random().toString(36).substr(2, 9),
    name: name,
    parent: parentId,
    size: 0,
    createdAt: new Date().toISOString(),
    folders: [],
    images: []
  };

  targetParent.folders.push(newFolder);
  const sizedTree = calculateTreeSizes(tree);
  localStorage.setItem('dobby_guest_tree', JSON.stringify(sizedTree));
  return sizedTree;
};

// Recursively collect all image IDs inside a folder
const collectImageIds = (node) => {
  let ids = [];
  if (node.images) {
    node.images.forEach(img => ids.push(img.id));
  }
  if (node.folders) {
    node.folders.forEach(child => {
      ids = ids.concat(collectImageIds(child));
    });
  }
  return ids;
};

// Remove a folder from parent's folders list
const removeFolderFromTree = (node, folderId) => {
  if (node.folders) {
    const idx = node.folders.findIndex(f => f.id === folderId);
    if (idx !== -1) {
      const deletedFolder = node.folders[idx];
      node.folders.splice(idx, 1);
      return deletedFolder;
    }
    for (const child of node.folders) {
      const found = removeFolderFromTree(child, folderId);
      if (found) return found;
    }
  }
  return null;
};

// Delete a folder and clean up its images from IndexedDB
export const deleteGuestFolder = async (folderId) => {
  const tree = await getGuestTree();
  const deletedFolder = removeFolderFromTree(tree, folderId);
  if (deletedFolder) {
    // Collect and delete all images from IndexedDB
    const imgIds = collectImageIds(deletedFolder);
    await Promise.all(imgIds.map(id => deleteGuestImage(id)));
  }

  const sizedTree = calculateTreeSizes(tree);
  localStorage.setItem('dobby_guest_tree', JSON.stringify(sizedTree));
  return sizedTree;
};

// Upload an image: save to IndexedDB and update tree
export const uploadGuestImage = async (name, file, parentId = null) => {
  const tree = await getGuestTree();
  const targetParent = findFolderInTree(tree, parentId);
  if (!targetParent) throw new Error('Target folder not found');

  const imgId = 'img_' + Math.random().toString(36).substr(2, 9);
  await saveGuestImage(imgId, file);

  const newImage = {
    id: imgId,
    name: name,
    size: file.size,
    createdAt: new Date().toISOString(),
    folder: parentId
  };

  if (!targetParent.images) {
    targetParent.images = [];
  }
  targetParent.images.push(newImage);

  const sizedTree = calculateTreeSizes(tree);
  localStorage.setItem('dobby_guest_tree', JSON.stringify(sizedTree));
  return sizedTree;
};

// Remove an image from the tree structure
const removeImageFromTree = (node, imageId) => {
  if (node.images) {
    const idx = node.images.findIndex(img => img.id === imageId);
    if (idx !== -1) {
      node.images.splice(idx, 1);
      return true;
    }
  }
  if (node.folders) {
    for (const child of node.folders) {
      const found = removeImageFromTree(child, imageId);
      if (found) return true;
    }
  }
  return false;
};

// Delete an image and clean up IndexedDB
export const deleteGuestImageFromTree = async (imageId) => {
  const tree = await getGuestTree();
  const removed = removeImageFromTree(tree, imageId);
  if (removed) {
    await deleteGuestImage(imageId);
  }

  const sizedTree = calculateTreeSizes(tree);
  localStorage.setItem('dobby_guest_tree', JSON.stringify(sizedTree));
  return sizedTree;
};
