import React, { useState, useEffect } from 'react';
import '../../styles/webProfile.css';

const API_URL = import.meta.env.VITE_API_URL;
const DEVICE_ID = 'WEB_APP';

const WebProfile = () => {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const getInitials = (name) => {
    if (!name) return 'JD';
    return name.split(' ').map(n => n[0]).join('').toUpperCase();
  };

  const fetchProfile = async () => {
    setLoading(true);
    setError(null);

    try {
      const token = localStorage.getItem('token');
      if (!token) throw new Error('No authentication token found');

      const response = await fetch(`${API_URL}api/employee/profile`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
          'x-device-id': DEVICE_ID,
        },
      });

      const data = await response.json();
      if (data.status !== 'success') {
        throw new Error(data.message || 'Failed to load profile');
      }

      setProfile(data.data.profile);
    } catch (err) {
      console.error('Profile fetch error:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    setIsLoggingOut(true);
    setTimeout(() => {
      localStorage.removeItem('token');
      localStorage.removeItem('userData');
      window.location.href = '/web-attendance-login';
    }, 500);
  };

  const handleViewHelp = () => {
    window.alert(
      'Help & Support\n' +
      'For assistance:\n' +
      '1. Contact your manager\n' +
      '2. Email: accounts@wattnengineering.com\n' +
      '3. Phone: 7996712058'
    );
  };

  useEffect(() => {
    fetchProfile();
  }, []);

  if (loading) {
    return (
      <div className="profile-container">
        <div className="loading-container">
          <div className="spinner"></div>
          <p>Loading profile...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="profile-container">
        <div className="error-container">
          <div className="error-icon">⚠️</div>
          <h2>Unable to Load Profile</h2>
          <p>{error}</p>
          <button onClick={fetchProfile} className="retry-button">
            Retry
          </button>
          <button onClick={() => window.location.href = '/web-attendance'} className="back-to-home-button">
            <span className="material-icons">keyboard_backspace</span>
            Back to Home
          </button>
          <button onClick={handleLogout} className="logout-button">
            <span className="material-icons">logout</span>
            Logout
          </button>
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="profile-container">
        <div className="error-container">
          <p>No profile data available</p>
          <button onClick={fetchProfile} className="retry-button">
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="profile-container profile-wrapper">
      {/* Back Button */}
      <div className="back-button-container">
        <button
          onClick={() => window.location.href = '/web-attendance'}
          className="back-button"
        >
          <span className="material-icons">keyboard_backspace</span>
          <span className="back-button-text">Back to Dashboard</span>
        </button>
      </div>

      {/* Profile Header */}
      <div className="profile-header">
        <div className="profile-image-container">
          {profile.profileImage ? (
            <img
              src={profile.profileImage}
              alt={`${profile.name}'s profile`}
              className="profile-image"
            />
          ) : (
            <div className="profile-image-placeholder">
              <span className="profile-initials">{getInitials(profile.name)}</span>
            </div>
          )}
        </div>

        <h1 className="profile-name">{profile.name}</h1>
        <p className="profile-role">{profile.position}</p>
        <p className="profile-department">{profile.department} Department</p>
      </div>

      {/* Employee Info */}
      <div className="info-section">
        <h2 className="section-title">Employee Information</h2>

        <div className="info-row">
          <div className="info-content">
            <span className="info-label">Employee ID</span>
            <p className="info-value">{profile.employeeId}</p>
          </div>
        </div>

        <div className="info-row">
          <div className="info-content">
            <span className="info-label">Email</span>
            <p className="info-value">{profile.email}</p>
          </div>
        </div>

        <div className="info-row">
          <div className="info-content">
            <span className="info-label">Position</span>
            <p className="info-value">{profile.position}</p>
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="actions-section">
        <button onClick={handleViewHelp} className="action-button">
          <span className="material-icons">help</span>
          <span className="action-button-text">Help & Support</span>
        </button>

        <button
          onClick={() => window.location.href = '/web-attendance-history'}
          className="action-button"
        >
          <span className="material-icons">history</span>
          <span className="action-button-text">Attendance History</span>
        </button>
      </div>

      {/* Logout */}
      <button
        onClick={handleLogout}
        className={`logout-button ${isLoggingOut ? 'logout-button-disabled' : ''}`}
        disabled={isLoggingOut}
      >
        {isLoggingOut ? 'Logging out...' : 'Logout'}
      </button>

      {/* App Info */}
      <div className="app-info">
        <p className="app-info-text">Attendance Tracker v1.0.2</p>
        <p className="app-info-subtext">© 2025 Wattn Engineering</p>
      </div>
    </div>
  );
};

export default WebProfile;
