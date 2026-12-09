// import { useEffect, useState } from "react";
// import { useParams } from "react-router-dom";
// import "../styles/employeeLocationHistory.css";

// const apiUrl = import.meta.env.VITE_API_URL;

// const EmployeeLocationHistory = () => {
//   const { employeeId } = useParams();

//   const [locations, setLocations] = useState([]);
//   const [page, setPage] = useState(1);
//   const [pages, setPages] = useState(1);
//   const [date, setDate] = useState(
//     new Date().toISOString().split("T")[0]
//   );
//   const [loading, setLoading] = useState(true);
//   const [error, setError] = useState("");

//   const fetchLocations = async () => {
//     try {
//       setLoading(true);
//       const token = localStorage.getItem("token");

//       const res = await fetch(
//         `${apiUrl}api/location/history?employeeId=${employeeId}&page=${page}&limit=10&startDate=${date}`,
//         {
//           headers: {
//             Authorization: `Bearer ${token}`,
//           },
//         }
//       );

//       const data = await res.json();

//       if (!res.ok || data.status !== "success") {
//         throw new Error(data.message || "Failed to fetch locations");
//       }

//       setLocations(data.data.locations);
//       setPages(data.data.pagination.pages);
//     } catch (err) {
//       setError(err.message);
//     } finally {
//       setLoading(false);
//     }
//   };

//   useEffect(() => {
//     if (employeeId) fetchLocations();
//   }, [employeeId, page, date]);

//   if (loading) return <p>Loading location history...</p>;
//   if (error) return <p className="error">{error}</p>;

//   return (
//     <div className="location-history">

//       <h2>Location History</h2>

//       {/* Filters */}
//       <div className="filters">
//         <label>
//           Date:
//           <input
//             type="date"
//             value={date}
//             onChange={(e) => {
//               setPage(1);
//               setDate(e.target.value);
//             }}
//           />
//         </label>
//       </div>

//       {/* Map Preview */}
//       {locations.length > 0 && (
//         <div className="map-preview">
//           <iframe
//             title="Route Map"
//             src={`https://maps.google.com/maps?q=${locations[1]?.latitude},${locations[1]?.longitude}&z=14&output=embed`}
//           />
//         </div>
//       )}

//       {/* Timeline */}
//       <div className="location-list">
//         {locations.map((loc, index) => (
//           <div key={loc.id} className="location-card">
//             <div className="dot" />

//             <div className="content">
//               <p className="time">
//                 {new Date(loc.timestamp).toLocaleTimeString("en-IN")}
//               </p>

//               <p>
//                 Lat: <b>{loc.latitude.toFixed(5)}</b>, Lng:{" "}
//                 <b>{loc.longitude.toFixed(5)}</b>
//               </p>

//               <p>
//                 Accuracy: {loc.accuracy?.toFixed(1)} m
//               </p>

//               {/* <p>
//                 Provider: {loc.provider}{" "}
//                 {loc.isBackground && "(Background)"}
//               </p> */}

//               <a
//                 href={`https://maps.google.com/?q=${loc.latitude},${loc.longitude}`}
//                 target="_blank"
//                 rel="noreferrer"
//               >
//                 View on Map
//               </a>
//             </div>
//           </div>
//         ))}
//       </div>

//       {/* Pagination */}
//       <div className="pagination">
//         <button
//           disabled={page === 1}
//           onClick={() => setPage((p) => p - 1)}
//         >
//           ◀ Prev
//         </button>

//         <span>
//           Page {page} of {pages}
//         </span>

//         <button
//           disabled={page === pages}
//           onClick={() => setPage((p) => p + 1)}
//         >
//           Next ▶
//         </button>
//       </div>
//     </div>
//   );
// };

// export default EmployeeLocationHistory;


import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import "../styles/employeeLocationHistory.css";

const apiUrl = import.meta.env.VITE_API_URL;

const EmployeeLocationHistory = () => {
  const { employeeId } = useParams();

  const [locations, setLocations] = useState([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [date, setDate] = useState(
    new Date().toISOString().split("T")[0]
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchLocations = async () => {
    try {
      setLoading(true);
      setError("");
      const token = localStorage.getItem("token");

      // Create proper URL with parameters
      const url = new URL(`${apiUrl}api/location/history`);
      url.searchParams.append('employeeId', employeeId);
      url.searchParams.append('page', page);
      url.searchParams.append('limit', 10);
      
      // Add time range for the entire selected day
      const startDate = new Date(date);
      startDate.setHours(0, 0, 0, 0);
      
      const endDate = new Date(date);
      endDate.setHours(23, 59, 59, 999);
      
      url.searchParams.append('startDate', startDate.toISOString());
      url.searchParams.append('endDate', endDate.toISOString());

      const res = await fetch(url, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await res.json();

      if (!res.ok || data.status !== "success") {
        throw new Error(data.message || "Failed to fetch locations");
      }

      setLocations(data.data.locations || []);
      setPages(data.data.pagination?.pages || 1);
    } catch (err) {
      setError(err.message);
      setLocations([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (employeeId) fetchLocations();
  }, [employeeId, page, date]);

  if (loading) return <p>Loading location history...</p>;
  
  return (
    <div className="location-history">
      <h2>Location History</h2>

      {/* Filters */}
      <div className="filters">
        <label>
          Date:
          <input
            type="date"
            value={date}
            max={new Date().toISOString().split("T")[0]} // Prevent future dates
            onChange={(e) => {
              setPage(1);
              setDate(e.target.value);
            }}
          />
        </label>
      </div>

      {error && <p className="error">{error}</p>}
      
      {locations.length === 0 ? (
        <p className="no-data">No location data found for {date}</p>
      ) : (
        <>
          {/* Map Preview - Fixed: using locations[0] instead of locations[1] */}
          <div className="map-preview">
            <iframe
              title="Route Map"
              src={`https://maps.google.com/maps?q=${locations[0]?.latitude},${locations[0]?.longitude}&z=14&output=embed`}
            />
          </div>

          {/* Timeline */}
          <div className="location-list">
            {locations.map((loc, index) => (
              <div key={loc.id || index} className="location-card">
                <div className="dot" />

                <div className="content">
                  <p className="time">
                    {new Date(loc.timestamp).toLocaleTimeString("en-IN")}
                  </p>

                  <p>
                    Lat: <b>{loc.latitude?.toFixed(5)}</b>, Lng:{" "}
                    <b>{loc.longitude?.toFixed(5)}</b>
                  </p>

                  <p>
                    Accuracy: {loc.accuracy?.toFixed(1)} m
                  </p>

                  <a
                    href={`https://maps.google.com/?q=${loc.latitude},${loc.longitude}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    View on Map
                  </a>
                </div>
              </div>
            ))}
          </div>

          {/* Pagination */}
          <div className="pagination">
            <button
              disabled={page === 1}
              onClick={() => setPage((p) => p - 1)}
            >
              ◀ Prev
            </button>

            <span>
              Page {page} of {pages}
            </span>

            <button
              disabled={page === pages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next ▶
            </button>
          </div>
        </>
      )}
    </div>
  );
};

export default EmployeeLocationHistory;