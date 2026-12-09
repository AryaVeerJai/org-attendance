// import React, { useState, useEffect } from 'react';

// const API_URL = import.meta.env.VITE_API_URL;
// const DEVICE_ID = 'WEB_APP';

// const WebProfile = () => {
//   const [profile, setProfile] = useState(null);
//   const [loading, setLoading] = useState(true);
//   const [error, setError] = useState(null);
//   const [isLoggingOut, setIsLoggingOut] = useState(false);

//   // Get initials from name
//   const getInitials = (name) => {
//     if (!name) return 'JD';
//     return name.split(' ').map(n => n[0]).join('').toUpperCase();
//   };

//   // Fetch user profile
//   const fetchProfile = async () => {
//     setLoading(true);
//     setError(null);
    
//     try {
//       const token = localStorage.getItem('token');
      
//       if (!token) {
//         throw new Error('No authentication token found');
//       }

//       const response = await fetch(`${API_URL}api/employee/profile`, {
//         method: 'GET',
//         headers: {
//           'Authorization': `Bearer ${token}`,
//           'x-device-id': DEVICE_ID,
//         },
//       });

//       const data = await response.json();

//       if (data.status !== 'success') {
//         throw new Error(data.message || 'Failed to load profile');
//       }

//       setProfile(data.data.profile);
//     } catch (err) {
//       console.error('Profile fetch error:', err);
//       setError(err.message);
//     } finally {
//       setLoading(false);
//     }
//   };

//   // Handle logout
//   const handleLogout = () => {
//     setIsLoggingOut(true);
    
//     setTimeout(() => {
//       localStorage.removeItem('token');
//       localStorage.removeItem('userDataWattn');
//       window.location.href = '/web-attendance-login';
//     }, 500);
//   };

//   // Handle back navigation
//   const handleBackToDashboard = () => {
//     window.location.href = '/web-attendance';
//   };

//   useEffect(() => {
//     fetchProfile();
//   }, []);

// const handleViewHelp = () => {
//   window.alert(
//     'Help & Support\n' +
//     'For assistance:\n' +
//     '1. Contact your manager\n' +
//     '2. Email: accounts@wattnengineering.com\n' +
//     '3. Phone: 7996712058'
//   );
// };

//   // Loading state
//   if (loading) {
//     return (
//       <div className="profile-container">
//         <div className="loading-container">
//           <div className="spinner"></div>
//           <p>Loading profile...</p>
//         </div>
//         <style jsx>{styles}</style>
//       </div>
//     );
//   }

//   // Error state
//   if (error) {
//     return (
//       <div className="profile-container">
//         <div className="error-container">
//           <div className="error-icon">⚠️</div>
//           <h2>Unable to Load Profile</h2>
//           <p>{error}</p>
//           <button onClick={fetchProfile} className="retry-button">
//             Retry
//           </button>
//         </div>
//         <style jsx>{styles}</style>
//       </div>
//     );
//   }

//   // No profile data
//   if (!profile) {
//     return (
//       <div className="profile-container">
//         <div className="error-container">
//           <p>No profile data available</p>
//           <button onClick={fetchProfile} className="retry-button">
//             Retry
//           </button>
//         </div>
//         <style jsx>{styles}</style>
//       </div>
//     );
//   }

//   return (
//     <div className="profile-container" style={{maxWidth: '450px', margin: 'auto'}}>
//       {/* Back Button */}
//       <div>
//         <button
//           onClick={() => window.location.href = '/web-attendance'}
//           className="back-button"
//           style={{
//             color: "black",
//             backgroundColor: 'transparent',
//             width: '100%',
//             display: 'flex',
//             alignItems: 'center',
//             textAlign: 'left',
//             padding: '12px 12px'
//           }}
//         >
//           <span className="material-icons">keyboard_backspace</span>
//           <span style={{ marginLeft: 8 }}>Back to Dashboard</span>
//         </button>
//       </div>

//       {/* Profile Header */}
//       <div className="profile-header">
//         <div className="profile-image-container">
//           {profile.profileImage ? (
//             <img 
//               src={profile.profileImage} 
//               alt={`${profile.name}'s profile`}
//               className="profile-image" 
//             />
//           ) : (
//             <div className="profile-image-placeholder">
//               <span className="profile-initials">{getInitials(profile.name)}</span>
//             </div>
//           )}
//         </div>
//         <h1 className="profile-name">{profile.name}</h1>
//         <p className="profile-role">{profile.position}</p>
//         <p className="profile-department">{profile.department} Department</p>
//       </div>

//       {/* Employee Information Section */}
//       <div className="info-section">
//         <h2 className="section-title">Employee Information</h2>
        
//         <div className="info-row">
//           <div className="info-content">
//             <span className="info-label">Employee ID</span>
//             <p className="info-value">{profile.employeeId}</p>
//           </div>
//         </div>

//         <div className="info-row">
//           <div className="info-content">
//             <span className="info-label">Email</span>
//             <p className="info-value">{profile.email}</p>
//           </div>
//         </div>

//         <div className="info-row">
//           <div className="info-content">
//             <span className="info-label">Position</span>
//             <p className="info-value">{profile.position}</p>
//           </div>
//         </div>
//       </div>

//       {/* Actions Section */}
//       <div className="actions-section">
//         <button onClick={handleViewHelp} style={{borderRadius: "0"}} className="action-button">
//           <span className="material-icons">help</span>
//           <span style={{marginLeft: 8}} className="action-button-text">Help & Support</span>
//         </button>

//         <button onClick={() => window.location.href = '/web-attendance-history'} style={{ borderRadius: "0"}} className="action-button">
//           <span className="material-icons">history</span>
//           <span style={{marginLeft: 8}} className="action-button-text">Attendance History</span>
//         </button>
//       </div>

//       {/* Logout Button */}
//       <button 
//         onClick={handleLogout}
//         className={`logout-button ${isLoggingOut ? 'logout-button-disabled' : ''}`}
//         disabled={isLoggingOut}
//       >
//         <span className="logout-button-text">
//           {isLoggingOut ? 'Logging out...' : 'Logout'}
//         </span>
//       </button>

//       {/* App Information */}
//       <div className="app-info">
//         <p className="app-info-text">Attendance Tracker v1.0.0</p>
//         <p className="app-info-subtext">© 2025 Wattn Engineering</p>
//       </div>

//       <style jsx>{styles}</style>
//     </div>
//   );
// };

// // Extracted styles for better organization
// const styles = `
//   .profile-container {
//     min-height: 100vh;
//     background-color: #f5f5f5;
//     font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
//   }

//   /* Back Button */
//   .back-button-container {
//     padding: 16px;
//   }

//   .back-button {
//     background-color: transparent;
//     border: none;
//     cursor: pointer;
//     font-size: 16px;
//     color: #007AFF;
//     padding: 8px 0;
//     width: 100%;
//     text-align: left;
//   }

//   .back-button:hover {
//     text-decoration: underline;
//   }

//   /* Loading & Error States */
//   .loading-container,
//   .error-container {
//     display: flex;
//     flex-direction: column;
//     align-items: center;
//     justify-content: center;
//     min-height: 60vh;
//     padding: 20px;
//     text-align: center;
//   }

//   .spinner {
//     width: 50px;
//     height: 50px;
//     border: 4px solid #f3f3f3;
//     border-top: 4px solid #007AFF;
//     border-radius: 50%;
//     animation: spin 1s linear infinite;
//     margin-bottom: 20px;
//   }

//   @keyframes spin {
//     0% { transform: rotate(0deg); }
//     100% { transform: rotate(360deg); }
//   }

//   .error-icon {
//     font-size: 64px;
//     margin-bottom: 20px;
//   }

//   .error-container h2 {
//     color: #2c3e50;
//     margin-bottom: 12px;
//   }

//   .error-container p {
//     color: #7f8c8d;
//     margin-bottom: 24px;
//   }

//   .retry-button {
//     padding: 12px 32px;
//     background-color: #007AFF;
//     color: white;
//     border: none;
//     border-radius: 8px;
//     font-size: 16px;
//     font-weight: 600;
//     cursor: pointer;
//     transition: background-color 0.2s;
//   }

//   .retry-button:hover {
//     background-color: #0056CC;
//   }

//   /* Profile Header */
//   .profile-header {
//     background: linear-gradient(135deg, #007AFF, #0056CC);
//     padding: 25px 25px 40px;
//     text-align: center;
//     color: white;
//     border-bottom-left-radius: 20px;
//     border-bottom-right-radius: 20px;
//     box-shadow: 0 4px 12px rgba(0, 122, 255, 0.2);
//   }

//   .profile-image-container {
//     margin-bottom: 20px;
//   }

//   .profile-image {
//     width: 100px;
//     height: 100px;
//     border-radius: 50%;
//     border: 4px solid white;
//     object-fit: cover;
//   }

//   .profile-image-placeholder {
//     width: 100px;
//     height: 100px;
//     border-radius: 50%;
//     background-color: white;
//     display: flex;
//     align-items: center;
//     justify-content: center;
//     margin: 0 auto;
//     border: 4px solid white;
//   }

//   .profile-initials {
//     font-size: 32px;
//     font-weight: bold;
//     color: #007AFF;
//   }

//   .profile-name {
//     font-size: 26px;
//     font-weight: 700;
//     margin: 0 0 8px 0;
//     letter-spacing: 0.5px;
//   }

//   .profile-role {
//     font-size: 17px;
//     opacity: 0.95;
//     margin: 0 0 6px 0;
//     font-weight: 500;
//   }

//   .profile-department {
//     font-size: 15px;
//     opacity: 0.85;
//     margin: 0;
//     font-weight: 400;
//   }

//   /* Info Section */
//   .info-section {
//     background: white;
//     margin: 20px 16px;
//     padding: 24px;
//     border-radius: 16px;
//     box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
//   }

//   .section-title {
//     font-size: 19px;
//     font-weight: 600;
//     color: #2c3e50;
//     margin: 0 0 20px 0;
//     padding-bottom: 14px;
//     border-bottom: 2px solid #f0f0f0;
//   }

//   .info-row {
//     display: flex;
//     align-items: center;
//     margin-bottom: 22px;
//   }

//   .info-row:last-child {
//     margin-bottom: 0;
//   }

//   .info-content {
//     flex: 1;
//   }

//   .info-label {
//     display: block;
//     font-size: 13px;
//     color: #7f8c8d;
//     margin-bottom: 4px;
//     font-weight: 500;
//     text-transform: uppercase;
//     letter-spacing: 0.3px;
//   }

//   .info-value {
//     font-size: 17px;
//     color: #2c3e50;
//     font-weight: 500;
//     margin: 0;
//   }

//   /* Actions Section */
//   .actions-section {
//     background: white;
//     margin: 20px 16px;
//     border-radius: 16px;
//     overflow: hidden;
//     box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
//   }

//   .action-button {
//     display: flex;
//     align-items: center;
//     width: 100%;
//     padding: 20px 24px;
//     background: none;
//     border: none;
//     border-bottom: 1px solid #f5f5f5;
//     cursor: pointer;
//     transition: background-color 0.2s;
//     text-align: left;
//   }

//   .action-button:hover {
//     background-color: #f9f9f9;
//   }

//   .action-button:last-child {
//     border-bottom: none;
//   }

//   .action-button-text {
//     flex: 1;
//     font-size: 16px;
//     color: #2c3e50;
//     font-weight: 500;
//   }

//   /* Logout Button */
//   .logout-button {
//     display: flex;
//     align-items: center;
//     justify-content: center;
//     width: calc(100% - 32px);
//     margin: 20px 16px;
//     padding: 18px;
//     background: linear-gradient(to right, #FF3B30, #FF6B6B);
//     border: none;
//     border-radius: 14px;
//     color: white;
//     font-size: 17px;
//     font-weight: 600;
//     cursor: pointer;
//     transition: all 0.3s;
//     box-shadow: 0 4px 12px rgba(255, 59, 48, 0.3);
//   }

//   .logout-button:hover:not(:disabled) {
//     transform: translateY(-2px);
//     box-shadow: 0 6px 16px rgba(255, 59, 48, 0.4);
//   }

//   .logout-button-disabled {
//     background: #ccc;
//     cursor: not-allowed;
//     box-shadow: none;
//   }

//   /* App Info */
//   .app-info {
//     text-align: center;
//     padding: 30px 20px 40px;
//     color: #95a5a6;
//   }

//   .app-info-text {
//     font-size: 14px;
//     margin: 0 0 8px 0;
//     font-weight: 500;
//   }

//   .app-info-subtext {
//     font-size: 12px;
//     margin: 0;
//     opacity: 0.8;
//   }

//   /* Responsive Design */
//   @media (max-width: 480px) {
//     .profile-name {
//       font-size: 22px;
//     }
    
//     .profile-role {
//       font-size: 15px;
//     }
    
//     .info-section,
//     .actions-section {
//       margin: 15px 12px;
//       padding: 20px;
//     }
    
//     .logout-button {
//       margin: 15px 12px;
//       padding: 16px;
//     }
//   }
// `;

// export default WebProfile;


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
      localStorage.removeItem('userDataWattn');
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
