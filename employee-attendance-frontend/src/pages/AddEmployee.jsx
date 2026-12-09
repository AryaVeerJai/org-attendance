import { useState } from "react";
import { addEmployee } from "../services/employeeService";
import "../styles/employee.css";

const AddEmployee = () => {
  const [formData, setFormData] = useState({
    employeeId: "",
    email: "",
    password: "",
    name: "",
    phone: "",
    department: "",
    position: "",
    role: "employee",
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setLoading(true);

    try {
      await addEmployee(formData);
      setSuccess("Employee added successfully!");

      setFormData({
        employeeId: "",
        email: "",
        password: "",
        name: "",
        phone: "",
        department: "",
        position: "",
        role: "employee",
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="employee-page">
      <h1 style={{marginTop: 0}}>Add Employee</h1>

        {error && <p className="error">{error}</p>}
        {success && <p className="success">{success}</p>}
      <form className="employee-form" autoComplete="off" onSubmit={handleSubmit}>

        <label className="div1">Employee ID</label>
        <input
          className="div2"
          autoComplete="off"
          name="employeeId"
          placeholder="Employee ID"
          value={formData.employeeId}
          onChange={handleChange}
          required
        />

        <label>Full Name</label>
        <input
          autoComplete="off"
          name="name"
          placeholder="Full Name"
          value={formData.name}
          onChange={handleChange}
          required
        />

        <label>Email</label>
        <input
          name="email"
          type="email"
          placeholder="Email"
          value={formData.email}
          onChange={handleChange}
          required
        />

        <label>Password</label>
        <input
          name="password"
          type="password"
          placeholder="Password"
          value={formData.password}
          onChange={handleChange}
          required
        />

        <label>Phone Number</label>
        <input
          name="phone"
          placeholder="Phone Number"
          value={formData.phone}
          onChange={handleChange}
        />

        <label>Department</label>
        <input
          name="department"
          placeholder="Department"
          value={formData.department}
          onChange={handleChange}
        />

        <label>Position</label>
        <input
          name="position"
          placeholder="Position"
          value={formData.position}
          onChange={handleChange}
        />

        <label>Role</label>
        <select name="role" value={formData.role} onChange={handleChange}>
          <option value="employee">Employee</option>
          <option value="admin">Admin</option>
        </select>

        <button style={{gridArea: '9 / 3 / 9 / 1'}} type="submit" disabled={loading}>
          {loading ? "Adding..." : "Add Employee"}
        </button>
      </form>
    </div>
  );
};

export default AddEmployee;
