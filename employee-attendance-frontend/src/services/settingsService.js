const API_URL = import.meta.env.VITE_API_URL + "api/admin/settings";
// const API_URL = "http://127.0.0.1:8082/api/admin/settings";


export const getSettings = async () => {
  const token = localStorage.getItem("token");

  const res = await fetch(API_URL, {
    headers: {
      "Authorization": `Bearer ${token}`,
    },
  });

  if (!res.ok) {
    throw new Error("Failed to fetch settings");
  }

  return res.json();
};

export const saveSettings = async (settings) => {
  const token = localStorage.getItem("token");

  const res = await fetch(API_URL, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(settings),
  });

  if (!res.ok) {
    throw new Error("Failed to save settings");
  }

  return res.json();
};
