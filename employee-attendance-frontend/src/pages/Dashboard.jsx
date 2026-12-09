import { useNavigate } from "react-router-dom";

const Dashboard = () => {
  const navigate = useNavigate();

  const handleLogout = () => {
    localStorage.removeItem("token");
    navigate("/");
  };

  return (
    <div style={{ padding: "20px" }}>
      <h1>Dashboard</h1>
      <p>Welcome! You are logged in.</p>

      <button onClick={() => navigate("/attendance-report")}>
        View Attendance Report
      </button>

      <button onClick={() => navigate("/add-employee")}>
        Add Employee
      </button>

      <button onClick={() => navigate("/settings")}>
        Settings
      </button>

      <button onClick={handleLogout}>
        Logout
      </button>
    </div>
  );
};

export default Dashboard;
