import { useEffect, useState } from "react";
import LeafletMap from "../components/LeafletMap";
import PlaybackControls from "../components/PlaybackControls";
import DistanceInfo from "../components/DistanceInfo";
import { exportCSV } from "../utils/exportCSV";
import "../styles/locationHistory.css";
const apiUrl = import.meta.env.VITE_API_URL;

const LocationHistory = () => {
  const [locations, setLocations] = useState([]);
  const [playIndex, setPlayIndex] = useState(0);
  const [playing, setPlaying] = useState(false);

  const employeeId = "11"
  const startDate = new Date().toISOString().split("T")[0];

useEffect(() => {
  const fetchLocations = async () => {
    try {
      const token = localStorage.getItem("token");

      const res = await fetch(
        `${apiUrl}api/location/history?employeeId=${employeeId}&page=1&limit=200&startDate=${startDate}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await res.json();

      if (!res.ok || data.status !== "success") {
        throw new Error(data.message || "Failed to fetch locations");
      }

      const sorted = data.data.locations
        .map(l => ({
          lat: l.latitude,
          lng: l.longitude,
          time: new Date(l.timestamp),
        }))
        .sort((a, b) => a.time - b.time);

      // console.log("Fetched Locations:", sorted);
      setLocations(sorted);

    } catch (err) {
      console.error("Location fetch error:", err);
      setError(err.message);
    }
  };

  if (employeeId && startDate) {
    fetchLocations();
  }
}, [employeeId, startDate]);


  return (
    <div className="location-page">
      <h2>📍 Location History</h2>

      <DistanceInfo locations={locations} />

      <div className="actions">
        <button onClick={() => exportCSV(locations)}>
          ⬇ Export CSV
        </button>
      </div>

      <LeafletMap
        locations={locations}
        playIndex={playIndex}
      />

      <PlaybackControls
        playing={playing}
        setPlaying={setPlaying}
        playIndex={playIndex}
        setPlayIndex={setPlayIndex}
        max={locations.length - 1}
      />
    </div>
  );
};

export default LocationHistory;
