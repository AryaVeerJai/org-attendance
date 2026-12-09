import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { loginWebUser } from "../../services/authService";
import "../../styles/webAttendanceLogin.css";

const WebAttendanceLogin = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [locationAllowed, setLocationAllowed] = useState(false);
  const [coords, setCoords] = useState(null);

  const navigate = useNavigate();

  useEffect(() => {
    const userData = JSON.parse(localStorage.getItem("userDataWattn"));
    if (userData) {
      console.warn("Employee already logged in, redirecting to web attendance page");
      navigate("/web-attendance");
    }

    if (!navigator.geolocation) {
      setError("Geolocation is not supported by your browser");
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setCoords({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        });
        setLocationAllowed(true);
      },
      () => {
        setError("Location permission is required to login");
        setLocationAllowed(false);
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
      }
    );
  }, [navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!locationAllowed || !coords) {
      setError("Please allow location access to continue");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const response = await loginWebUser({
        email,
        password,
        latitude: coords.latitude,
        longitude: coords.longitude,
        deviceId: "WEB_APP",
        deviceInfo: {
          deviceId: "WEB_APP",
          deviceName: navigator.userAgent,
          deviceType: "Web",
          osVersion: "N/A",
          fcmToken: "NA",
          lastActive: new Date().toISOString(),
          isActive: true,
        },
      });

      localStorage.setItem("token", response?.token);
      localStorage.setItem("userDataWattn", JSON.stringify(response?.data?.user));
      navigate("/web-attendance");
    } catch (err) {
      console.error("Login error:", err);
      setError("Login failed. Check credentials or backend logs");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <form className="login-form" onSubmit={handleSubmit}>
        <img
          style={{margin: "auto", padding: "10px", backgroundColor: "white"}}
          src="https://wattnengineering.com/assets/wattn_logo_main_final.webp"
          alt="wattn logo"
          className="wattn-logo"
          width={"50%"}
         />
        <h2 style={{margin: "20px"}} className="login-title">Web Attendance Login</h2>

        {error && <p className="login-error">{error}</p>}

        {!locationAllowed && (
          <p className="location-warning">
            📍 Location access is required for attendance
          </p>
        )}

        <input
          type="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          className="login-input"
        />

        <input
          type="password"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          className="login-input"
        />

        <button
          type="submit"
          disabled={loading || !locationAllowed}
          className="login-button"
        >
          {loading ? "Logging in..." : "Login"}
        </button>
      </form>
    </div>
  );
};

export default WebAttendanceLogin;

