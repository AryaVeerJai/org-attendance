// import { useState } from "react";
// import "../styles/attendanceCalendar.css";

// const WEEK_DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

// const AttendanceCalendar = ({ attendance = [], onSelectDate }) => {
//   const [currentDate, setCurrentDate] = useState(new Date());

//   const year = currentDate.getFullYear();
//   const month = currentDate.getMonth();

//   // First day of month (0-6)
//   const firstDay = new Date(year, month, 1).getDay();

//   // Total days in month
//   const daysInMonth = new Date(year, month + 1, 0).getDate();

//   // Attendance lookup
//   const attendanceMap = {};
//   attendance.forEach((a) => {
//     const key = new Date(a.date).toDateString();
//     attendanceMap[key] = a.clockIn ? "present" : "absent";
//   });

//   const changeMonth = (direction) => {
//     setCurrentDate(new Date(year, month + direction, 1));
//   };

//   return (
//     <div className="calendar">

//       {/* Header */}
//       <div className="calendar-header">
//         <button onClick={() => changeMonth(-1)}>◀</button>

//         <h3>
//           {currentDate.toLocaleString("en-IN", {
//             month: "long",
//             year: "numeric",
//           })}
//         </h3>

//         <button onClick={() => changeMonth(1)}>▶</button>
//       </div>

//       {/* Weekdays */}
//       <div className="calendar-weekdays">
//         {WEEK_DAYS.map((day) => (
//           <div key={day} className="weekday">
//             {day}
//           </div>
//         ))}
//       </div>

//       {/* Days Grid */}
//       <div className="calendar-grid">

//         {/* Empty cells before first day */}
//         {[...Array(firstDay)].map((_, i) => (
//           <div key={`empty-${i}`} className="calendar-cell empty" />
//         ))}

//         {/* Actual Days */}
//         {[...Array(daysInMonth)].map((_, i) => {
//           const date = new Date(year, month, i + 1);
//           const key = date.toDateString();
//           const status = attendanceMap[key];
//           const isWeekend = date.getDay() === 0 || date.getDay() === 6;

//           return (
//             <div
//               key={key}
//               className={`calendar-cell ${status} ${
//                 isWeekend ? "weekend" : ""
//               }`}
//               onClick={() => onSelectDate(date)}
//             >
//               <span className="day-number">{i + 1}</span>

//               {status === "present" && (
//                 <span className="status present">Clocked In</span>
//               )}

//               {status === "absent" && (
//                 <span className="status absent">Absent</span>
//               )}
//             </div>
//           );
//         })}
//       </div>
//     </div>
//   );
// };

// export default AttendanceCalendar;



import { useState } from "react";
import MapModal from "../components/MapModal";
import "../styles/attendanceCalendar.css";

const WEEK_DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const AttendanceCalendar = ({ attendance = [], onSelectDate }) => {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedAttendance, setSelectedAttendance] = useState(null);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  // Attendance lookup
  const attendanceMap = {};
  attendance.forEach((a) => {
    const key = new Date(a.date).toDateString();
    attendanceMap[key] = a;
  });

  const changeMonth = (direction) => {
    setCurrentDate(new Date(year, month + direction, 1));
  };

  return (
    <>
      <div className="calendar">

        {/* Header */}
        <div className="calendar-header">
          <button onClick={() => changeMonth(-1)}>◀</button>
          <h3>
            {currentDate.toLocaleString("en-IN", {
              month: "long",
              year: "numeric",
            })}
          </h3>
          <button onClick={() => changeMonth(1)}>▶</button>
        </div>

        {/* Weekdays */}
        <div className="calendar-weekdays">
          {WEEK_DAYS.map((day) => (
            <div key={day}>{day}</div>
          ))}
        </div>

        {/* Grid */}
        <div className="calendar-grid">
          {[...Array(firstDay)].map((_, i) => (
            <div key={i} className="calendar-cell empty" />
          ))}

          {[...Array(daysInMonth)].map((_, i) => {
            const date = new Date(year, month, i + 1);
            const key = date.toDateString();
            const record = attendanceMap[key];
            const isWeekend = date.getDay() === 0 || date.getDay() === 6;

            return (
              <div
                key={key}
                className={`calendar-cell ${
                  record ? "present" : "absent"
                } ${isWeekend ? "weekend" : ""}`}
                onClick={() => record && setSelectedAttendance(record)}
              >
                <span className="day-number">{i + 1}</span>

                {record && (
                  <div className="tooltip">
                    <div>
                      <b>Clock In:</b>{" "}
                      {record.clockIn?.time
                        ? new Date(record.clockIn.time).toLocaleTimeString("en-IN")
                        : "—"}
                    </div>
                    <div>
                      <b>Clock Out:</b>{" "}
                      {record.clockOut?.time
                        ? new Date(record.clockOut.time).toLocaleTimeString("en-IN")
                        : "—"}
                    </div>
                    <div>
                      <b>Note:</b>{" "}
                      {record?.notes
                        ? record?.notes
                        : "—"}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Map Modal */}
      {selectedAttendance && (
        <MapModal
          attendance={selectedAttendance}
          onClose={() => setSelectedAttendance(null)}
        />
      )}
    </>
  );
};

export default AttendanceCalendar;

