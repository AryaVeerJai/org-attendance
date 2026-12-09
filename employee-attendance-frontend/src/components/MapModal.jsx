import "../styles/attendanceCalendar.css";

const MapModal = ({ attendance, onClose }) => {
  const clockIn = attendance.clockIn?.location?.coordinates;
  const clockOut = attendance.clockOut?.location?.coordinates;

  return (
    <div className="map-overlay" onClick={onClose}>
      <div className="map-modal" onClick={(e) => e.stopPropagation()}>
        <h3>Attendance Location</h3>
        <div style={clockOut && {display: "flex", gap: "20px"}}>
            <div>
                {clockIn && (
                <>
                    <p><b>Clock In Location</b></p>
                    <iframe
                    title="Clock In Map"
                    src={`https://maps.google.com/maps?q=${clockIn[1]},${clockIn[0]}&z=15&output=embed`}
                    />
                </>
                )}
            </div>

            <div>
                {clockOut && (
                <>
                    <p><b>Clock Out Location</b></p>
                    <iframe
                    title="Clock Out Map"
                    src={`https://maps.google.com/maps?q=${clockOut[1]},${clockOut[0]}&z=15&output=embed`}
                    />
                </>
                )}
            </div>
        </div>

        <button className="close-btn" onClick={onClose}>Close</button>
      </div>
    </div>
  );
};

export default MapModal;
