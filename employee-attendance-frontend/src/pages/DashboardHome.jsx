// const DashboardHome = () => {
//   return (
//     <>
//       <h1>Dashboard</h1>
//       <p>Welcome to the Admin Dashboard</p>
//     </>
//   );
// };

// export default DashboardHome;



import { useEffect, useState } from "react";
import "../styles/dashboardHome.css";
import TodaySummary from "../components/TodaySummary";
const apiUrl = import.meta.env.VITE_API_URL;

const DashboardHome = () => {
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState(null);
  const [error, setError] = useState("");

  const fetchStats = async () => {
    try {
      const token = localStorage.getItem("token");
      const userData = JSON.parse(localStorage.getItem("userDataWattn"))
      // console.log("User Data from localStorage:", userData);
      const role = userData?.role || "employee"

      if(role !== "admin" && role !== "super_admin") {
        console.warn("Non-admin user detected, redirecting to web attendance")
        window.location.href = "/web-attendance"
      }

      // console.log("User Data from localStorage:", userData.role);

      const res = await fetch(
        // "http://127.0.0.1:8082/api/admin/dashboard/stats",
        `${apiUrl}api/admin/dashboard/stats`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await res.json();
      // console.log("Dashboard Stats:", data.data);

      if (data.status !== "success") {
        throw new Error("Failed to load dashboard stats");
      }

      setStats(data.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  if (loading) return <p>Loading dashboard...</p>;
  if (error) return <p className="error">{error}</p>;

  const { employees, attendance, departments, recentActivity } = stats;

  return (
    <>
    <div className="dashboard-home">

      {/* Employee Stats */}
      {/* <div className="card">
        <h3>Employees</h3>
        <p>Total: {employees.total}</p>
        <p>Active: {employees.active}</p>
        <p>Inactive: {employees.inactive}</p>
      </div> */}

      {/* Attendance Today */}
      {/* <div className="card">
        <h3>Today's Attendance</h3>
        <p>Total: {attendance.today.total}</p>
        <p>Clocked In: {attendance.today.clockedIn}</p>
        <p>Clocked Out: {attendance.today.clockedOut}</p>
        <p>
          Clock-in Rate: {attendance.today.clockInRate.toFixed(2)}%
        </p>
      </div> */}

      {/* Departments */}
      {/* <div className="card">
        <h3>Departments</h3>
        {departments.map((d) => (
          <p key={d.name}>
            {d.name}: {d.count} ({d.percentage.toFixed(1)}%)
          </p>
        ))}
      </div> */}

      {/* Recent Activity */}
      {/* <div className="card">
        <h3>Recent Activity</h3>
        {recentActivity.slice(0, 2).map((a) => (
          <div key={a._id} className="activity">
            <strong>{a.employeeName}</strong> — {a.department}
            <br />
            Accuracy: {a.accuracy.toFixed(1)}m
            <br />
            {new Date(a.createdAt).toLocaleString()}
          </div>
        ))}
      </div> */}
      <TodaySummary />
    </div>
    </>
  );
};

export default DashboardHome;
