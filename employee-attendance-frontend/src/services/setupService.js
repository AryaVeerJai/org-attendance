
const apiUrl = import.meta.env.VITE_API_URL;

const getApiBase = () => {
  return `${apiUrl.replace(/\/+$/, "")}/`;
};

export const getSetupStatus = async () => {
  const response = await fetch(
    `${getApiBase()}api/setup/status`
  );

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.message || "Unable to check setup status");
  }

  return result;
};

export const initializeOrganisation = async (formData) => {
  const response = await fetch(
    `${getApiBase()}api/setup/initialize`,
    {
      method: "POST",
      body: formData,
    }
  );

  const result = await response.json();

  if (!response.ok) {
    throw new Error(
      result.message || "Organisation setup failed"
    );
  }

  return result;
};
