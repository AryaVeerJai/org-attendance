import { useEffect, useState } from "react";
import "../styles/liveLocation.css";
import EmployeeLiveMap from "../components/EmployeeLiveMap.jsx";

const apiUrl = import.meta.env.VITE_API_URL;

const LiveLocation = () => {
  const [data, setData] = useState([]);
  const [stats, setStats] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchLiveLocations = async () => {
      try {
        const token = localStorage.getItem("token");

        const res = await fetch(
            // "http://127.0.0.1:8082/api/location/live"
          `${apiUrl}api/location/live`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        const result = await res.json();

        if (!res.ok) {
          throw new Error(result.message || "Failed to fetch live locations");
        }

        setData(result.data.locations);
        setStats({
          total: result.data.totalEmployees,
          online: result.data.onlineEmployees,
          offline: result.data.offlineEmployees,
        });
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchLiveLocations();

    // 🔁 Auto refresh every 30 seconds
    const interval = setInterval(fetchLiveLocations, 30000);
    return () => clearInterval(interval);
  }, []);

  if (loading) return <p className="loading">Loading live locationslocattions...</p>;
  if (error) return <p className="error">{error}</p>;

  return (
    <div className="live-location">
      <h2>Live Employee Location</h2>

      {/* Summary */}
      <div className="stats">
        <div className="stat">Total: {stats.total}</div>
        <div className="stat online">Online: {stats.online}</div>
        <div className="stat offline">Offline: {stats.offline}</div>
      </div>

      {/* Table */}
      <table>
        <thead>
          <tr>
            <th>Employee</th>
            <th>Department</th>
            <th>Position</th>
            <th>Status</th>
            <th>Coordinates</th>
            <th>Last Seen</th>
          </tr>
        </thead>
        <tbody>
          {data.map((emp) => (
            <tr key={emp.employeeId}>
              <td>
                {emp.name}
                <div className="emp-id">{emp.employeeId}</div>
              </td>
              <td>{emp.department}</td>
              <td>{emp.position}</td>
              <td>
                <span className={emp.isOnline ? "badge online" : "badge offline"}>
                  {emp.isOnline ? "Online" : "Offline"}
                </span>
              </td>
              <td>
                {emp.location
                  ? `${emp.location.coordinates[1].toFixed(5)}, ${emp.location.coordinates[0].toFixed(5)}`
                  : "—"}
              </td>
              <td>
                {emp.lastSeen
                  ? new Date(emp.lastSeen).toLocaleString("en-GB")
                  : "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <EmployeeLiveMap />
    </div>
  );
};

export default LiveLocation;
