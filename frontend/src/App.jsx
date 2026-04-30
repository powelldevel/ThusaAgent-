import React from "react";
import { useMemo, useState } from "react";

import { analyzeTaxPdf, streamAudit } from "./api.js";
import Dashboard from "./components/Dashboard.jsx";

const DEFAULT_STEPS = [
  { key: "cipc", label: "CIPC", status: "pending", summary: "Awaiting company verification." },
  { key: "sars", label: "SARS", status: "pending", summary: "Awaiting tax status check." },
  { key: "tax_law", label: "2026 Law Check", status: "pending", summary: "Awaiting local RAG reconciliation." },
  { key: "bbbee", label: "B-BBEE", status: "pending", summary: "Awaiting contributor assessment." },
];

export default function App() {
  const [registrationNumber, setRegistrationNumber] = useState("2024/123456/07");
  const [audit, setAudit] = useState(null);
  const [steps, setSteps] = useState(DEFAULT_STEPS);
  const [activeStep, setActiveStep] = useState(null);
  const [completionScore, setCompletionScore] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [isAnalyzingPdf, setIsAnalyzingPdf] = useState(false);
  const [taxPdfAnalysis, setTaxPdfAnalysis] = useState(null);
  const [thoughtTrace, setThoughtTrace] = useState([]);
  const [error, setError] = useState("");

  const statusText = useMemo(() => {
    if (isRunning && activeStep) return "Agent running";
    if (audit?.overall_status === "tender_ready") return "Tender ready";
    if (audit?.overall_status === "needs_attention") return "Needs attention";
    return "Ready to scan";
  }, [activeStep, audit, isRunning]);

  function mergeSteps(incomingSteps, pdfAnalysis = taxPdfAnalysis) {
    return DEFAULT_STEPS.map((step) => {
      const incomingStep = incomingSteps.find((item) => item.key === step.key) ?? step;
      if (incomingStep.key === "sars" && pdfAnalysis && !incomingStep.tax_pdf_analysis) {
        return {
          ...incomingStep,
          summary: "Tax Clearance PDF analyzed locally. Run audit to compare it with the agent workflow.",
          tax_pdf_analysis: pdfAnalysis,
        };
      }
      return incomingStep;
    });
  }

  async function handleTaxPdf(file) {
    if (!file) return;
    setError("");
    setIsAnalyzingPdf(true);

    try {
      const analysis = await analyzeTaxPdf(file);
      setTaxPdfAnalysis(analysis);
      setSteps((currentSteps) => mergeSteps(currentSteps, analysis));
    } catch (pdfError) {
      setError(pdfError.message);
    } finally {
      setIsAnalyzingPdf(false);
    }
  }

  function downloadAuditReport() {
    if (!audit) return;

    const report = [
      "ThusaAgent Audit Report",
      `Company registration number: ${audit.company_registration_number}`,
      `Overall status: ${audit.overall_status}`,
      `Readiness score: ${audit.readiness_score}%`,
      "",
      "Agent log:",
      ...(audit.logs ?? []).map((item) => `- ${item}`),
      "",
      "Findings:",
      ...audit.steps.map((step) => `- ${step.label}: ${step.status} - ${step.summary}`),
      "",
      "Recommendations:",
      ...audit.recommendations.map((item) => `- ${item}`),
      "",
      "Sources:",
      ...audit.steps.flatMap((step) => step.citations?.map((citation) => `- ${citation.source}: ${citation.url}`) ?? []),
    ].join("\n");

    const blob = new Blob([report], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `thusa-agent-audit-${audit.company_registration_number.replaceAll("/", "-")}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function handleStartAudit(event) {
    event.preventDefault();
    setError("");
    setAudit(null);
    setIsRunning(true);
    setSteps(DEFAULT_STEPS);
    setCompletionScore(0);
    setActiveStep("cipc");
    setThoughtTrace([]);

    try {
      await streamAudit(registrationNumber, (eventData) => {
        if (eventData.type === "progress") {
          setActiveStep(eventData.active_step);
          setCompletionScore(eventData.completion);
          setSteps(mergeSteps(eventData.steps));
          setThoughtTrace(eventData.logs ?? []);
        }

        if (eventData.type === "complete") {
          setAudit(eventData.audit);
          setSteps(mergeSteps(eventData.audit.steps));
          setCompletionScore(100);
          setActiveStep(null);
          setThoughtTrace(eventData.audit.logs ?? []);
        }
      }, taxPdfAnalysis);
    } catch (auditError) {
      setError(auditError.message);
      setActiveStep(null);
    } finally {
      setIsRunning(false);
    }
  }

  return (
    <Dashboard
      activeStep={activeStep}
      audit={audit}
      completionScore={completionScore}
      downloadAuditReport={downloadAuditReport}
      error={error}
      handleStartAudit={handleStartAudit}
      handleTaxPdf={handleTaxPdf}
      isAnalyzingPdf={isAnalyzingPdf}
      isRunning={isRunning}
      registrationNumber={registrationNumber}
      setRegistrationNumber={setRegistrationNumber}
      statusText={statusText}
      steps={steps}
      taxPdfAnalysis={taxPdfAnalysis}
      thoughtTrace={thoughtTrace}
    />
  );
}
