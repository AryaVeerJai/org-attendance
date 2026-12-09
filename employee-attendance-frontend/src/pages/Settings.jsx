import { useEffect, useState } from "react";
import { getSettings, saveSettings } from "../services/settingsService";
import "../styles/settings.css";

const Settings = () => {
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const loadSettings = async () => {
      try {
        const res = await getSettings();
        setSettings(res.data);
      } catch {
        setMessage("Failed to load settings");
      } finally {
        setLoading(false);
      }
    };

    loadSettings();
  }, []);

  const handleChange = (section, field, value) => {
    setSettings((prev) => ({
      ...prev,
      [section]: {
        ...prev[section],
        [field]: value,
      },
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMessage("");

    try {
      await saveSettings(settings);
      setMessage("Settings updated successfully");
    } catch {
      setMessage("Failed to update settings");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <p className="center">Loading settings...</p>;

  return (
    <div className="settings-page">
      <h1>System Settings</h1>

      {message && <p className="info">{message}</p>}

      <form onSubmit={handleSubmit} className="settings-form">

        {/* Attendance */}
        <section>
          <h2>Attendance</h2>
          <label>Auto Clock-out (hrs)</label>
          <input type="number" value={settings.attendance.autoClockOutHours}
            onChange={(e) => handleChange("attendance", "autoClockOutHours", +e.target.value)} />

          <label>Max Work Hours</label>
          <input type="number" value={settings.attendance.maxWorkHours}
            onChange={(e) => handleChange("attendance", "maxWorkHours", +e.target.value)} />

          <label>Min Work Hours</label>
          <input type="number" value={settings.attendance.minWorkHours}
            onChange={(e) => handleChange("attendance", "minWorkHours", +e.target.value)} />

          <label>Late Threshold (min)</label>
          <input type="number" value={settings.attendance.lateThreshold}
            onChange={(e) => handleChange("attendance", "lateThreshold", +e.target.value)} />

          <label>Early Leave Threshold (min)</label>
          <input type="number" value={settings.attendance.earlyLeaveThreshold}
            onChange={(e) => handleChange("attendance", "earlyLeaveThreshold", +e.target.value)} />
        </section>

        {/* Location */}
        <section>
          <h2>Location</h2>
          <label>Geofencing Radius (m)</label>
          <input type="number" value={settings.location.geofencingRadius}
            onChange={(e) => handleChange("location", "geofencingRadius", +e.target.value)} />

          <label>
            <input type="checkbox" checked={settings.location.geofencingEnabled}
              onChange={(e) => handleChange("location", "geofencingEnabled", e.target.checked)} />
            Enable Geofencing
          </label>
        </section>

        {/* Notifications */}
        <section>
          <h2>Notifications</h2>
          {Object.keys(settings.notifications).map((key) => (
            <label key={key}>
              <input
                type="checkbox"
                checked={settings.notifications[key]}
                onChange={(e) =>
                  handleChange("notifications", key, e.target.checked)
                }
              />
              {key}
            </label>
          ))}
        </section>

        {/* Security */}
        <section>
          <h2>Security</h2>
          <label>Session Timeout (min)</label>
          <input type="number" value={settings.security.sessionTimeout}
            onChange={(e) => handleChange("security", "sessionTimeout", +e.target.value)} />

          <label>Password Min Length</label>
          <input type="number" value={settings.security.passwordMinLength}
            onChange={(e) => handleChange("security", "passwordMinLength", +e.target.value)} />
        </section>

        {/* System */}
        <section>
          <h2>System</h2>
          <label>
            <input type="checkbox" checked={settings.system.maintenanceMode}
              onChange={(e) => handleChange("system", "maintenanceMode", e.target.checked)} />
            Maintenance Mode
          </label>

          <label>
            <input type="checkbox" checked={settings.system.allowSelfRegistration}
              onChange={(e) => handleChange("system", "allowSelfRegistration", e.target.checked)} />
            Allow Self Registration
          </label>
        </section>

        <button type="submit" disabled={saving}>
          {saving ? "Saving..." : "Save Settings"}
        </button>
      </form>
    </div>
  );
};

export default Settings;
