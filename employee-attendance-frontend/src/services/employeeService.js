
export const addEmployee = async (employeeData) => {
  const token = localStorage.getItem("token");
  const apiUrl = import.meta.env.VITE_API_URL;

  const response = await fetch(
    // "http://127.0.0.1:8082/api/auth/register"
    `${apiUrl}api/auth/register`,
    {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(employeeData),
    }
  );

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message || "Failed to add employee");
  }

  return response.json();
};
