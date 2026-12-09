import { NavLink } from "react-router-dom";

const Sidebar = () => {
  return (
    <aside className="sidebar">
      <h2 className="logo">Admin</h2>

      <nav>
        <NavLink to="/dashboard">Dashboard</NavLink>
        <NavLink to="/attendance-report">Attendance</NavLink>
        <NavLink to="/employees">Employees</NavLink>
        <NavLink to="/add-employee">Add Employee</NavLink>
        <NavLink to="/leave-management">Leave Management</NavLink>
        {/* <NavLink to="/location-history">Location History</NavLink> */}
        {/* <NavLink to="/settings">Settings</NavLink> */}
        {/* <NavLink to="/live-location">Live Location</NavLink> */}
      </nav>
    </aside>
  );
};

export default Sidebar;
