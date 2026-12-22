import { useEffect, useState } from "react";
import { fetchAttendanceReport } from "../services/reportService";
import "../styles/attendance.css";
import { formatDateDDMMYY } from "../utils/dateUtils";
import {updateAddress} from "../services/attendanceService";

const AttendanceReport = () => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [summary, setSummary] = useState(null);
  const [attendance, setAttendance] = useState([]);
  const [filters, setFilters] = useState({
    search: "",
    statusFilter: "all"
  });

  useEffect(() => {
    const loadReport = async () => {
      try {
        const res = await fetchAttendanceReport();

        const attendance = res.data.attendance || [];

        const sortedAttendance = attendance.sort(
          (a, b) => new Date(b?.clockIn?.time) - new Date(a?.clockIn?.time)
        );

        setSummary(res.data.summary);
        setAttendance(sortedAttendance);
      } catch (err) {
        setError("Unable to load attendance report");
      } finally {
        setLoading(false);
      }
    };

    loadReport();
  }, []);

  const truncateWords = (text, wordLimit = 3) => {
    if (!text) return "-";
    const words = text.split(" ");
    return words.length > wordLimit
      ? words.slice(0, wordLimit).join(" ") + "..."
      : text;
  };

  const openInMaps = (lat, lng) => {
    if (!lat || !lng) return;
    const url = `https://www.google.com/maps/place/${lat},${lng}`;
    window.open(url, "_blank");
  };

const handleSyncAddress = async (attendanceId,lat, lng) => {
  if (lat == null || lng == null) return;

  const address = await getAddressFromCoordinates(lat, lng);

  const result = await updateAddress(attendanceId, address);

  alert('Address Synced: ' + address);
  if (result?.success) {
    setAttendance((prev) =>
      prev.map((item) =>
        item._id === attendanceId
          ? {...item, clockIn: { ...item.clockIn, address } }
          : item
      )
    );
  } else {
    alert(result?.message || "Failed to sync address");
  }
};

const getAddressFromCoordinates = async (lat, lng) => {
  try {

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);

    const response = await fetch(
      `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json`,
      {
        headers: {
          Accept: 'application/json',
        },
        signal: controller.signal,
      }
    );

    clearTimeout(timeout);

    if (!response.ok) {
      alert("Failed to get address from coordinates, Please try again later.");
      return;
    }

    const data = await response.json();

    return data.display_name || `Lat: ${lat.toFixed(4)}, Lon: ${lng.toFixed(4)}`;
  } catch (error) {
    alert("Error getting address, Please try again later.");
    return;
  }
};


  const filteredAttendance = attendance.filter(item => {
    const matchesSearch = item.employeeId.toLowerCase().includes(filters.search.toLowerCase());
    const matchesStatus = filters.statusFilter === "all" || 
      (filters.statusFilter === "late" && item.isLate) ||
      (filters.statusFilter === "early" && item.isEarlyLeave) ||
      (filters.statusFilter === "ontime" && !item.isLate && !item.isEarlyLeave);
    
    return matchesSearch && matchesStatus;
  });

  if (loading) {
    return (
      <div className="report-loading-container">
        <div className="report-loading-content">
          <div className="report-spinner"></div>
          <p>Loading attendance report...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="report-loading-container">
        <div className="report-error-card">
          <div className="report-error-icon">⚠️</div>
          <p className="report-error-message">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="attendance-report-container">
      <div className="report-wrapper">
        {/* Header */}
        <div className="report-header">
          <div className="report-header-content">
            <div>
              <h1>Attendance Report</h1>
              <p className="report-subtitle">Comprehensive attendance tracking and analysis</p>
            </div>
            <div className="report-header-icon">📊</div>
          </div>
        </div>

        {/* Summary Cards */}
        {/* {summary && (
          <div className="report-summary-grid">
            <div className="report-summary-card card-total">
              <div className="summary-icon">📋</div>
              <div className="summary-info">
                <p className="summary-label">Total Records</p>
                <p className="summary-value">{summary.totalRecords}</p>
              </div>
            </div>

            <div className="report-summary-card card-hours">
              <div className="summary-icon">⏱️</div>
              <div className="summary-info">
                <p className="summary-label">Total Hours</p>
                <p className="summary-value">{summary.totalHours.toFixed(1)}</p>
              </div>
            </div>

            <div className="report-summary-card card-avg">
              <div className="summary-icon">📈</div>
              <div className="summary-info">
                <p className="summary-label">Avg Hours</p>
                <p className="summary-value">{summary.averageHours.toFixed(1)}</p>
              </div>
            </div>

            <div className="report-summary-card card-late">
              <div className="summary-icon">⏰</div>
              <div className="summary-info">
                <p className="summary-label">Late Count</p>
                <p className="summary-value">{summary.lateCount}</p>
              </div>
            </div>

            <div className="report-summary-card card-early">
              <div className="summary-icon">🚪</div>
              <div className="summary-info">
                <p className="summary-label">Early Leave</p>
                <p className="summary-value">{summary.earlyLeaveCount}</p>
              </div>
            </div>

            <div className="report-summary-card card-overtime">
              <div className="summary-icon">⚡</div>
              <div className="summary-info">
                <p className="summary-label">Overtime</p>
                <p className="summary-value">{summary.overtimeHours}</p>
              </div>
            </div>
          </div>
        )} */}

        {/* Filters */}
        <div className="report-filters">
          <div className="filter-group">
            <input
              type="text"
              placeholder="Search by Employee ID..."
              className="filter-search"
              value={filters.search}
              onChange={(e) => setFilters({...filters, search: e.target.value})}
            />
          </div>
          {/* <div className="filter-group">
            <select
              className="filter-select"
              value={filters.statusFilter}
              onChange={(e) => setFilters({...filters, statusFilter: e.target.value})}
            >
              <option value="all">All Status</option>
              <option value="ontime">On Time</option>
              <option value="late">Late</option>
              <option value="early">Early Leave</option>
            </select>
          </div> */}
        </div>

        {/* Table */}
        <div className="report-table-container">
          <div className="table-scroll">
            <table className="report-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>ID</th>
                  <th>Name</th>
                  <th>Clock In</th>
                  <th>Clock Out</th>
                  <th>Net Hours</th>
                  <th>Status</th>
                  <th>Note</th>
                  <th>In Location</th>
                  <th>Out Location</th>
                </tr>
              </thead>
              <tbody>
                {filteredAttendance.length === 0 ? (
                  <tr>
                    <td colSpan="10" className="empty-row">
                      <div className="empty-state-table">
                        <div className="empty-icon-table">📭</div>
                        <p>No attendance records found</p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredAttendance.map((item) => (
                    <tr key={item._id}>
                      <td className="date-cell">
                        <span className="date-badge">{formatDateDDMMYY(item.date)}</span>
                      </td>
                      <td style={{paddingInline:"0"}} className="emp-id-cell">
                        <span className="employee-id-badge">{item.employeeId}</span>
                      </td>
                      <td>
                        <span style={{width:"155px"}} className="employee-id-badge">{item.employeeName}</span>
                      </td>
                      <td className="time-cell">
                        {item.clockIn?.time
                          ? new Date(item.clockIn.time).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit'
                            })
                          : "-"}
                      </td>
                      <td className="time-cell">
                        {item.clockOut?.time
                          ? new Date(item.clockOut.time).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit'
                            })
                          : "-"}
                      </td>
                      <td className="hours-cell">
                        <span className="hours-badge">{item.netHours.toFixed(1)}h</span>
                      </td>
                      <td>
                        <div className="status-cell">
                          {item.isLate && (
                            <span className="status-tag tag-late">
                              Late {(item.lateMinutes / 60).toFixed(1)}h
                            </span>
                          )}
                          {item.isEarlyLeave && (
                            <span className="status-tag tag-early">
                              {/* Early {item.earlyLeaveMinutes}m */}
                              Early {(item.earlyLeaveMinutes / 60).toFixed(1)}h
                            </span>
                          )}
                          {!item.isLate && !item.isEarlyLeave && (
                            <span className="status-tag tag-ontime">On Time</span>
                          )}
                        </div>
                      </td>
                      <td className="note-cell">
                        {item?.notes ? (
                          <span className="note-text">{item.notes}</span>
                        ) : (
                          <span className="note-empty">-</span>
                        )}
                      </td>
                      <td>
                        <button
                          type="button"
                          className="location-btn"
                          onClick={() =>
                            openInMaps(
                              item?.clockIn?.location?.coordinates?.[1],
                              item?.clockIn?.location?.coordinates?.[0]
                            )
                          }
                          disabled={!item?.clockIn?.location}
                        >
                          <span className="location-icon">📍</span>
                          <span className="location-text">
                            {truncateWords(item?.clockIn?.address)}
                          </span>
                          {item?.clockIn?.address && (
                            <span className="location-tooltip-text">
                              {item?.clockIn?.address}
                            </span>
                          )}
                        </button>
                        {
                          !item?.clockIn?.address && (
                            <button
                              type="button"
                              className="sync-btn"
                              style={{padding: "10px", marginLeft: "5px"}}
                              onClick={() => handleSyncAddress(item?._id, item?.clockIn?.location?.coordinates?.[1], item?.clockIn?.location?.coordinates?.[0])}
                            >
                              <span className="sync-icon">🔄</span>
                            </button>
                          )
                        }
                      </td>
                      <td>
                        <button
                          type="button"
                          className="location-btn"
                          onClick={() =>
                            openInMaps(
                              item?.clockOut?.location?.coordinates?.[1],
                              item?.clockOut?.location?.coordinates?.[0]
                            )
                          }
                          disabled={!item?.clockOut?.location}
                        >
                          <span className="location-icon">📍</span>
                          <span className="location-text">
                            {truncateWords(item?.clockOut?.address)}
                          </span>
                          {item?.clockOut?.address && (
                            <span className="location-tooltip-text">
                              {item?.clockOut?.address}
                            </span>
                          )}
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Footer */}
        <div className="report-footer">
          <p>Showing {filteredAttendance.length} of {attendance.length} records</p>
        </div>
      </div>
    </div>
  );
};

export default AttendanceReport;
