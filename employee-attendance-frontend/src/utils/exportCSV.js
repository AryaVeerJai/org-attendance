import Papa from "papaparse";

export const exportCSV = (locations) => {
  const csv = Papa.unparse(
    locations.map(l => ({
      latitude: l.lat,
      longitude: l.lng,
      time: l.time.toISOString(),
    }))
  );

  const blob = new Blob([csv], { type: "text/csv" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = "location-history.csv";
  link.click();
};
