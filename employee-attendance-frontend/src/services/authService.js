const apiUrl = import.meta.env.VITE_API_URL;
export const loginUser = async (data) => {
    // console.log("Login data:", data);
  // Replace with your backend API
  // const response = await fetch("http://127.0.0.1:8082/api/auth/login", {
  const response = await fetch(`${apiUrl}api/auth/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(data),
  });
  // console.log("Login response status:", response);

  if (!response.ok) {
    throw new Error("Login failed");
  }

  return response.json();
};


export const loginWebUser = async (data) => {
  // console.log(data)
  const response = await fetch(`${apiUrl}api/auth/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(data),
  });
  // console.log("Login response status:", response);

  if (!response.ok) {
    throw new Error("Login failed");
  }

  return response.json();
};