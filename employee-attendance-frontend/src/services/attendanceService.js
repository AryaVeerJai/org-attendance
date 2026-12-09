export const markAttendance = async (attendanceData) => {
  const token = localStorage.getItem("token");
  const apiUrl = import.meta.env.VITE_API_URL;

  try {
    const response = await fetch(`${apiUrl}api/attendance/mark`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        "x-device-id": "WEB_APP",
      },
      body: JSON.stringify(attendanceData),
    });

    const text = await response.text();
    const data = text ? JSON.parse(text) : null;

    if (!response.ok) {
      throw new Error(data?.message || "Failed to mark attendance");
    }

    return data;
  } catch (error) {
    console.error("markAttendance error:", error);
    throw error;
  }
};


export const getCurrentStatus = async () => {
  const apiUrl = import.meta.env.VITE_API_URL;
  const token = localStorage.getItem("token");

  try {
    const response = await fetch(`${apiUrl}api/attendance/current-status`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        "x-device-id": "WEB_APP",
      },
    });

    if (!response.ok) {
      console.error("Current status API error:", response.status);
      return {
        isClockedIn: false,
        isClockedOut: false,
        currentRecord: null,
      };
    }

    const data = await response.json();
    const payload = data?.data || {};

    const attendanceStatus = payload?.currentRecord?.attendanceStatus;

    return {
      isClockedIn: Boolean(payload?.isClockedIn),
      isClockedOut: attendanceStatus === "clocked_out",
      currentRecord: payload?.currentRecord || null,
    };
  } catch (error) {
    console.error("Error getting current status:", error);
    return {
      isClockedIn: false,
      isClockedOut: false,
      currentRecord: null,
    };
  }
};

export const updateAddress = async (attendanceId, address) => {
  const apiUrl = import.meta.env.VITE_API_URL;
  const token = localStorage.getItem("token");

  try {
    const response = await fetch(`${apiUrl}api/attendance/${attendanceId}`, {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        clockInAddress: address
      })
    });

    if (!response.ok) {
      throw new Error(data?.message || "Failed to mark attendance");
    }

    const data = await response.json();

    return {
      success: true,
      data: data?.data || null,
    };
  } catch (error) {
    console.error("Error getting current status:", error);
    return {
      isClockedIn: false,
      isClockedOut: false,
      currentRecord: null,
    };
  }
};
