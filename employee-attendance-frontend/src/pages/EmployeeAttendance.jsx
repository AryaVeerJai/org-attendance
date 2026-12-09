import { useEffect, useState } from "react";
import "../styles/employeeAttendance.css";
import { useParams } from "react-router-dom";
import AttendanceCalendar from "./AttendanceCalendar";

const apiUrl = import.meta.env.VITE_API_URL;

const EmployeeAttendance = () => {
  const { employeeId } = useParams();
  const [loading, setLoading] = useState(true);
  const [attendance, setAttendance] = useState([]);
  const [error, setError] = useState("");
  const [selectedDate, setSelectedDate] = useState(null);

  const fetchAttendance = async () => {
    try {
      const token = localStorage.getItem("token");

      const res = await fetch(
        `${apiUrl}api/attendance/${employeeId}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await res.json();
      // console.log("Employee Attendance Data:", data);

      if (!res.ok || data.status !== "success") {
        throw new Error(data.message || "Failed to load attendance");
      }

      setAttendance(data.data.attendance);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (employeeId) fetchAttendance();
  }, [employeeId]);

  const filteredAttendance = selectedDate
  ? attendance.filter(
      (a) =>
        new Date(a.date).toDateString() ===
        selectedDate.toDateString()
    )
  : attendance;

  if (loading) return <p>Loading attendance...</p>;
  if (error) return <p className="error">{error}</p>;

  return (
    // <div className="employee-attendance">

    //   <h2>Attendance History</h2>

    //   {attendance.length === 0 ? (
    //     <p>No attendance records found.</p>
    //   ) : (
    //     attendance.map((a) => (
    //       <div key={a._id} className="card attendance-card">

    //         <h4>  Date:{" "}
    //         {new Date(a.date).toLocaleDateString("en-IN", {
    //             timeZone: "Asia/Kolkata",
    //         })}
    //         </h4>

    //         <p>Status: <b>{a.attendanceStatus.replace("_", " ")}</b></p>

    //         <p>
    //           Clock In:
    //           {a.clockIn?.time
    //             ? ` ${new Date(a.clockIn.time).toLocaleTimeString()}`
    //             : " —"}
    //         </p>

    //         <p>
    //           Clock Out:
    //           {a.clockOut?.time
    //             ? ` ${new Date(a.clockOut.time).toLocaleTimeString()}`
    //             : " —"}
    //         </p>

    //         <p>Total Hours: {a.totalHours ?? 0}</p>
    //         <p>Net Hours: {a.netHours ?? 0}</p>

    //         <p>Late: {a.isLate ? `Yes (${a.lateMinutes} min)` : "No"}</p>
    //         <p>Early Leave: {a.isEarlyLeave ? `Yes (${a.earlyLeaveMinutes} min)` : "No"}</p>

    //         <p>Overtime: {a.overtimeHours} hrs</p>

    //         <p>Accuracy: {a.clockIn?.accuracy ?? "-"} m</p>

    //         <p className="notes">
    //           Notes: {a.notes || "—"}
    //         </p>

    //       </div>
    //     ))
    //   )}

    // </div>
      <div className="employee-attendance">
    {/* <h2 className="page-title">Attendance History</h2> */}

    {/* 🔹 Calendar View */}
    <AttendanceCalendar
      attendance={attendance}
      onSelectDate={(date) => setSelectedDate(date)}
    />

    {/* 🔹 Selected Date Info (ADD THIS HERE) */}
    {selectedDate && (
      <p style={{ marginBottom: "16px", fontWeight: "500" }}>
        Selected Date:{" "}
        <b>
          {selectedDate.toLocaleDateString("en-IN")}
        </b>
      </p>
    )}

    {/* <div className="attendence-list">
        {attendance.length === 0 ? (
        <p className="empty-text">No attendance records found.</p>
        ) : (
        filteredAttendance.map((a) => (
            <div key={a._id} className="attendance-card">
            <div className="card-header">
                <h4>
                {new Date(a.date).toLocaleDateString("en-IN", {
                    weekday: "short",
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                    timeZone: "Asia/Kolkata",
                })}
                </h4>

                <span
                className={`status-badge ${
                    a.attendanceStatus === "present"
                    ? "present"
                    : a.attendanceStatus === "absent"
                    ? "absent"
                    : "halfday"
                }`}
                >
                {a.attendanceStatus.replace("_", " ")}
                </span>
            </div>

            <div className="time-grid">
                <div>
                <label>Clock In</label>
                <p>
                    {a.clockIn?.time
                    ? new Date(a.clockIn.time).toLocaleTimeString("en-IN", {
                        hour: "2-digit",
                        minute: "2-digit",
                        })
                    : "—"}
                </p>
                </div>

                <div>
                <label>Clock Out</label>
                <p>
                    {a.clockOut?.time
                    ? new Date(a.clockOut.time).toLocaleTimeString("en-IN", {
                        hour: "2-digit",
                        minute: "2-digit",
                        })
                    : "—"}
                </p>
                </div>
            </div>

            <div className="metrics">
                <span>Total: <b>{a.totalHours ?? 0}h</b></span>
                <span>Net: <b>{a.netHours ?? 0}h</b></span>
                <span>Overtime: <b>{a.overtimeHours ?? 0}h</b></span>
            </div>

            <div className="flags">
                <span>
                Late:{" "}
                {a.isLate ? `Yes (${a.lateMinutes} min)` : "No"}
                </span>
                <span>
                Early Leave:{" "}
                {a.isEarlyLeave
                    ? `Yes (${a.earlyLeaveMinutes} min)`
                    : "No"}
                </span>
            </div>

            {a.notes && (
                <div className="notes">
                <b>Notes:</b> {a.notes}
                </div>
            )}
            </div>
        ))
        )}
    </div> */}

  </div>
  );
};

export default EmployeeAttendance;
