const geolib = require('geolib');
const NodeGeocoder = require('node-geocoder');

// Initialize geocoder
const geocoder = NodeGeocoder({
  provider: 'openstreetmap',
  // You can add other providers like Google, Here, etc.
  // provider: 'google',
  // apiKey: process.env.GOOGLE_MAPS_API_KEY,
});

// Get address from coordinates
const getAddressFromCoordinates = async (latitude, longitude) => {
  try {
    const result = await geocoder.reverse({ lat: latitude, lon: longitude });
    
    if (result && result.length > 0) {
      const address = result[0];
      return {
        formatted: address.formattedAddress,
        street: address.streetName || address.streetNumber,
        city: address.city,
        state: address.state,
        country: address.country,
        postalCode: address.zipcode,
        latitude: address.latitude,
        longitude: address.longitude,
      };
    }
    
    return null;
  } catch (error) {
    console.error('Geocoding error:', error);
    return null;
  }
};

// Get coordinates from address
const getCoordinatesFromAddress = async (address) => {
  try {
    const result = await geocoder.geocode(address);
    
    if (result && result.length > 0) {
      const location = result[0];
      return {
        latitude: location.latitude,
        longitude: location.longitude,
        formattedAddress: location.formattedAddress,
        street: location.streetName,
        city: location.city,
        state: location.state,
        country: location.country,
        postalCode: location.zipcode,
      };
    }
    
    return null;
  } catch (error) {
    console.error('Reverse geocoding error:', error);
    return null;
  }
};

// Calculate distance between two points (in meters)
const calculateDistance = (point1, point2) => {
  return geolib.getDistance(point1, point2);
};

// Check if point is within polygon
const isPointInPolygon = (point, polygon) => {
  return geolib.isPointInPolygon(point, polygon);
};

// Calculate bounding box around a point
const getBoundingBox = (center, radius) => {
  const bounds = geolib.getBoundsOfDistance(center, radius);
  return {
    minLat: bounds[0].latitude,
    minLng: bounds[0].longitude,
    maxLat: bounds[1].latitude,
    maxLng: bounds[1].longitude,
  };
};

// Calculate area of polygon
const calculatePolygonArea = (polygon) => {
  return geolib.getAreaOfPolygon(polygon);
};

// Find nearest point to reference from array of points
const findNearestPoint = (reference, points) => {
  return geolib.findNearest(reference, points);
};

// Calculate center of points
const calculateCenter = (points) => {
  return geolib.getCenter(points);
};

// Validate coordinates
const isValidCoordinates = (latitude, longitude) => {
  return (
    latitude >= -90 && latitude <= 90 &&
    longitude >= -180 && longitude <= 180
  );
};

// Convert degrees to radians
const degreesToRadians = (degrees) => {
  return degrees * (Math.PI / 180);
};

// Calculate bearing between two points
const calculateBearing = (start, end) => {
  return geolib.getBearing(start, end);
};

// Calculate destination point given distance and bearing
const calculateDestination = (start, distance, bearing) => {
  return geolib.computeDestinationPoint(start, distance, bearing);
};

// Simplify GPS track (reduce number of points while maintaining shape)
const simplifyTrack = (points, tolerance = 0.0001) => {
  // Implementation of Ramer-Douglas-Peucker algorithm
  if (points.length <= 2) return points;

  const line = {
    start: points[0],
    end: points[points.length - 1],
  };

  let maxDistance = 0;
  let maxIndex = 0;

  for (let i = 1; i < points.length - 1; i++) {
    const distance = perpendicularDistance(points[i], line);
    if (distance > maxDistance) {
      maxDistance = distance;
      maxIndex = i;
    }
  }

  if (maxDistance > tolerance) {
    const left = simplifyTrack(points.slice(0, maxIndex + 1), tolerance);
    const right = simplifyTrack(points.slice(maxIndex), tolerance);
    return left.slice(0, -1).concat(right);
  } else {
    return [points[0], points[points.length - 1]];
  }
};

const perpendicularDistance = (point, line) => {
  const { start, end } = line;
  
  if (start.latitude === end.latitude && start.longitude === end.longitude) {
    return calculateDistance(point, start);
  }

  const area = Math.abs(
    (end.longitude - start.longitude) * (start.latitude - point.latitude) -
    (start.longitude - point.longitude) * (end.latitude - start.latitude)
  );
  
  const lineLength = calculateDistance(start, end);
  return area / lineLength;
};

// Calculate speed in km/h
const calculateSpeed = (distance, time) => {
  // distance in meters, time in seconds
  const speedMps = distance / time;
  const speedKph = speedMps * 3.6;
  return speedKph;
};

// Detect stationary points
const detectStationaryPoints = (track, threshold = 10, timeThreshold = 300000) => {
  // threshold in meters, timeThreshold in milliseconds (5 minutes)
  const stationarySegments = [];
  let currentSegment = null;

  for (let i = 1; i < track.length; i++) {
    const prev = track[i - 1];
    const curr = track[i];
    
    const distance = calculateDistance(prev, curr);
    const timeDiff = new Date(curr.timestamp) - new Date(prev.timestamp);

    if (distance <= threshold && timeDiff <= timeThreshold) {
      if (!currentSegment) {
        currentSegment = {
          start: prev,
          startIndex: i - 1,
          points: [prev],
        };
      }
      currentSegment.points.push(curr);
      currentSegment.end = curr;
      currentSegment.endIndex = i;
    } else {
      if (currentSegment && currentSegment.points.length > 1) {
        stationarySegments.push(currentSegment);
      }
      currentSegment = null;
    }
  }

  if (currentSegment && currentSegment.points.length > 1) {
    stationarySegments.push(currentSegment);
  }

  return stationarySegments;
};

// Smooth track using moving average
const smoothTrack = (points, windowSize = 3) => {
  const smoothed = [];
  
  for (let i = 0; i < points.length; i++) {
    const start = Math.max(0, i - Math.floor(windowSize / 2));
    const end = Math.min(points.length, i + Math.ceil(windowSize / 2));
    
    const window = points.slice(start, end);
    const avgLat = window.reduce((sum, p) => sum + p.latitude, 0) / window.length;
    const avgLng = window.reduce((sum, p) => sum + p.longitude, 0) / window.length;
    
    smoothed.push({
      ...points[i],
      latitude: avgLat,
      longitude: avgLng,
    });
  }
  
  return smoothed;
};

module.exports = {
  getAddressFromCoordinates,
  getCoordinatesFromAddress,
  calculateDistance,
  isPointInPolygon,
  getBoundingBox,
  calculatePolygonArea,
  findNearestPoint,
  calculateCenter,
  isValidCoordinates,
  degreesToRadians,
  calculateBearing,
  calculateDestination,
  simplifyTrack,
  calculateSpeed,
  detectStationaryPoints,
  smoothTrack,
};