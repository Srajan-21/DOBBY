import { useState, useEffect, useRef, Fragment } from 'react';
import { useAuth } from '../hooks/useAuth';
import { API_BASE_URL } from '../config';
import { 
  FolderPlus, Upload, Search, LogOut, ChevronRight, Folder, 
  Image as ImageIcon, Trash2, X, Download, HardDrive, 
  Calendar, Info, FileImage, Loader2, AlertCircle,
  PanelLeftClose, PanelLeft, User as UserIcon, ChevronDown,
  ArrowLeft, Menu, Sparkles
} from 'lucide-react';

import {
  getGuestTree,
  createGuestFolder,
  deleteGuestFolder,
  uploadGuestImage,
  deleteGuestImageFromTree,
  getGuestImage
} from '../utils/guestStorage';

// Secure Image component that fetches binary data with JWT
function SecureImage({ imageId, token, className, alt }) {
  const [imgUrl, setImgUrl] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    let objectUrl = '';
    const fetchImage = async () => {
      try {
        if (token === 'guest_token') {
          const blob = await getGuestImage(imageId);
          if (!blob) throw new Error('Guest image not found in IndexedDB');
          if (active) {
            const url = URL.createObjectURL(blob);
            objectUrl = url;
            setImgUrl(url);
          }
          return;
        }

        const response = await fetch(`${API_BASE_URL}/images/${imageId}`, {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });
        if (!response.ok) throw new Error('Failed to load image');
        const blob = await response.blob();
        if (active) {
          const url = URL.createObjectURL(blob);
          objectUrl = url;
          setImgUrl(url);
        }
      } catch (err) {
        console.error(err);
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchImage();

    return () => {
      active = false;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [imageId, token]);

  if (loading) {
    return (
      <div className="image-thumbnail" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-secondary)' }}>
        <Loader2 className="animate-spin" size={24} style={{ color: 'var(--color-gold)', margin: 'auto' }} />
      </div>
    );
  }

  return imgUrl ? (
    <img src={imgUrl} className={className} alt={alt} />
  ) : (
    <div className="image-thumbnail" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-secondary)' }}>
      <FileImage size={32} style={{ color: 'var(--color-text-muted)', margin: 'auto' }} />
    </div>
  );
}

export default function Dashboard() {
  const { user, token, logout, apiFetch, setCurrentPage, avatarUrl } = useAuth();
  const [treeData, setTreeData] = useState(null);
  const [currentFolderId, setCurrentFolderId] = useState(null); // null = Root
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  
  // Sidebar collapse state
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  
  // Modals state
  const [showFolderModal, setShowFolderModal] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [folderModalError, setFolderModalError] = useState('');
  const [folderSubmitting, setFolderSubmitting] = useState(false);

  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadFiles, setUploadFiles] = useState([]);
  const [uploadError, setUploadError] = useState('');
  const [uploadSubmitting, setUploadSubmitting] = useState(false);
  const fileInputRef = useRef(null);

  // Lightbox state
  const [activeImage, setActiveImage] = useState(null);

  // Mouse Glow & Scrolling Header Hooks
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const [isScrolled, setIsScrolled] = useState(false);

  // Expanded sidebar tree nodes
  const [expandedNodes, setExpandedNodes] = useState(new Set());

  useEffect(() => {
    const handleMouseMove = (e) => {
      setMousePos({ x: e.clientX, y: e.clientY });
    };
    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, []);

  useEffect(() => {
    const mainEl = document.querySelector('.main-content');
    if (!mainEl) return;
    const handleScroll = () => {
      setIsScrolled(mainEl.scrollTop > 20);
    };
    mainEl.addEventListener('scroll', handleScroll);
    return () => mainEl.removeEventListener('scroll', handleScroll);
  }, [loading]);

  // Load complete folder tree
  const loadTree = async () => {
    setLoading(true);
    try {
      if (user?.isGuest) {
        const data = await getGuestTree();
        setTreeData(data);
        return;
      }
      const res = await apiFetch('/folders/tree');
      if (res.ok) {
        const data = await res.json();
        setTreeData(data);
      }
    } catch (err) {
      console.error('Error loading file tree:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    const initLoad = async () => {
      try {
        if (user?.isGuest) {
          const data = await getGuestTree();
          if (active) {
            setTreeData(data);
          }
          return;
        }
        const res = await apiFetch('/folders/tree');
        if (res.ok && active) {
          const data = await res.json();
          setTreeData(data);
        }
      } catch (err) {
        console.error('Error loading file tree:', err);
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };
    initLoad();
    return () => {
      active = false;
    };
  }, [apiFetch, user?.isGuest]);

  // Format bytes helper
  const formatBytes = (bytes) => {
    if (bytes === 0 || !bytes) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  // Find a specific node in the tree recursively
  const findNode = (node, id) => {
    if (!node) return null;
    if (node.id === id) return node;
    if (node.folders) {
      for (const folder of node.folders) {
        const found = findNode(folder, id);
        if (found) return found;
      }
    }
    return null;
  };

  // Find path from root to current node for breadcrumbs
  const findPath = (node, id, currentPath = []) => {
    if (!node) return null;
    const nextPath = node.id === null
      ? currentPath
      : [...currentPath, { id: node.id, name: node.name }];
    if (node.id === id) {
      return nextPath;
    }
    if (node.folders) {
      for (const folder of node.folders) {
        const path = findPath(folder, id, nextPath);
        if (path) return path;
      }
    }
    return null;
  };

  // Flatten the tree into flat folders and images list for searching
  const flattenTree = (node) => {
    if (!node) return { folders: [], images: [] };
    let folders = [];
    let images = [...(node.images || []).map(img => ({ ...img, folderId: node.id, folderName: node.name }))];

    if (node.id !== null) {
      folders.push({ id: node.id, name: node.name, parent: node.parent, size: node.size, createdAt: node.createdAt });
    }

    if (node.folders) {
      for (const child of node.folders) {
        const childData = flattenTree(child);
        folders = folders.concat(childData.folders);
        images = images.concat(childData.images);
      }
    }

    return { folders, images };
  };

  // Resolve current active node in the tree
  const currentNode = treeData ? findNode(treeData, currentFolderId) : null;
  const pathList = treeData ? (findPath(treeData, currentFolderId) || []) : [];
  const { folders: allFolders, images: allImages } = treeData ? flattenTree(treeData) : { folders: [], images: [] };

  // Filter items based on search query
  const filteredFolders = searchQuery 
    ? allFolders.filter(f => f.name.toLowerCase().includes(searchQuery.toLowerCase()))
    : (currentNode ? (currentNode.folders || []) : []);

  const filteredImages = searchQuery 
    ? allImages.filter(img => img.name.toLowerCase().includes(searchQuery.toLowerCase()))
    : (currentNode ? (currentNode.images || []) : []);

  // Handle folder creation
  const handleCreateFolder = async (e) => {
    e.preventDefault();
    setFolderModalError('');
    if (!newFolderName.trim()) {
      setFolderModalError('Folder name is required.');
      return;
    }

    setFolderSubmitting(true);
    try {
      if (user?.isGuest) {
        await createGuestFolder(newFolderName.trim(), currentFolderId);
        setNewFolderName('');
        setShowFolderModal(false);
        await loadTree();
        return;
      }

      const body = { name: newFolderName.trim() };
      if (currentFolderId) {
        body.parent = currentFolderId;
      }

      const response = await apiFetch('/folders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(body)
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to create folder');
      }

      setNewFolderName('');
      setShowFolderModal(false);
      await loadTree();
    } catch (err) {
      setFolderModalError(err.message);
    } finally {
      setFolderSubmitting(false);
    }
  };

  // Handle folder deletion
  const handleDeleteFolder = async (id, e) => {
    e.stopPropagation(); // Avoid triggering card click
    if (!confirm('Are you sure you want to delete this folder and all its contents?')) return;

    try {
      if (user?.isGuest) {
        await deleteGuestFolder(id);
        if (currentFolderId === id) {
          setCurrentFolderId(null);
        }
        await loadTree();
        return;
      }

      const response = await apiFetch(`/folders/${id}`, {
        method: 'DELETE'
      });
      if (response.ok) {
        if (currentFolderId === id) {
          setCurrentFolderId(null);
        }
        await loadTree();
      } else {
        const err = await response.json();
        alert(err.error || 'Failed to delete folder');
      }
    } catch (err) {
      console.error(err);
      alert('Network error deleting folder');
    }
  };

  // Handle Image Upload
  const handleFileChange = (e) => {
    const files = Array.from(e.target.files);
    const validFiles = [];
    let err = '';

    for (const file of files) {
      if (!file.type.startsWith('image/')) {
        err = 'Only image files are allowed.';
        continue;
      }
      const dotIndex = file.name.lastIndexOf('.');
      const nameWithoutExt = dotIndex !== -1 ? file.name.substring(0, dotIndex) : file.name;
      
      validFiles.push({
        file,
        name: nameWithoutExt,
        preview: URL.createObjectURL(file)
      });
    }

    if (err) {
      setUploadError(err);
    } else {
      setUploadError('');
    }

    if (validFiles.length > 0) {
      setUploadFiles(prev => [...prev, ...validFiles]);
    }
  };

  const handleUploadImages = async (e) => {
    e.preventDefault();
    setUploadError('');

    if (uploadFiles.length === 0) {
      setUploadError('Please select at least one image file to upload.');
      return;
    }

    // Check if all names are filled
    if (uploadFiles.some(f => !f.name.trim())) {
      setUploadError('All image names are required.');
      return;
    }

    setUploadSubmitting(true);
    try {
      if (user?.isGuest) {
        const uploadPromises = uploadFiles.map(async (item) => {
          await uploadGuestImage(item.name.trim(), item.file, currentFolderId);
        });
        await Promise.all(uploadPromises);

        // Revoke all preview URLs
        uploadFiles.forEach(item => {
          if (item.preview) URL.revokeObjectURL(item.preview);
        });

        // Clear form
        setUploadFiles([]);
        setShowUploadModal(false);
        await loadTree();
        return;
      }

      const uploadPromises = uploadFiles.map(async (item) => {
        const formData = new FormData();
        formData.append('name', item.name.trim());
        formData.append('image', item.file);
        if (currentFolderId) {
          formData.append('folder', currentFolderId);
        }

        const response = await fetch(`${API_BASE_URL}/images`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`
          },
          body: formData
        });

        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || `Failed to upload ${item.file.name}`);
        }
        return data;
      });

      await Promise.all(uploadPromises);

      // Revoke all preview URLs
      uploadFiles.forEach(item => {
        if (item.preview) URL.revokeObjectURL(item.preview);
      });

      // Clear form
      setUploadFiles([]);
      setShowUploadModal(false);
      await loadTree();
    } catch (err) {
      setUploadError(err.message);
    } finally {
      setUploadSubmitting(false);
    }
  };

  const closeUploadModal = () => {
    uploadFiles.forEach(item => {
      if (item.preview) URL.revokeObjectURL(item.preview);
    });
    setUploadFiles([]);
    setUploadError('');
    setShowUploadModal(false);
  };

  // Handle Image Deletion
  const handleDeleteImage = async (id, e) => {
    e.stopPropagation();
    if (!confirm('Are you sure you want to delete this image?')) return;

    try {
      if (user?.isGuest) {
        await deleteGuestImageFromTree(id);
        if (activeImage && activeImage.id === id) {
          setActiveImage(null);
        }
        await loadTree();
        return;
      }

      const response = await apiFetch(`/images/${id}`, {
        method: 'DELETE'
      });
      if (response.ok) {
        if (activeImage && activeImage.id === id) {
          setActiveImage(null);
        }
        await loadTree();
      } else {
        alert('Failed to delete image');
      }
    } catch (err) {
      console.error(err);
      alert('Error deleting image');
    }
  };

  // Handle image download
  const handleDownloadImage = async (imgId, imgName) => {
    try {
      let blob;
      if (user?.isGuest) {
        blob = await getGuestImage(imgId);
        if (!blob) throw new Error('Guest image not found in IndexedDB');
      } else {
        const response = await fetch(`${API_BASE_URL}/images/${imgId}`, {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });
        blob = await response.blob();
      }
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = imgName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Failed to download image', err);
    }
  };

  // Toggle sidebar tree node expansion
  const toggleTreeNode = (nodeId, e) => {
    e.stopPropagation();
    setExpandedNodes(prev => {
      const next = new Set(prev);
      if (next.has(nodeId)) {
        next.delete(nodeId);
      } else {
        next.add(nodeId);
      }
      return next;
    });
  };

  // Sidebar tree-node rendering
  const renderSidebarTree = (node, depth = 0) => {
    if (!node) return null;
    const isSelected = currentFolderId === node.id;
    const hasChildren = node.folders && node.folders.length > 0;
    const isExpanded = expandedNodes.has(node.id);

    return (
      <div key={node.id || 'root-tree'} className="tree-node">
        <div 
          className={`tree-node-content ${isSelected ? 'selected' : ''}`}
          onClick={() => {
            setCurrentFolderId(node.id);
            setSearchQuery('');
            setMobileSidebarOpen(false);
            // Auto-expand when navigating into
            if (hasChildren && !expandedNodes.has(node.id)) {
              setExpandedNodes(prev => new Set(prev).add(node.id));
            }
          }}
          style={{ paddingLeft: `${12 + depth * 8}px` }}
        >
          {hasChildren ? (
            <ChevronDown
              size={14}
              className={`tree-chevron ${isExpanded ? 'expanded' : ''}`}
              onClick={(e) => toggleTreeNode(node.id, e)}
            />
          ) : (
            <span style={{ width: '14px', display: 'inline-block' }} />
          )}
          <Folder size={16} style={{ color: isSelected ? 'var(--color-gold)' : 'var(--color-text-muted)', flexShrink: 0 }} />
          {!sidebarCollapsed && (
            <>
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 }}>
                {node.name}
              </span>
              <span style={{ fontSize: '0.7rem', color: 'var(--color-text-muted)', flexShrink: 0 }}>
                {formatBytes(node.size)}
              </span>
            </>
          )}
        </div>
        {hasChildren && isExpanded && (
          <div className="tree-children">
            {node.folders.map(child => renderSidebarTree(child, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className={`dashboard ${sidebarCollapsed ? 'sidebar-collapsed' : ''} ${mobileSidebarOpen ? 'mobile-sidebar-active' : ''}`}>
      <div className="mouse-glow" style={{ left: `${mousePos.x}px`, top: `${mousePos.y}px` }} />
      
      {/* Mobile backdrop */}
      {mobileSidebarOpen && (
        <div className="sidebar-backdrop" onClick={() => setMobileSidebarOpen(false)} />
      )}
      
      {/* Sidebar Panel */}
      <aside className={`sidebar ${sidebarCollapsed ? 'collapsed' : ''} ${mobileSidebarOpen ? 'mobile-open' : ''}`}>
        <div className="sidebar-header" style={sidebarCollapsed ? { justifyContent: 'center', padding: '20px 0' } : {}}>
          {!sidebarCollapsed && (
            <div className="sidebar-logo">
              <HardDrive size={20} />
            </div>
          )}
          {!sidebarCollapsed && <span className="sidebar-brand">Dobby Drive</span>}
          <button
            className="icon-btn sidebar-toggle desktop-toggle"
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            style={sidebarCollapsed ? { margin: '0' } : {}}
          >
            {sidebarCollapsed ? <PanelLeft size={18} /> : <PanelLeftClose size={18} />}
          </button>
          <button
            className="icon-btn sidebar-toggle mobile-close-btn"
            onClick={() => setMobileSidebarOpen(false)}
            title="Close sidebar"
            style={{ display: 'none' }}
          >
            <X size={18} />
          </button>
        </div>
        
        <div className="sidebar-content">
          <div>
            {!sidebarCollapsed && <div className="sidebar-section-title">Navigation</div>}
            <div 
              className={`tree-node-content ${currentFolderId === null ? 'selected' : ''}`}
              onClick={() => {
                setCurrentFolderId(null);
                setSearchQuery('');
                setMobileSidebarOpen(false);
              }}
              style={{ marginLeft: 0, paddingLeft: '12px' }}
            >
              <HardDrive size={16} style={{ color: currentFolderId === null ? 'var(--color-gold)' : 'var(--color-text-muted)', flexShrink: 0 }} />
              {!sidebarCollapsed && (
                <>
                  <span style={{ flex: 1 }}>My Drive</span>
                  {treeData && (
                    <span style={{ fontSize: '0.7rem', color: 'var(--color-text-muted)' }}>
                      {formatBytes(treeData.size)}
                    </span>
                  )}
                </>
              )}
            </div>
          </div>

          {!sidebarCollapsed && (
            <div>
              <div className="sidebar-section-title">Folders</div>
              <div style={{ maxHeight: 'calc(100vh - 340px)', overflowY: 'auto' }}>
                {treeData && treeData.folders.map(f => renderSidebarTree(f))}
              </div>
            </div>
          )}
        </div>

        <div className="sidebar-footer">
          <div className="user-profile" onClick={() => { setCurrentPage('profile'); setMobileSidebarOpen(false); }} style={{ cursor: 'pointer' }}>
            <div className="user-avatar">
              {avatarUrl ? (
                <img src={avatarUrl} alt="User Profile" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }} />
              ) : (
                user?.name ? user.name[0].toUpperCase() : 'U'
              )}
            </div>
            {!sidebarCollapsed && (
              <div className="user-details">
                <div className="user-name">{user?.name || 'Loading User'}</div>
                <div className="user-email">{user?.email || 'email@dobby.com'}</div>
              </div>
            )}
          </div>
          {!sidebarCollapsed && (
            <div style={{ display: 'flex', gap: '8px' }}>
              <button className="btn-secondary" style={{ flex: 1, justifyContent: 'center' }} onClick={() => { setCurrentPage('profile'); setMobileSidebarOpen(false); }}>
                <UserIcon size={16} />
                <span>Profile</span>
              </button>
              <button className="btn-secondary" style={{ flex: 1, justifyContent: 'center' }} onClick={() => { logout(); setMobileSidebarOpen(false); }}>
                <LogOut size={16} />
                <span>Sign Out</span>
              </button>
            </div>
          )}
          {sidebarCollapsed && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', alignItems: 'center' }}>
              <button className="icon-btn" onClick={() => { setCurrentPage('profile'); setMobileSidebarOpen(false); }} title="Profile">
                <UserIcon size={18} />
              </button>
              <button className="icon-btn" onClick={() => { logout(); setMobileSidebarOpen(false); }} title="Sign Out">
                <LogOut size={18} />
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Main workspace */}
      <main className="main-content">
        <header className={`header ${isScrolled ? 'scrolled' : ''}`}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1 }}>
            <button
              className="icon-btn mobile-menu-toggle"
              onClick={() => setMobileSidebarOpen(true)}
              title="Open sidebar menu"
              style={{ display: 'none' }}
            >
              <Menu size={18} />
            </button>
            <div className="search-container">
              <Search size={18} className="search-icon" />
              <input 
                type="text" 
                className="search-input" 
                placeholder="Search images and folders..." 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>

          <div className="header-actions">
            <button className="btn-secondary btn-hover-lift" onClick={() => setShowFolderModal(true)}>
              <FolderPlus size={18} />
              <span>New Folder</span>
            </button>
            <button className="btn-primary btn-hover-lift" onClick={() => setShowUploadModal(true)}>
              <Upload size={18} />
              <span>Upload Image</span>
            </button>
          </div>
        </header>

        <div className="content-body">
          {user?.isGuest && (
            <div className="alert alert-success" style={{ background: 'rgba(201, 168, 76, 0.08)', border: '1px solid rgba(201, 168, 76, 0.25)', color: 'var(--color-gold)', display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '24px', borderRadius: '12px', padding: '10px 16px', fontSize: '0.88rem' }}>
              <Sparkles size={16} />
              <span><strong>Sandbox Guest Session:</strong> Your folders and images are stored locally in your browser's IndexedDB/localStorage. No data is sent to the backend database.</span>
            </div>
          )}
          {/* Breadcrumbs (only if not searching) */}
          {!searchQuery && (
            <div className="breadcrumb" style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
              {currentFolderId !== null && (
                <button
                  className="btn-secondary back-parent-btn"
                  onClick={() => {
                    const parentId = currentNode?.parent || null;
                    setCurrentFolderId(parentId);
                  }}
                  title="Go to parent folder"
                  style={{ padding: '6px 12px', borderRadius: '8px', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '4px', height: '32px', border: '1px solid var(--border-soft)', background: 'var(--bg-surface)' }}
                >
                  <ArrowLeft size={14} />
                  <span>Up</span>
                </button>
              )}
              <span 
                className={`breadcrumb-item ${currentFolderId === null ? 'active' : ''}`}
                onClick={() => setCurrentFolderId(null)}
              >
                <HardDrive size={16} />
                <span>My Drive</span>
              </span>
              {pathList.map((crumb, idx) => (
                <Fragment key={crumb.id}>
                  <ChevronRight size={14} className="breadcrumb-separator" />
                  <span 
                    className={`breadcrumb-item ${idx === pathList.length - 1 ? 'active' : ''}`}
                    onClick={() => idx !== pathList.length - 1 && setCurrentFolderId(crumb.id)}
                  >
                    {crumb.name}
                  </span>
                </Fragment>
              ))}
            </div>
          )}

          {/* Page search status */}
          {searchQuery && (
            <div style={{ marginBottom: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 className="section-title">Search Results for &quot;{searchQuery}&quot;</h2>
              <button className="btn-secondary" style={{ padding: '6px 14px', fontSize: '0.8rem' }} onClick={() => setSearchQuery('')}>
                Clear Search
              </button>
            </div>
          )}

          {loading ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '100px 0' }}>
              <Loader2 className="animate-spin" size={48} style={{ color: 'var(--color-gold)', marginBottom: '16px' }} />
              <p style={{ color: 'var(--color-text-secondary)' }}>Loading your drive...</p>
            </div>
          ) : (
            <>
              {/* Folders Section */}
              {filteredFolders.length > 0 && (
                <div style={{ marginBottom: '32px' }}>
                  <div className="section-header">
                    <h2 className="section-title">Folders</h2>
                  </div>
                  <div className="folder-grid">
                    {filteredFolders.map(folder => (
                      <div 
                        key={folder.id || folder._id} 
                        className="folder-card glass-panel-interactive"
                        onClick={() => {
                          setCurrentFolderId(folder.id || folder._id);
                          setSearchQuery('');
                        }}
                      >
                        <div className="folder-card-header">
                          <div className="folder-icon-container">
                            <Folder size={32} />
                          </div>
                          <button 
                            className="icon-btn" 
                            style={{ width: '28px', height: '28px' }}
                            onClick={(e) => handleDeleteFolder(folder.id || folder._id, e)}
                            title="Delete folder"
                          >
                            <Trash2 size={15} style={{ color: 'var(--color-error)' }} />
                          </button>
                        </div>
                        <div className="folder-card-body">
                          <div className="folder-name-label">{folder.name}</div>
                          <div className="folder-meta">
                            <span className="folder-size-label">{formatBytes(folder.size)}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Images Section */}
              <div>
                <div className="section-header">
                  <h2 className="section-title">Images</h2>
                </div>

                {filteredImages.length > 0 ? (
                  <div className="image-grid">
                    {filteredImages.map(img => (
                      <div 
                        key={img.id || img._id} 
                        className="image-card glass-panel-interactive"
                        onClick={() => {
                          setActiveImage(img);
                        }}
                      >
                        <div className="image-card-actions">
                          <button 
                            className="icon-btn" 
                            style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-soft)' }}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDownloadImage(img.id || img._id, img.name);
                            }}
                          >
                            <Download size={14} />
                          </button>
                          <button 
                            className="icon-btn" 
                            style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-soft)' }}
                            onClick={(e) => handleDeleteImage(img.id || img._id, e)}
                          >
                            <Trash2 size={14} style={{ color: 'var(--color-error)' }} />
                          </button>
                        </div>
                        <div className="image-thumbnail-container">
                          <SecureImage 
                            imageId={img.id || img._id} 
                            token={token} 
                            className="image-thumbnail"
                            alt={img.name} 
                          />
                        </div>
                        <div className="image-card-info">
                          <div className="image-name-label">{img.name}</div>
                          <div className="image-meta-label">
                            <span>{formatBytes(img.size)}</span>
                            {searchQuery && img.folderName && (
                              <span style={{ opacity: 0.7, maxWidth: '100px', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                in {img.folderName}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  // Empty state when there are no images at this folder level
                  filteredFolders.length === 0 && (
                    <div className="empty-state glass-panel">
                      <ImageIcon className="empty-state-icon" size={48} />
                      <h3 className="empty-state-title">This folder is empty</h3>
                      <p className="empty-state-desc">Create a subfolder or upload an image to get started.</p>
                      <div style={{ display: 'flex', gap: '12px' }}>
                        <button className="btn-secondary btn-hover-lift" onClick={() => setShowFolderModal(true)}>
                          <FolderPlus size={16} />
                          <span>Create Subfolder</span>
                        </button>
                        <button className="btn-primary btn-hover-lift" onClick={() => setShowUploadModal(true)}>
                          <Upload size={16} />
                          <span>Upload Image</span>
                        </button>
                      </div>
                    </div>
                  )
                )}
              </div>
            </>
          )}
        </div>
      </main>

      {/* Folder Creation Modal */}
      {showFolderModal && (
        <div className="modal-overlay" onClick={() => setShowFolderModal(false)}>
          <div className="modal glass-panel" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">Create New Folder</h3>
              <button className="icon-btn" onClick={() => setShowFolderModal(false)}>
                <X size={18} />
              </button>
            </div>
            
            {currentFolderId && currentNode && (
              <div style={{ marginBottom: '16px', padding: '10px 14px', background: 'var(--bg-secondary)', borderRadius: '10px', fontSize: '0.85rem', color: 'var(--color-text-secondary)' }}>
                Creating inside: <strong style={{ color: 'var(--color-gold)' }}>{currentNode.name}</strong>
              </div>
            )}
            
            {folderModalError && (
              <div className="alert alert-error">
                <AlertCircle size={18} />
                <span>{folderModalError}</span>
              </div>
            )}

            <form onSubmit={handleCreateFolder}>
              <div className="form-group">
                <label htmlFor="modalFolderName">Folder Name</label>
                <input 
                  type="text" 
                  id="modalFolderName" 
                  className="form-input" 
                  placeholder="e.g. Campaigns, Projects"
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  autoFocus
                  required
                />
              </div>
              
              <div className="modal-footer">
                <button type="button" className="btn-secondary" onClick={() => setShowFolderModal(false)} disabled={folderSubmitting}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary" disabled={folderSubmitting}>
                  {folderSubmitting ? 'Creating...' : 'Create Folder'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Image Upload Modal */}
      {showUploadModal && (
        <div className="modal-overlay" onClick={closeUploadModal}>
          <div className="modal glass-panel" style={{ maxWidth: '600px' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">Upload Images</h3>
              <button className="icon-btn" onClick={closeUploadModal}>
                <X size={18} />
              </button>
            </div>

            {uploadError && (
              <div className="alert alert-error">
                <AlertCircle size={18} />
                <span>{uploadError}</span>
              </div>
            )}

            <form onSubmit={handleUploadImages}>
              <div className="form-group">
                <label>Select Image Files</label>
                <div 
                  className="file-upload-area"
                  onClick={() => fileInputRef.current.click()}
                >
                  <Upload className="file-upload-icon" size={32} />
                  <span className="file-upload-text">
                    {uploadFiles.length > 0 
                      ? `${uploadFiles.length} image(s) selected` 
                      : 'Click to browse and choose images'}
                  </span>
                  <span className="file-upload-hint">Supports PNG, JPG, JPEG, GIF, WEBP up to 10MB</span>
                  <input 
                    type="file" 
                    ref={fileInputRef} 
                    style={{ display: 'none' }} 
                    accept="image/*"
                    multiple
                    onChange={handleFileChange}
                  />
                </div>
              </div>

              {uploadFiles.length > 0 && (
                <div className="upload-previews-list" style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '16px', maxHeight: '240px', overflowY: 'auto', paddingRight: '4px' }}>
                  <label style={{ fontSize: '0.8rem', fontWeight: '600', color: 'var(--color-text-secondary)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Selected Images & Labels</label>
                  {uploadFiles.map((item, idx) => (
                    <div key={idx} className="file-preview" style={{ display: 'flex', alignItems: 'center', gap: '12px', background: 'var(--bg-secondary)', padding: '10px', borderRadius: '12px', border: '1px solid var(--border-soft)' }}>
                      <img src={item.preview} className="file-preview-img" alt="Upload preview" style={{ width: '48px', height: '48px', objectFit: 'cover', borderRadius: '8px' }} />
                      <div className="file-preview-info" style={{ flex: 1, minWidth: 0 }}>
                        <input
                          type="text"
                          className="form-input"
                          value={item.name}
                          onChange={(e) => {
                            const newName = e.target.value;
                            setUploadFiles(prev => prev.map((f, i) => i === idx ? { ...f, name: newName } : f));
                          }}
                          placeholder="Image name label"
                          style={{ height: '34px', padding: '6px 12px', fontSize: '0.85rem', width: '100%', marginBottom: '2px' }}
                          required
                        />
                        <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>{formatBytes(item.file.size)}</span>
                      </div>
                      <button
                        type="button"
                        className="icon-btn"
                        style={{ width: '28px', height: '28px', border: 'none', background: 'rgba(211,47,47,0.1)', color: 'var(--color-error)' }}
                        onClick={() => {
                          URL.revokeObjectURL(item.preview);
                          setUploadFiles(prev => prev.filter((_, i) => i !== idx));
                        }}
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="modal-footer">
                <button type="button" className="btn-secondary" onClick={closeUploadModal} disabled={uploadSubmitting}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary" disabled={uploadSubmitting || uploadFiles.length === 0}>
                  {uploadSubmitting ? 'Uploading...' : `Upload ${uploadFiles.length} Image(s)`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Image Lightbox / Fullscreen Viewer */}
      {activeImage && (
        <div className="lightbox-overlay">
          <div className="lightbox-header">
            <div className="lightbox-title">{activeImage.name}</div>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button 
                className="icon-btn" 
                onClick={() => handleDownloadImage(activeImage.id || activeImage._id, activeImage.name)}
                title="Download"
                style={{ borderColor: 'rgba(255,255,255,0.15)', color: '#fff' }}
              >
                <Download size={18} />
              </button>
              <button 
                className="icon-btn" 
                onClick={(e) => {
                  handleDeleteImage(activeImage.id || activeImage._id, e);
                }}
                title="Delete"
                style={{ borderColor: 'rgba(255,255,255,0.15)', color: '#fff' }}
              >
                <Trash2 size={18} style={{ color: '#ef4444' }} />
              </button>
              <button className="icon-btn" onClick={() => setActiveImage(null)} title="Close" style={{ borderColor: 'rgba(255,255,255,0.15)', color: '#fff' }}>
                <X size={18} />
              </button>
            </div>
          </div>
          <div className="lightbox-content" onClick={() => setActiveImage(null)}>
            <SecureImage 
              imageId={activeImage.id || activeImage._id} 
              token={token} 
              className="lightbox-image" 
              alt={activeImage.name} 
            />
          </div>
          <div className="lightbox-footer">
            <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Info size={14} /> Size: {formatBytes(activeImage.size)}
            </span>
            <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Calendar size={14} /> Uploaded on: {new Date(activeImage.createdAt).toLocaleDateString()}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
