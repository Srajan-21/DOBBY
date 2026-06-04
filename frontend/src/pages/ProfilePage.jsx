import { useState, useEffect, useRef } from 'react';
import { useAuth } from '../hooks/useAuth';
import { API_BASE_URL } from '../config';
import {
  ArrowLeft, Camera, User, Mail, AtSign, Lock, Save,
  Loader2, AlertCircle, CheckCircle, Trash2, Shield, Calendar, Sparkles
} from 'lucide-react';

import { saveGuestImage, deleteGuestImage } from '../utils/guestStorage';

export default function ProfilePage() {
  const { user, setUser, token, apiFetch, setCurrentPage, avatarUrl, refreshAvatar } = useAuth();

  // Profile form state
  const [name, setName] = useState(user?.name || '');
  const [username, setUsername] = useState(user?.username || '');
  const [profileMsg, setProfileMsg] = useState({ type: '', text: '' });
  const [profileSaving, setProfileSaving] = useState(false);

  // Password form state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordMsg, setPasswordMsg] = useState({ type: '', text: '' });
  const [passwordSaving, setPasswordSaving] = useState(false);

  // Profile picture state
  const [avatarLoading, setAvatarLoading] = useState(false);
  const fileInputRef = useRef(null);

  // Handle profile update
  const handleProfileUpdate = async (e) => {
    e.preventDefault();
    setProfileMsg({ type: '', text: '' });
    if (!name.trim()) {
      setProfileMsg({ type: 'error', text: 'Name is required.' });
      return;
    }
    setProfileSaving(true);
    try {
      if (user?.isGuest) {
        localStorage.setItem('dobby_guest_name', name.trim());
        localStorage.setItem('dobby_guest_username', username.trim());
        setUser({ ...user, name: name.trim(), username: username.trim() });
        setProfileMsg({ type: 'success', text: 'Guest profile updated locally!' });
        return;
      }

      const res = await apiFetch('/auth/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), username: username.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update profile');
      setUser(data);
      setProfileMsg({ type: 'success', text: 'Profile updated successfully!' });
    } catch (err) {
      setProfileMsg({ type: 'error', text: err.message });
    } finally {
      setProfileSaving(false);
    }
  };

  // Handle password change
  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setPasswordMsg({ type: '', text: '' });
    if (user?.isGuest) {
      setPasswordMsg({ type: 'error', text: 'Password options are disabled in Guest Mode.' });
      return;
    }
    if (!currentPassword || !newPassword) {
      setPasswordMsg({ type: 'error', text: 'All password fields are required.' });
      return;
    }
    if (newPassword.length < 6) {
      setPasswordMsg({ type: 'error', text: 'New password must be at least 6 characters.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordMsg({ type: 'error', text: 'New passwords do not match.' });
      return;
    }
    setPasswordSaving(true);
    try {
      const res = await apiFetch('/auth/password', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to change password');
      setPasswordMsg({ type: 'success', text: 'Password changed successfully!' });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setPasswordMsg({ type: 'error', text: err.message });
    } finally {
      setPasswordSaving(false);
    }
  };

  // Handle avatar upload
  const handleAvatarUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setProfileMsg({ type: 'error', text: 'Only image files are allowed.' });
      return;
    }
    setAvatarLoading(true);
    try {
      if (user?.isGuest) {
        await saveGuestImage('guest_avatar', file);
        localStorage.setItem('dobby_guest_has_avatar', 'true');
        setUser({ ...user, hasProfilePicture: true });
        refreshAvatar();
        setProfileMsg({ type: 'success', text: 'Guest profile picture updated!' });
        return;
      }

      const formData = new FormData();
      formData.append('avatar', file);
      const res = await fetch(`${API_BASE_URL}/auth/profile-picture`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` },
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed');
      
      setUser({ ...user, hasProfilePicture: true });
      refreshAvatar();
      setProfileMsg({ type: 'success', text: 'Profile picture updated!' });
    } catch (err) {
      setProfileMsg({ type: 'error', text: err.message });
    } finally {
      setAvatarLoading(false);
    }
  };

  // Handle avatar delete
  const handleAvatarDelete = async () => {
    if (!confirm('Remove your profile picture?')) return;
    try {
      if (user?.isGuest) {
        await deleteGuestImage('guest_avatar');
        localStorage.removeItem('dobby_guest_has_avatar');
        setUser({ ...user, hasProfilePicture: false });
        refreshAvatar();
        setProfileMsg({ type: 'success', text: 'Guest profile picture removed.' });
        return;
      }

      const res = await apiFetch('/auth/profile-picture', { method: 'DELETE' });
      if (res.ok) {
        setUser({ ...user, hasProfilePicture: false });
        refreshAvatar();
        setProfileMsg({ type: 'success', text: 'Profile picture removed.' });
      }
    } catch (err) {
      setProfileMsg({ type: 'error', text: 'Failed to remove picture.' });
    }
  };

  return (
    <div className="profile-page">
      <div className="profile-top-bar">
        <button className="btn-secondary profile-back-btn" onClick={() => setCurrentPage('dashboard')}>
          <ArrowLeft size={18} />
          <span>Back to Drive</span>
        </button>
        <h1 className="profile-page-title">Account Settings</h1>
        <div style={{ width: '140px' }}></div>
      </div>

      <div className="profile-content">
        {/* Avatar & Info Card */}
        <div className="profile-card glass-panel fade-up">
          <div className="profile-avatar-section">
            <div className="profile-avatar-wrapper" onClick={() => fileInputRef.current?.click()}>
              {avatarUrl ? (
                <img src={avatarUrl} alt="Profile" className="profile-avatar-img" />
              ) : (
                <div className="profile-avatar-placeholder">
                  {user?.name ? user.name[0].toUpperCase() : 'U'}
                </div>
              )}
              <div className="profile-avatar-overlay">
                {avatarLoading ? <Loader2 size={22} className="animate-spin" /> : <Camera size={22} />}
              </div>
              <input
                type="file"
                ref={fileInputRef}
                style={{ display: 'none' }}
                accept="image/*"
                onChange={handleAvatarUpload}
              />
            </div>
            {avatarUrl && (
              <button className="btn-danger profile-remove-avatar" onClick={handleAvatarDelete}>
                <Trash2 size={14} />
                <span>Remove</span>
              </button>
            )}
          </div>
          <div className="profile-info-block">
            <h2 className="profile-info-name">{user?.name || 'User'}</h2>
            {user?.username && <p className="profile-info-username">@{user.username}</p>}
            <p className="profile-info-email">{user?.email}</p>
            <div className="profile-info-meta">
              <span><Calendar size={14} /> Joined {user?.createdAt ? new Date(user.createdAt).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) : 'N/A'}</span>
              {user?.isGuest ? (
                <span><Sparkles size={14} style={{ color: 'var(--color-gold)' }} /> Guest Sandbox Session</span>
              ) : (
                <span><Shield size={14} /> Verified Account</span>
              )}
            </div>
          </div>
        </div>

        {/* Edit Profile Section */}
        <div className="profile-section glass-panel fade-up" style={{ animationDelay: '0.1s' }}>
          <h3 className="profile-section-title">
            <User size={20} />
            <span>Personal Information</span>
          </h3>

          {profileMsg.text && (
            <div className={`alert ${profileMsg.type === 'error' ? 'alert-error' : 'alert-success'}`}>
              {profileMsg.type === 'error' ? <AlertCircle size={18} /> : <CheckCircle size={18} />}
              <span>{profileMsg.text}</span>
            </div>
          )}

          <form onSubmit={handleProfileUpdate}>
            <div className="profile-form-grid">
              <div className="form-group">
                <label htmlFor="profileName">Full Name</label>
                <div className="input-with-icon">
                  <User size={18} className="input-icon" />
                  <input
                    id="profileName"
                    type="text"
                    className="form-input"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your full name"
                    required
                  />
                </div>
              </div>
              <div className="form-group">
                <label htmlFor="profileUsername">Username</label>
                <div className="input-with-icon">
                  <AtSign size={18} className="input-icon" />
                  <input
                    id="profileUsername"
                    type="text"
                    className="form-input"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Choose a username"
                  />
                </div>
              </div>
            </div>
            <div className="form-group">
              <label htmlFor="profileEmail">Email Address</label>
              <div className="input-with-icon">
                <Mail size={18} className="input-icon" />
                <input
                  id="profileEmail"
                  type="email"
                  className="form-input"
                  value={user?.email || ''}
                  disabled
                  style={{ opacity: 0.6, cursor: 'not-allowed' }}
                />
              </div>
              <span style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)' }}>Email cannot be changed</span>
            </div>
            <div className="profile-section-actions">
              <button type="submit" className="btn-primary" disabled={profileSaving}>
                {profileSaving ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />}
                <span>{profileSaving ? 'Saving...' : 'Save Changes'}</span>
              </button>
            </div>
          </form>
        </div>

        {/* Change Password Section */}
        <div className="profile-section glass-panel fade-up" style={{ animationDelay: '0.2s' }}>
          <h3 className="profile-section-title">
            <Lock size={20} />
            <span>Change Password</span>
          </h3>

          {passwordMsg.text && (
            <div className={`alert ${passwordMsg.type === 'error' ? 'alert-error' : 'alert-success'}`}>
              {passwordMsg.type === 'error' ? <AlertCircle size={18} /> : <CheckCircle size={18} />}
              <span>{passwordMsg.text}</span>
            </div>
          )}

          <form onSubmit={handlePasswordChange}>
            <div className="form-group">
              <label htmlFor="currentPwd">Current Password</label>
              <div className="input-with-icon">
                <Lock size={18} className="input-icon" />
                <input
                  id="currentPwd"
                  type="password"
                  className="form-input"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder={user?.isGuest ? "Unavailable in Guest Mode" : "Enter current password"}
                  required={!user?.isGuest}
                  disabled={user?.isGuest}
                  style={user?.isGuest ? { opacity: 0.6, cursor: 'not-allowed' } : {}}
                />
              </div>
            </div>
            <div className="profile-form-grid">
              <div className="form-group">
                <label htmlFor="newPwd">New Password</label>
                <div className="input-with-icon">
                  <Lock size={18} className="input-icon" />
                  <input
                    id="newPwd"
                    type="password"
                    className="form-input"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder={user?.isGuest ? "Unavailable in Guest Mode" : "Min. 6 characters"}
                    required={!user?.isGuest}
                    disabled={user?.isGuest}
                    style={user?.isGuest ? { opacity: 0.6, cursor: 'not-allowed' } : {}}
                  />
                </div>
              </div>
              <div className="form-group">
                <label htmlFor="confirmPwd">Confirm New Password</label>
                <div className="input-with-icon">
                  <Lock size={18} className="input-icon" />
                  <input
                    id="confirmPwd"
                    type="password"
                    className="form-input"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder={user?.isGuest ? "Unavailable in Guest Mode" : "Re-enter new password"}
                    required={!user?.isGuest}
                    disabled={user?.isGuest}
                    style={user?.isGuest ? { opacity: 0.6, cursor: 'not-allowed' } : {}}
                  />
                </div>
              </div>
            </div>
            <div className="profile-section-actions">
              <button type="submit" className="btn-primary" disabled={passwordSaving || user?.isGuest} style={user?.isGuest ? { opacity: 0.5, cursor: 'not-allowed' } : {}}>
                {passwordSaving ? <Loader2 size={18} className="animate-spin" /> : <Shield size={18} />}
                <span>{passwordSaving ? 'Updating...' : 'Update Password'}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
