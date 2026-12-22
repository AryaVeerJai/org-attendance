import { useEffect, useState } from "react";
import "../styles/employeeList.css";
import { NavLink } from "react-router-dom";

const apiUrl = import.meta.env.VITE_API_URL;

const EmployeeList = () => {
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchEmployees = async () => {
      try {
        const token = localStorage.getItem("token");

        // const res = await fetch("http://127.0.0.1:8082/api/employee", {
        const res = await fetch(`${apiUrl}api/employee`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        const result = await res.json();
        // console.log("Fetched Employees:", result);

        if (!res.ok) {
          throw new Error(result.message || "Failed to fetch employees");
        }

        const sortedEmployees = result.data.employees.sort(
          (a, b) => a.employeeId - b.employeeId
        );

        setEmployees(sortedEmployees);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchEmployees();
  }, []);

  if (loading) return <p className="loading">Loading employees...</p>;
  if (error) return <p className="error">{error}</p>;

  return (
    <div className="employee-list">
      <h2 style={{margin: 0}}>Employees</h2>

      <table>
        <thead>
          <tr>
            <th>ID</th>
            <th>Name</th>
            <th>Email</th>
            {/* <th>Department</th> */}
            <th>Position</th>
            <th>Role</th>
            <th>Status</th>
            {/* <th>Today</th> */}
            <th>Edit</th>
            <th>Calendar</th>
            {/* <th>Delete</th> */}
          </tr>
        </thead>

        <tbody>
          {employees.map((emp) => (
            <tr key={emp.id}>
              <td>{emp.employeeId}</td>
              <td>{emp.fullName || emp.name}</td>
              <td>{emp.email}</td>
              {/* <td>{emp.department}</td> */}
              <td>{emp.position}</td>
              <td className={`role ${emp.role}`}>{emp.role}</td>
              <td className={emp.active ? "active" : "inactive"}>
                {emp.active ? "Active" : "Inactive"}
              </td>
              {/* <td>
                {emp.todayAttendance
                  ? emp.todayAttendance.attendanceStatus.replace("_", " ")
                  : "—"}
              </td> */}
              <td style={{textAlign:"center"}}>
                <NavLink to={`/employees/${emp.id}/edit`}>✏️</NavLink>
              </td>
              <td style={{textAlign: "center"}}>
                <NavLink to={`/employees/${emp.id}/attendance`}>📅</NavLink>
              </td>
              {/* <td style={{textAlign: "center"}}>
                <button onClick={userDelete}>⌫</button>
              </td> */}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default EmployeeList;
