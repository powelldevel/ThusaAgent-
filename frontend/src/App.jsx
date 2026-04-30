import { ClipboardCheck, Download, FileUp, Play, ShieldCheck } from "lucide-react";
import { useMemo, useState } from "react";

import { analyzeTaxPdf, streamAudit } from "./api.js";
import Stepper from "./components/Stepper.jsx";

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
    <main className="min-h-screen bg-slate-50 text-ink">
      <section className="bg-midnight text-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-8 px-6 py-8 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-emerald text-midnight">
                <ShieldCheck className="h-6 w-6" />
              </span>
              <p className="text-sm font-semibold uppercase tracking-widest text-mint">ThusaAgent</p>
            </div>
            <h1 className="mt-5 max-w-3xl text-4xl font-bold leading-tight md:text-5xl">
              Tender-readiness command center for South African SMEs
            </h1>
          </div>
          <div className="rounded-lg border border-white/10 bg-white/10 p-5">
            <p className="text-sm text-slate-200">Audit completion</p>
            <p className="mt-2 text-4xl font-bold">{completionScore}%</p>
            <p className="mt-1 text-sm font-semibold text-mint">{statusText}</p>
            <div className="mt-4 h-2 w-56 rounded-full bg-white/15">
              <div className="h-2 rounded-full bg-emerald transition-all" style={{ width: `${completionScore}%` }} />
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-7xl gap-6 px-6 py-8 lg:grid-cols-[360px_1fr]">
        <form className="rounded-lg border border-slate-200 bg-white p-6 shadow-fintech" onSubmit={handleStartAudit}>
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald/10 text-emerald">
              <ClipboardCheck className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-semibold text-slate-500">Start New Audit</p>
              <h2 className="text-xl font-bold text-ink">Compliance scan</h2>
            </div>
          </div>

          <label className="mt-6 block text-sm font-semibold text-slate-700" htmlFor="registration">
            Company registration number
          </label>
          <input
            className="mt-2 w-full rounded-lg border border-slate-200 px-4 py-3 text-base outline-none transition focus:border-emerald focus:ring-4 focus:ring-emerald/10"
            id="registration"
            onChange={(event) => setRegistrationNumber(event.target.value)}
            placeholder="2024/123456/07"
            value={registrationNumber}
          />

          <button
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-lg bg-emerald px-4 py-3 font-semibold text-midnight transition hover:bg-mint disabled:cursor-not-allowed disabled:opacity-60"
            disabled={isRunning || !registrationNumber.trim()}
            type="submit"
          >
            <Play className="h-4 w-4" />
            {isRunning ? "Running audit" : "Run audit"}
          </button>

          <label
            className="mt-5 flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-5 text-center transition hover:border-emerald hover:bg-emerald/5"
            htmlFor="tax-pdf"
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              handleTaxPdf(event.dataTransfer.files[0]);
            }}
          >
            <FileUp className="h-6 w-6 text-harbour" />
            <span className="mt-2 text-sm font-semibold text-ink">
              {isAnalyzingPdf ? "Analyzing Tax Clearance PDF" : "Upload Tax Clearance PDF"}
            </span>
            <span className="mt-1 text-xs leading-5 text-slate-500">
              Drop a PDF here or choose one from this machine.
            </span>
            <input
              accept="application/pdf"
              className="hidden"
              id="tax-pdf"
              onChange={(event) => handleTaxPdf(event.target.files[0])}
              type="file"
            />
          </label>

          {taxPdfAnalysis ? (
            <div className="mt-4 rounded-lg bg-emerald/10 p-3 text-sm text-harbour">
              PDF ready: {taxPdfAnalysis.tax_compliance_status} status
              {taxPdfAnalysis.expiry_date ? `, expires ${taxPdfAnalysis.expiry_date}` : ""}
              {taxPdfAnalysis.annual_revenue ? `, revenue R${taxPdfAnalysis.annual_revenue.toLocaleString()}` : ""}
            </div>
          ) : null}

          {error ? <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}
        </form>

        <div className="space-y-6">
          <Stepper activeStep={activeStep} steps={steps} />

          {thoughtTrace.length ? (
            <section className="rounded-lg border border-slate-200 bg-white p-6">
              <p className="text-sm font-semibold uppercase tracking-wider text-slate-500">Thought Trace</p>
              <div className="mt-4 grid gap-3">
                {thoughtTrace.map((traceItem) => (
                  <p className="rounded-lg bg-midnight px-4 py-3 text-sm leading-6 text-mint" key={traceItem}>
                    {traceItem}
                  </p>
                ))}
              </div>
            </section>
          ) : null}

          {audit ? (
            <section className="rounded-lg border border-slate-200 bg-white p-6">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-semibold uppercase tracking-wider text-slate-500">Audit result</p>
                  <h2 className="mt-1 text-2xl font-bold text-ink">
                    {audit.overall_status === "tender_ready" ? "Tender ready" : "Needs attention"}
                  </h2>
                </div>
                <span className="rounded-full bg-emerald/10 px-4 py-2 text-sm font-semibold text-emerald">
                  {audit.company_registration_number}
                </span>
              </div>
              {completionScore === 100 ? (
                <button
                  className="mt-5 flex items-center justify-center gap-2 rounded-lg bg-midnight px-4 py-3 text-sm font-semibold text-white transition hover:bg-harbour"
                  onClick={downloadAuditReport}
                  type="button"
                >
                  <Download className="h-4 w-4" />
                  Download Audit Report
                </button>
              ) : null}
              <div className="mt-5 grid gap-3">
                {audit.recommendations.map((recommendation) => (
                  <p className="rounded-lg bg-slate-50 p-4 text-sm leading-6 text-slate-700" key={recommendation}>
                    {recommendation}
                  </p>
                ))}
              </div>
            </section>
          ) : null}
        </div>
      </section>
    </main>
  );
}
