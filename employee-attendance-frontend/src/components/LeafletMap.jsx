import {
  MapContainer,
  TileLayer,
  Polyline,
  Marker,
  Popup,
} from "react-leaflet";
import L from "leaflet";

const LeafletMap = ({ locations, playIndex }) => {
  if (!locations.length) return null;

  const center = locations[0];

  return (
    <MapContainer
      center={center}
      zoom={15}
      style={{ height: "500px", width: "100%" }}
    >
      {/* Free OSM tiles */}
      <TileLayer
        attribution="&copy; OpenStreetMap contributors"
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />

      {/* Route */}
      <Polyline positions={locations} color="blue" />

      {/* Heatmap */}
      {/* <HeatLayer
        points={locations}
        longitudeExtractor={p => p.lng}
        latitudeExtractor={p => p.lat}
        intensityExtractor={() => 1}
      /> */}

      {/* Playback marker */}
      {locations[playIndex] && (
        <Marker position={locations[playIndex]}>
          <Popup>
            <b>Time:</b>
            <br />
            {locations[playIndex].time.toLocaleTimeString("en-IN")}
          </Popup>
        </Marker>
      )}
    </MapContainer>
  );
};

export default LeafletMap;
