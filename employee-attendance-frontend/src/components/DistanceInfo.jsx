import { calculateDistance } from "../utils/distance";

const DistanceInfo = ({ locations }) => {
  if (!locations.length) return null;

  return (
    <p className="distance">
      <b>Total Distance:</b>{" "}
      {calculateDistance(locations).toFixed(2)} km
    </p>
  );
};

export default DistanceInfo;
