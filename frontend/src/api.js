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

export async function streamAudit(companyRegNumber, onEvent, taxPdfAnalysis = null) {
  const response = await fetch(`${API_BASE_URL}/api/audit`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      company_reg_number: companyRegNumber,
      tax_pdf_analysis: taxPdfAnalysis,
    }),
  });

  if (!response.ok || !response.body) {
    const message = await response.text();
    throw new Error(message || "Unable to start live audit");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";

    for (const line of lines) {
      if (line.trim()) {
        onEvent(JSON.parse(line));
      }
    }
  }

  if (buffer.trim()) {
    onEvent(JSON.parse(buffer));
  }
}

export async function analyzeTaxPdf(file) {
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch(`${API_BASE_URL}/api/analyze-tax-pdf`, {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    const message = await response.text();
    throw new Error(message || "Unable to analyze Tax Clearance PDF");
  }

  return response.json();
}
