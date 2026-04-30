import { Check, Circle, Loader2 } from "lucide-react";

const DEFAULT_STEPS = [
  { key: "cipc", label: "CIPC", status: "pending", summary: "Awaiting company verification." },
  { key: "sars", label: "SARS", status: "pending", summary: "Awaiting tax status check." },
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

  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
      {mergedSteps.map((step, index) => {
        const isRunning = activeStep === step.key && step.status === "pending";
        const isComplete = ["checked", "ready", "success"].includes(step.status);
        const isFlagged = ["flagged", "manual_review"].includes(step.status);

        return (
          <div
            className={`relative rounded-lg border bg-white p-5 shadow-sm transition ${
              isComplete
                ? "border-emerald/40 shadow-emerald/10"
                : isFlagged
                  ? "border-amber-300"
                  : isRunning
                    ? "border-harbour/40"
                    : "border-slate-200"
            }`}
            key={step.key}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Step {index + 1}
                </p>
                <h3 className="mt-1 text-lg font-semibold text-ink">{step.label}</h3>
              </div>
              <span
                className={`flex h-10 w-10 items-center justify-center rounded-full ${
                  isComplete
                    ? "bg-emerald text-white"
                    : isFlagged
                      ? "bg-amber-100 text-amber-700"
                      : isRunning
                        ? "bg-harbour text-white"
                        : "bg-slate-100 text-slate-400"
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
            <p className="mt-4 text-sm leading-6 text-slate-600">{step.summary}</p>
            {step.tax_pdf_analysis ? (
              <dl className="mt-4 grid gap-2 rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
                <div className="flex items-center justify-between gap-3">
                  <dt className="font-semibold text-slate-500">Tax status</dt>
                  <dd className="text-right font-semibold text-ink">{step.tax_pdf_analysis.tax_compliance_status}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="font-semibold text-slate-500">Expiry date</dt>
                  <dd className="text-right text-ink">{step.tax_pdf_analysis.expiry_date ?? "Not found"}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="font-semibold text-slate-500">PIN</dt>
                  <dd className="text-right text-ink">{step.tax_pdf_analysis.pin ?? "Not found"}</dd>
                </div>
              </dl>
            ) : null}
            {step.reconciliation ? (
              <div className="mt-4 rounded-lg bg-emerald/10 p-3 text-xs leading-5 text-harbour">
                <p className="font-semibold text-ink">RAG reconciliation</p>
                <p className="mt-1">{step.reconciliation.finding}</p>
                <p className="mt-2 font-semibold text-emerald">
                  Verified against {step.reconciliation.citations?.[0]?.source ?? "Local SARS knowledge base"}
                </p>
              </div>
            ) : null}
            <div className="mt-5 text-sm font-semibold text-harbour">{statusLabel(isRunning ? "running" : step.status)}</div>
          </div>
        );
      })}
    </div>
  );
}
