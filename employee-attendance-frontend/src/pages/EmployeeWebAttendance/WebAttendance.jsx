import { useEffect, useState } from "react";
import "../../styles/webAttendance.css";
import { NavLink } from "react-router-dom";
import { markAttendance, getCurrentStatus } from "../../services/attendanceService";
import moment from "moment";
import LeaveCOSection from "./LeaveCOSection";

const apiUrl = import.meta.env.VITE_API_URL;

const WebAttendance = () => {
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState(null); // single source of truth
  const [error, setError] = useState("");
  const [location, setLocation] = useState({ latitude: null, longitude: null });
  const [formattedAddress, setFormattedAddress] = useState("");
  const [locationError, setLocationError] = useState("");
  const [clockOutNote, setClockOutNote] = useState("");

  const userData = JSON.parse(localStorage.getItem("userDataWattn"));

  /* ---------------- Status ---------------- */

  const refreshStatus = async () => {
    try {
      const data = await getCurrentStatus();
      setStatus(data);
    } catch (err) {
      console.error("Status fetch error:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshStatus();
  }, []);

  /* ---------------- Location ---------------- */

  useEffect(() => {
    if (!navigator.geolocation) {
      setLocationError("Geolocation not supported");
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocation({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        });
      },
      (err) => {
        switch (err.code) {
          case err.PERMISSION_DENIED:
            setLocationError("Location permission denied");
            break;
          case err.TIMEOUT:
            setLocationError("Location request timed out");
            break;
          default:
            setLocationError("Unable to fetch location");
        }
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }, []);

  /* ---------------- Helpers ---------------- */

  const getAddressFromCoordinates = async (lat, lon) => {
    const fallback = `Lat: ${lat.toFixed(4)}, Lon: ${lon.toFixed(4)}`;

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000);

      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json`,
        { signal: controller.signal }
      );

      clearTimeout(timeoutId);

      if (!res.ok) return fallback;
      const data = await res.json();
      return data.display_name || fallback;
    } catch {
      return fallback;
    }
  };

  /* ---------------- Clock In ---------------- */

  const handleClockIn = async () => {
    if (isOnLeave) {
      alert(`You are on approved ${leaveLabel} today.`);
      return;
    }

    if (!window.confirm("Are you sure you want to clock in?")) return;

    if (location.latitude == null || location.longitude == null) {
      alert("Unable to get your location. Please try again.");
      return;
    }

    setLoading(true);
    try {
      const address = await getAddressFromCoordinates(
        location.latitude,
        location.longitude
      );

      const result = await markAttendance({
        type: "clock_in",
        latitude: location.latitude,
        longitude: location.longitude,
        timestamp: new Date().toISOString(),
        address,
        accuracy: 100,
        deviceId: "WEB_APP",
        batteryLevel: "",
        batteryState: "",
        notes: "Clocking in via web app",
      });

      if (result?.status === "success" || result?.status === "already_clocked_in") {
        setFormattedAddress(address);
        await refreshStatus();
        alert("Clock in successful!");
      } else {
        alert(result?.message || "Failed to clock in");
      }
    } catch (err) {
      console.error("Clock in error:", err);
      alert("Network error. Attendance saved offline.");
    } finally {
      setLoading(false);
    }
  };

  /* ---------------- Clock Out ---------------- */

  const handleClockOut = async () => {
    if (!clockOutNote) {
      alert("Clock out note required!");
      return;
    }

    if (!window.confirm("Are you sure you want to clock out?")) return;

    if (location.latitude == null || location.longitude == null) {
      alert("Unable to get your location. Please try again.");
      return;
    }

    setLoading(true);
    try {
      const address =
        formattedAddress ||
        (await getAddressFromCoordinates(location.latitude, location.longitude));

      const result = await markAttendance({
        type: "clock_out",
        latitude: location.latitude,
        longitude: location.longitude,
        timestamp: new Date().toISOString(),
        address,
        deviceId: "WEB_APP",
        batteryLevel: "",
        batteryState: "",
        notes: clockOutNote,
      });

      if (result?.success || result?.status === "success") {
        setClockOutNote("");
        await refreshStatus();
        alert("Clock out successful!");
      } else if (result?.status === "not_clocked_in") {
        alert("You are not clocked in today.");
      } else {
        alert(result?.message || "Failed to clock out");
      }
    } catch (err) {
      console.error("Clock out error:", err);
      alert("Network error. Attendance saved offline.");
    } finally {
      setLoading(false);
    }
  };

  /* ---------------- Derived State ---------------- */

  const isClockedIn = status?.isClockedIn;
  const isClockedOut = status?.isClockedOut;
  const record = status?.currentRecord;

  // Assumed backend fields on getCurrentStatus():
  //   isOnLeave: boolean, leaveType: "Casual Leave" | "Sick Leave" | "C/O" ...
  const isOnLeave = !!status?.isOnLeave && !isClockedIn && !isClockedOut;
  const leaveLabel = status?.leaveType || "leave";

  const clockInTime = record?.clockIn?.time
    ? moment(record.clockIn.time).format("hh:mm A")
    : "Not available";

  const clockOutTime = record?.clockOut?.time
    ? moment(record.clockOut.time).format("hh:mm A")
    : "Not available";

  /* ---------------- UI ---------------- */

  if (error) return <p className="error">{error}</p>;

  return (
    <div style={{paddingBottom: "10px"}} className="wa-page">
      <h4 className="wa-title">Wattn Attendance Tracking</h4>

      <div className="wa-header">
        <p className="wa-welcome">
          Welcome, {userData?.fullName || "Employee"}
        </p>
        <p className="wa-status">
          Status: {isOnLeave ? `On ${leaveLabel}` : isClockedIn ? "On Duty" : "Off Duty"}
        </p>
      </div>

      <div className="wa-location">
        <div>📍</div>
        <div>
          <p>Latitude : {location.latitude ?? "--"}° N</p>
          <p>Longitude : {location.longitude ?? "--"}° E</p>
        </div>
      </div>

      <div className="wa-section">
        {isOnLeave && (
          <div className="wa-card">
            <h5>🌴 You are on {leaveLabel} today</h5>
            <p>Clock in is disabled for approved leave / C/O days.</p>
          </div>
        )}

        {(isClockedIn || isClockedOut) && (
          <div className="wa-card">
            <div className="wa-card-header">
              <h5>Current Shift</h5>
              <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
                <div style={{marginInline: "3px"}}> ⏱︎ </div>
                <div>
                  <p>Clock in: {clockInTime}</p>
                  {isClockedOut && <p>⏱︎ Clock out: {clockOutTime}</p>}
                </div>
              </div>
            </div>
            <div className="wa-card-location">
              <div>📍</div>
              <p>{record?.clockIn?.address || "Address not available"}</p>
            </div>
          </div>
        )}

        <div className="wa-actions">
          {isClockedIn && (
            <div style={{marginBottom: "0"}} className="wa-card">
              <h4>Clock Out Note</h4>
              <textarea
                value={clockOutNote}
                onChange={(e) => setClockOutNote(e.target.value)}
                placeholder="Enter clock-out note..."
              />
            </div>
          )}

          {
            location?.latitude && location.longitude && !isOnLeave && (
            <div className="wa-clock-in-out">
              {!isClockedIn && !isClockedOut ? (
                <button
                  onClick={handleClockIn}
                  disabled={!location.latitude || loading}
                  className={`wa-btn wa-btn-success ${
                    !location.latitude ? "disabled" : ""
                  }`}
                >
                  {location.latitude ? "Clock In" : "Fetching Location..."}
                </button>
              ) : isClockedIn ? (
                <button
                  onClick={handleClockOut}
                  disabled={loading}
                  className="wa-btn wa-btn-danger"
                >
                  {loading ? "Processing..." : "Clock Out"}
                </button>
              ) : null}
            </div>
            )
          }

        </div>
      </div>

      <div className="wa-links">
        <NavLink to={`/web-attendance-history`}>
          <button className="wa-link-btn">⟲ Attendance History</button>
        </NavLink>

        <NavLink to={`/web-profile`}>
          <button style={{marginTop: "10px"}} className="wa-link-btn">👤 Profile</button>
        </NavLink>
      </div>

      {/* Leave & C/O */}
      <LeaveCOSection style={{ paddingInline: "10px"}} onSubmitted={refreshStatus} />

    </div>
  );
};

export default WebAttendance;
