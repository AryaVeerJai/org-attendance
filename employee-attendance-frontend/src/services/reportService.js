
export const fetchAttendanceReport = async () => {
  const token = localStorage.getItem("token");
  const apiUrl = import.meta.env.VITE_API_URL;

  const response = await fetch(
    // "http://127.0.0.1:8082/api/admin/reports/attendance",
    `${apiUrl}api/admin/reports/attendance`,
    {
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    }
  );

  if (!response.ok) {
    throw new Error("Failed to fetch attendance report");
  }

  return response.json();
};
