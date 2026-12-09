import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import "../styles/editEmployee.css";

const apiUrl = import.meta.env.VITE_API_URL;

const EditEmployee = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    name: "",
    phone: "",
    department: "",
    position: "",
    role: "",
    status: "",
    shiftStart: "",
    shiftEnd: "",
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  /* 🔹 Fetch employee by ID */
  useEffect(() => {
    const fetchEmployee = async () => {
      try {
        const token = localStorage.getItem("token");

        const res = await fetch(
            // `http://127.0.0.1:8082/api/employee/${id}`,
          `${apiUrl}api/employee/${id}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        const result = await res.json();

        if (!res.ok) {
          throw new Error(result.message || "Failed to load employee");
        }

        const employee = result.data.employee;

        setFormData({
          name: employee.name || "",
          phone: employee.phone || "",
          department: employee.department || "",
          position: employee.position || "",
          role: employee.role || "",
          status: employee.status || "",
          shiftStart: employee.shiftTimings?.start || "",
          shiftEnd: employee.shiftTimings?.end || "",
        });
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchEmployee();
  }, [id]);

  /* 🔹 Handle input change */
  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  /* 🔹 Submit update */
  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");

    try {
      const token = localStorage.getItem("token");

      const payload = {
        phone: formData.phone,
        department: formData.department,
        position: formData.position,
        status: formData.status,
        shiftTimings: {
          start: formData.shiftStart,
          end: formData.shiftEnd,
        },
      };

      // Role update only if allowed (backend will enforce)
      if (formData.role) {
        payload.role = formData.role;
      }

      const res = await fetch(
        // `http://127.0.0.1:8082/api/employee/${id}/update`,
        `${apiUrl}api/employee/${id}/update`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(payload),
        }
      );

      const result = await res.json();

      if (!res.ok) {
        throw new Error(result.message || "Update failed");
      }

      alert("Employee updated successfully");
      navigate("/employees");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <p className="loading">Loading employee...</p>;
  if (error) return <p className="error">{error}</p>;

  return (
    <div className="edit-employee">
      <h2 style={{marginTop: 0, marginBottom: "10px"}}>Edit Employee</h2>

      <form onSubmit={handleSubmit}>
        <div className="grid">
          <input value={formData.name} disabled />

          <input
            name="phone"
            value={formData.phone}
            onChange={handleChange}
            placeholder="Phone"
          />

          <input
            name="department"
            value={formData.department}
            onChange={handleChange}
            placeholder="Department"
          />

          <input
            name="position"
            value={formData.position}
            onChange={handleChange}
            placeholder="Position"
          />

          <select
            name="status"
            value={formData.status}
            onChange={handleChange}
          >
            <option value="">Select Status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>

          <select
            name="role"
            value={formData.role}
            onChange={handleChange}
            disabled
          >
            <option value="">Select Role</option>
            <option value="employee">Employee</option>
            <option value="admin">Admin</option>
          </select>

          <input
            type="time"
            name="shiftStart"
            value={formData.shiftStart}
            onChange={handleChange}
          />

          <input
            type="time"
            name="shiftEnd"
            value={formData.shiftEnd}
            onChange={handleChange}
          />
        </div>

        <div style={{textAlign: "end"}}>
          <button style={{marginTop: "10px"}} disabled={saving}>
            {saving ? "Updating..." : "Update Employee"}
          </button>
        </div>

      </form>
    </div>
  );
};

export default EditEmployee;
