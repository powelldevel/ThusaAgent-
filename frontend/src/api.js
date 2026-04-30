const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "http://127.0.0.1:8000";

export async function startAudit(companyRegistrationNumber) {
  const response = await fetch(`${API_BASE_URL}/api/v1/audit`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      company_registration_number: companyRegistrationNumber,
    }),
  });

  if (!response.ok) {
    const message = await response.text();
    throw new Error(message || "Unable to start audit");
  }

  return response.json();
}
