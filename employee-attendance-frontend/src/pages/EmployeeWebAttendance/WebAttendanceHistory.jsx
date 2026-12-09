import React, { useState, useEffect } from "react";
import moment from "moment";
import "../../styles/webAttendanceHistory.css";
const API_URL = import.meta.env.VITE_API_URL;
const DEVICE_ID = "WEB_APP";

export default function HistoryScreen() {
  const [attendanceHistory, setAttendanceHistory] = useState([]);
  const [filteredHistory, setFilteredHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedFilter, setSelectedFilter] = useState("all");
  const [userData, setUserData] = useState(null);
  const [locationCache, setLocationCache] = useState({});
  const [stats, setStats] = useState({
    totalHours: 0,
    totalDays: 0,
    averageHours: 0,
  });

  useEffect(() => {
    loadUserData();
  }, []);

  useEffect(() => {
    if (userData) {
      fetchAttendanceHistory();
    }
  }, [userData]);

  useEffect(() => {
    applyFilter();
  }, [selectedFilter, attendanceHistory]);

  const loadUserData = async () => {
    const data = localStorage.getItem("userDataWattn");
    if (data) setUserData(JSON.parse(data));
  };

  const getAddressFromCoordinates = async (lat, lon) => {
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json`,
        {
          headers: {
            "User-Agent": "AttendanceApp/1.0 (jai.webshark@gmail.com)",
          },
        }
      );

      if (!response.ok) throw new Error("Failed to fetch address");
      const data = await response.json();
      return data.display_name || "Location not available";
    } catch (error) {
      console.error("Error fetching address:", error);
      return "Location not available";
    }
  };

  const fetchLocationForItem = async (item) => {
    const itemId = item._id;
    if (locationCache[itemId]) return;

    setLocationCache((prev) => ({
      ...prev,
      [itemId]: "Loading...",
    }));

    const coordinates = item.clockIn?.location?.coordinates;

    if (coordinates && coordinates.length === 2) {
      const [lon, lat] = coordinates;
      const address =
        item.clockIn?.address || (await getAddressFromCoordinates(lat, lon));

      setLocationCache((prev) => ({
        ...prev,
        [itemId]: address,
      }));
    } else {
      setLocationCache((prev) => ({
        ...prev,
        [itemId]: "Location not available",
      }));
    }
  };

  const fetchAttendanceHistory = async (showRefresh = false) => {
    showRefresh ? setRefreshing(true) : setLoading(true);

    try {
      const token = localStorage.getItem("token");
      if (!token) throw new Error("No authentication token found");

      const response = await fetch(`${API_URL}api/attendance/history`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          "x-device-id": DEVICE_ID,
        },
      });

      const result = await response.json();

      if (result.status === "success") {
        setAttendanceHistory(result.data.attendance);
        calculateStats(result.data.attendance);
        if (showRefresh) setLocationCache({});
      } else {
        alert(response.message || "Failed to fetch history");
      }
    } catch (error) {
      console.error("Error fetching history:", error);
      alert("Failed to load attendance history");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const calculateStats = (data) => {
    if (!data || data.length === 0) {
      setStats({ totalHours: 0, totalDays: 0, averageHours: 0 });
      return;
    }

    const completedShifts = data.filter(
      (record) => record.clockIn && record.clockOut
    );

    let totalMinutes = 0;
    completedShifts.forEach((record) => {
      const start = moment(record.clockIn?.time);
      const end = moment(record.clockOut?.time);
      const duration = moment.duration(end.diff(start));
      totalMinutes += duration.asMinutes();
    });

    const totalHours = totalMinutes / 60;
    const totalDays = completedShifts.length;
    const averageHours = totalDays > 0 ? totalHours / totalDays : 0;

    setStats({
      totalHours: parseFloat(totalHours.toFixed(1)),
      totalDays,
      averageHours: parseFloat(averageHours.toFixed(1)),
    });
  };

  const applyFilter = () => {
    if (!attendanceHistory.length) {
      setFilteredHistory([]);
      return;
    }

    let filtered = [...attendanceHistory];

    switch (selectedFilter) {
      case "today":
        filtered = filtered.filter((record) =>
          moment(record.clockIn.time).isSame(moment(), "day")
        );
        break;
      case "week":
        filtered = filtered.filter((record) =>
          moment(record.clockIn.time).isSame(moment(), "week")
        );
        break;
      case "month":
        filtered = filtered.filter((record) =>
          moment(record.clockIn.time).isSame(moment(), "month")
        );
        break;
      case "all":
      default:
        break;
    }

    setFilteredHistory(filtered);
  };

  const handleFilterPress = (filter) => {
    setSelectedFilter(filter);
  };

  const formatDuration = (startTime, endTime) => {
    if (!startTime || !endTime) return "N/A";

    const start = moment(startTime);
    const end = moment(endTime);
    const duration = moment.duration(end.diff(start));

    const hours = Math.floor(duration.asHours());
    const minutes = Math.floor(duration.asMinutes()) % 60;

    return `${hours}h ${minutes}m`;
  };

  const getStatusColor = (record) => {
    if (!record.clockOut?.time) return "#FF9800";
    const duration = moment.duration(
      moment(record.clockOut?.time).diff(moment(record.clockIn?.time))
    );
    const hours = duration.asHours();

    if (hours >= 8) return "#4CAF50";
    if (hours >= 4) return "#FFC107";
    return "#FF5722";
  };

  const renderFilterButtons = () => (
    <div className="filter-container">
      <div className="filter-content">
        {[
          { key: "today", label: "Today" },
          { key: "week", label: "This Week" },
          { key: "month", label: "This Month" },
          { key: "all", label: "All Time" },
        ].map((filter) => (
          <button
            key={filter.key}
            className={`filter-button ${
              selectedFilter === filter.key ? "active" : ""
            }`}
            onClick={() => handleFilterPress(filter.key)}
          >
            {filter.label}
          </button>
        ))}
      </div>
    </div>
  );

  const HistoryItem = ({ item }) => {
    useEffect(() => {
      if (!locationCache[item._id]) {
        fetchLocationForItem(item);
      }
    }, [item._id]);

    return (
      <div className="history-card">
        <div className="history-header">
          <div className="date-container">
            <div className="date-text">
              {moment(item.clockIn.time).format("MMM DD, YYYY")}
            </div>
            <div className="day-text">
              {moment(item.clockIn.time).format("dddd")}
            </div>
          </div>

          <div className="status-indicator">
            <div
              className="status-dot"
              style={{ backgroundColor: getStatusColor(item) }}
            />
            <span className="status-text">
              {item.clockOut?.time ? "Completed" : "In Progress"}
            </span>
          </div>
        </div>

        <div className="times-container">
          <div className="time-block">
            <span className="material-icons">login</span>
            <div className="time-details">
              <div className="time-label">Clock In</div>
              <div className="time-value">
                {moment(item.clockIn.time).format("hh:mm A")}
              </div>
            </div>
          </div>

          {item.clockOut?.time && (
            <>
              <div className="time-block">
                <span className="material-icons">logout</span>
                <div className="time-details">
                  <div className="time-label">Clock Out</div>
                  <div className="time-value">
                    {moment(item.clockOut.time).format("hh:mm A")}
                  </div>
                </div>
              </div>

              <div className="time-block duration-block">
                <span className="material-icons">access_time</span>
                <div className="time-details">
                  <div className="time-label">Duration</div>
                  <div className="duration-value">
                    {formatDuration(item.clockIn.time, item.clockOut.time)}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        {item.notes && (
          <div className="notes-container">
            <span className="material-icons">notes</span>
            <div className="notes-text">{item.notes}</div>
          </div>
        )}

        <div className="location-container">
          <span className="material-icons">location_on</span>
          <div className="location-text">
            {locationCache[item._id] || "Loading location..."}
          </div>
        </div>
      </div>
    );
  };

  if (loading) {
    return (
      <div className="center-container">
        <div className="spinner"></div>
        <div className="loading-text">Loading history...</div>
      </div>
    );
  }

  return (
    <div className="history-page">
      <button
        onClick={() => (window.location.href = "/web-attendance")}
        className="back-button"
      >
        <span className="material-icons">keyboard_backspace</span>
        <span className="back-text">Back to Dashboard</span>
      </button>

      <div className="header">
        <div>
          <h1 className="header-title">Daily Attendance Report</h1>
          <p className="header-subtitle">
            View and refresh your attendance records
          </p>
        </div>
        <button
          className="refresh-button"
          onClick={() => fetchAttendanceHistory()}
          disabled={refreshing}
        >
          <span
            className={`material-icons ${refreshing ? "refreshing" : ""}`}
          >
            refresh
          </span>
        </button>
      </div>

      {renderFilterButtons()}

      <div className="history-list">
        <div className="history-list-content">
          {filteredHistory.length > 0 ? (
            filteredHistory.map((item, index) => (
              <HistoryItem key={item._id || index} item={item} />
            ))
          ) : (
            <div className="empty-container">
              <span className="material-icons empty-icon">history</span>
              <div className="empty-text">No attendance records found</div>
              <div className="empty-subtext">
                {selectedFilter === "today"
                  ? "No attendance marked today"
                  : "No records for this period"}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
