import React, { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';

const apiUrl = import.meta.env.VITE_API_URL;

const EmployeeLiveMap = () => {
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchLiveLocations();
  }, []);

  const fetchLiveLocations = async () => {
    try {
      const token = localStorage.getItem('token');

      const res = await fetch(
        // `${process.env.REACT_APP_API_URL}/api/location/live`,
        `${apiUrl}api/location/live`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await res.json();
      setEmployees(data.data.locations);
    } catch (error) {
      console.error('Error fetching live locations', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <p>Loading map...</p>;

  return (
    <MapContainer
      center={[20.5937, 78.9629]} // India center
      zoom={5}
      style={{ height: '80vh', width: '100%' }}
    >
      <TileLayer
        attribution="&copy; OpenStreetMap contributors"
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />

      {employees.map(emp => {
        if (!emp.location) return null;

        const [lng, lat] = emp.location.coordinates;

        return (
          <Marker key={emp._id} position={[lat, lng]}>
            <Popup>
              <strong>{emp.name}</strong>
              <br />
              Employee ID: {emp.employeeId}
              <br />
              Department: {emp.department}
              <br />
              Position: {emp.position}
              <br />
              Status:{' '}
              <span style={{ color: emp.isOnline ? 'green' : 'red' }}>
                {emp.isOnline ? 'Online' : 'Offline'}
              </span>
              <br />
              Last Seen:{' '}
              {emp.lastSeen
                ? new Date(emp.lastSeen).toLocaleString()
                : 'N/A'}
            </Popup>
          </Marker>
        );
      })}
    </MapContainer>
  );
};

export default EmployeeLiveMap;
