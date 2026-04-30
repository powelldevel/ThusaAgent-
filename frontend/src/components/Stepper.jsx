import React from "react";
import { Check, Circle, Loader2 } from "lucide-react";

const DEFAULT_STEPS = [
  { key: "cipc", label: "CIPC", status: "pending", summary: "Awaiting company verification." },
  { key: "sars", label: "SARS", status: "pending", summary: "Awaiting tax status check." },
  { key: "tax_law", label: "2026 Law Check", status: "pending", summary: "Awaiting local RAG reconciliation." },
  { key: "bbbee", label: "B-BBEE", status: "pending", summary: "Awaiting contributor assessment." },
];

function statusLabel(status) {
  if (status === "success") return "Success";
  if (status === "manual_review") return "Manual Review";
  if (status === "checked") return "Checked";
  if (status === "ready") return "Ready";
  if (status === "flagged") return "Flagged";
  if (status === "running") return "Running";
  return "Pending";
}

export default function Stepper({ steps = DEFAULT_STEPS, activeStep }) {
  const mergedSteps = DEFAULT_STEPS.map((step) => steps.find((item) => item.key === step.key) ?? step);
  const tileSizing = {
    cipc: "lg:col-span-4",
    sars: "lg:col-span-5",
    tax_law: "lg:col-span-7",
    bbbee: "lg:col-span-5",
  };

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      {mergedSteps.map((step, index) => {
        const isRunning = activeStep === step.key && step.status === "pending";
        const isComplete = ["checked", "ready", "success"].includes(step.status);
        const isFlagged = ["flagged", "manual_review"].includes(step.status);

        return (
          <div
            className={`relative min-h-64 rounded-xl border p-5 transition duration-500 animate-in fade-in slide-in-from-bottom-4 ${tileSizing[step.key] ?? "lg:col-span-4"} ${
              isComplete
                ? "border-emerald/40 bg-emerald/10 shadow-lg shadow-emerald/10"
                : isFlagged
                  ? "border-amber-300/40 bg-amber-300/10"
                  : isRunning
                    ? "border-emerald/30 bg-slate-900"
                    : "border-slate-800 bg-slate-900"
            }`}
            key={step.key}
            style={{ animationDelay: `${index * 100}ms` }}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-400">
                  Step {index + 1}
                </p>
                <h3 className="mt-2 text-2xl font-thin text-white">{step.label}</h3>
              </div>
              <span
                className={`flex h-11 w-11 items-center justify-center rounded-full border transition ${
                  isComplete
                    ? "border-emerald/30 bg-emerald text-[#020617] animate-pulse"
                    : isFlagged
                      ? "border-amber-300/40 bg-amber-300/15 text-amber-200"
                      : isRunning
                        ? "border-emerald/30 bg-emerald/15 text-emerald"
                        : "border-white/10 bg-white/10 text-slate-400"
                }`}
              >
                {isRunning ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : isComplete ? (
                  <Check className="h-5 w-5" />
                ) : (
                  <Circle className="h-5 w-5" />
                )}
              </span>
            </div>
            <p className="mt-5 text-sm leading-6 text-slate-300">{step.summary}</p>
            {step.tax_pdf_analysis ? (
              <dl className="mt-4 grid gap-2 rounded-xl border border-slate-800 bg-[#020617]/50 p-3 text-xs text-slate-300">
                <div className="flex items-center justify-between gap-3">
                  <dt className="font-semibold text-slate-400">Tax status</dt>
                  <dd className="text-right font-bold text-white">{step.tax_pdf_analysis.tax_compliance_status}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="font-semibold text-slate-400">Expiry date</dt>
                  <dd className="text-right text-white">{step.tax_pdf_analysis.expiry_date ?? "Not found"}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="font-semibold text-slate-400">PIN</dt>
                  <dd className="text-right text-white">{step.tax_pdf_analysis.pin ?? "Not found"}</dd>
                </div>
              </dl>
            ) : null}
            {step.reconciliation ? (
              <div className="mt-4 rounded-xl border border-emerald/20 bg-emerald/10 p-3 text-xs leading-5 text-emerald">
                <p className="font-bold text-white">RAG reconciliation</p>
                <p className="mt-1">{step.reconciliation.finding}</p>
                <p className="mt-2 font-bold text-emerald">
                  Verified against {step.reconciliation.citations?.[0]?.source ?? "Local SARS knowledge base"}
                </p>
              </div>
            ) : null}
            <div className="mt-5 text-sm font-bold text-emerald">{statusLabel(isRunning ? "running" : step.status)}</div>
          </div>
        );
      })}
    </div>
  );
}
