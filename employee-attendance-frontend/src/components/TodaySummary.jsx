// import { useEffect, useState } from "react";
// import "../styles/todaySummary.css";
// import { NavLink } from "react-router-dom";

// const apiUrl = import.meta.env.VITE_API_URL;

// const TodaySummary = () => {
//   const [loading, setLoading] = useState(true);
//   const [summary, setSummary] = useState(null);
//   const [error, setError] = useState("");

//   const fetchTodaySummary = async () => {
//     try {
//       const token = localStorage.getItem("token");

//       const res = await fetch(
//         `${apiUrl}api/attendance/today-summary`,
//         {
//           headers: {
//             Authorization: `Bearer ${token}`,
//           },
//         }
//       );

//       const data = await res.json();

//       if (!res.ok || data.status !== "success") {
//         throw new Error(data.message || "Failed to load today summary");
//       }

//       setSummary(data.data);
//     } catch (err) {
//       setError(err.message);
//     } finally {
//       setLoading(false);
//     }
//   };

//   useEffect(() => {
//     fetchTodaySummary();
//   }, []);

//   if (loading) return <p>Loading today summary...</p>;
//   if (error) return <p className="error">{error}</p>;

//   const { date, statistics, employees } = summary;

//   return (
//     <div className="today-summary">

//       {/* Statistics */}
//       {/* <div className="card">
//         <h3>Today's Summary</h3>
//         <p>Date: {new Date(date).toLocaleDateString()}</p>
//         <p>Total Employees: {statistics.totalEmployees}</p>
//         <p>Clocked In: {statistics.clockedIn}</p>
//         <p>Clocked Out: {statistics.clockedOut}</p>
//         <p>Not Clocked In: {statistics.notClockedIn}</p>
//         <p>Clock-in Rate: {statistics.clockInRate.toFixed(2)}%</p>
//       </div> */}

//       {/* Employee List */}
//       <div className="card">
//         <h3>Employee Attendance</h3>

//         {employees.map(emp => {
//           const attendance = emp.attendance;

//           return (
//             <div key={emp._id} className="employee-row">
//               <strong>{emp.fullName}</strong> ({emp.employeeId})<br />
//               {/* <span>{emp.department} — {emp.position}</span> */}

//               <div className="attendance-info">
//                 {attendance ? (
//                   <>
//                     <p>Status: <b>{attendance.attendanceStatus.replace('_', ' ')}</b></p>

//                     {/* <p>
//                       Clock In:
//                       {attendance.clockIn?.time
//                         ? ` ${new Date(attendance.clockIn.time).toLocaleTimeString()}`
//                         : " —"}
//                     </p> */}

//                     {/* <p>
//                       Clock Out:
//                       {attendance.clockOut?.time
//                         ? ` ${new Date(attendance.clockOut.time).toLocaleTimeString()}`
//                         : " —"}
//                     </p> */}

//                     {/* <p>Late: {attendance.isLate ? `Yes (${attendance.lateMinutes} min)` : "No"}</p> */}
//                     {/* <p>Early Leave: {attendance.isEarlyLeave ? `Yes (${attendance.earlyLeaveMinutes} min)` : "No"}</p> */}
//                   </>
//                 ) : (
//                   <p className="absent">Not Clocked In</p>
//                 )}
//                 <NavLink to={`/employees/${emp.employeeId}/location-history`}>
//                   📍 Location History
//                 </NavLink>
//               </div>

//               <hr />
//             </div>
//           );
//         })}
//       </div>

//     </div>
//   );
// };

// export default TodaySummary;


import { useEffect, useState } from "react";
import { NavLink } from "react-router-dom";
import "../styles/todaySummary.css";

const apiUrl = import.meta.env.VITE_API_URL;

const TodaySummary = () => {
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState("");

  const fetchTodaySummary = async () => {
    try {
      const token = localStorage.getItem("token");

      const res = await fetch(`${apiUrl}api/attendance/today-summary`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await res.json();

      // console.log("Today's Summary Data:", data)

      if (!res.ok || data.status !== "success") {
        throw new Error(data.message || "Failed to load today summary");
      }

      setSummary(data.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTodaySummary();
  }, []);

  if (loading) {
    return (
      <div className="loading-container">
        <div className="loading-content">
          <div className="spinner"></div>
          <p>Loading today's summary...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="loading-container">
        <div className="error-card">
          <div className="error-icon">⚠️</div>
          <p className="error-message">{error}</p>
        </div>
      </div>
    );
  }

  const { date, statistics, employees } = summary;

  const getStatusClass = (status) => {
    switch (status) {
      case 'present':
        return 'status-present';
      case 'late':
        return 'status-late';
      case 'half_day':
        return 'status-half-day';
      case 'absent':
        return 'status-absent';
      default:
        return 'status-default';
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'present':
        return '✓';
      case 'late':
        return '⏰';
      case 'half_day':
        return '◐';
      case 'absent':
        return '✗';
      default:
        return '•';
    }
  };

  return (
    <div className="today-summary-container">
      <div className="summary-wrapper">
        {/* Header Section */}
        <div className="summary-header">
          <div className="header-content">
            <div>
              <h1>Today's Attendance</h1>
              <p className="header-date">
                {new Date(date).toLocaleDateString('en-US', { 
                  weekday: 'long', 
                  year: 'numeric', 
                  month: 'long', 
                  day: 'numeric' 
                })}
              </p>
            </div>
            <div className="header-icon">📊</div>
          </div>
        </div>

        {/* Statistics Cards */}
        <div className="stats-grid">
          <div className="stat-card stat-total">
            <div className="stat-content">
              <div className="stat-info">
                <p className="stat-label">Total Employees</p>
                <p className="stat-value">{statistics.totalEmployees}</p>
              </div>
              <div className="stat-icon">👥</div>
            </div>
          </div>

          <div className="stat-card stat-clocked-in">
            <div className="stat-content">
              <div className="stat-info">
                <p className="stat-label">Clocked In</p>
                <p className="stat-value stat-value-green">{statistics.clockedIn}</p>
              </div>
              <div className="stat-icon">✓</div>
            </div>
          </div>

          <div className="stat-card stat-clocked-out">
            <div className="stat-content">
              <div className="stat-info">
                <p className="stat-label">Clocked Out</p>
                <p className="stat-value stat-value-purple">{statistics.clockedOut}</p>
              </div>
              <div className="stat-icon">→</div>
            </div>
          </div>

          <div className="stat-card stat-rate">
            <div className="stat-content">
              <div className="stat-info">
                <p className="stat-label">Attendance Rate</p>
                <p className="stat-value stat-value-indigo">
                  {statistics.clockInRate.toFixed(1)}%
                </p>
              </div>
              <div className="stat-icon">📈</div>
            </div>
          </div>
        </div>

        {/* Employee List */}
        <div className="employee-section">
          <h2>Employee Details</h2>
          
          <div style={{padding: "0", boxShadow:"none"}} className="employee-list">
            {employees.map((emp) => {
              const attendance = emp.attendance;
              const status = attendance?.attendanceStatus || 'absent';
              
              return (
                <div key={emp._id} className="employee-card">
                  <div className="employee-content">
                    {/* Employee Info */}
                    <div className="employee-info">
                      <div className="employee-avatar">
                        {emp.fullName.charAt(0)}
                      </div>
                      <div className="employee-details">
                        <h3>{emp.fullName}</h3>
                        <p>Employee ID: {emp.employeeId}</p>
                      </div>
                    </div>

                    {/* Status and Actions */}
                    <div className="employee-actions">
                      {attendance ? (
                        <div className={`status-badge ${getStatusClass(status)}`}>
                          <span className="status-icon">{getStatusIcon(status)}</span>
                          <span className="status-text">{status.replace('_', ' ')}</span>
                        </div>
                      ) : (
                        <div className="status-badge status-not-clocked">
                          <span className="status-icon">•</span>
                          <span className="status-text">Not Clocked In</span>
                        </div>
                      )}

                      <NavLink
                        to={`/employees/${emp.employeeId}/location-history`}
                        className="location-button"
                      >
                        <span>📍</span>
                        <span>Location</span>
                      </NavLink>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {employees.length === 0 && (
            <div className="empty-state">
              <div className="empty-icon">📋</div>
              <p>No employees found</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default TodaySummary;