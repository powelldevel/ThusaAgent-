import { ClipboardCheck, Play, ShieldCheck } from "lucide-react";
import { useMemo, useState } from "react";

import { startAudit } from "./api.js";
import Stepper from "./components/Stepper.jsx";

const DEFAULT_STEPS = [
  { key: "cipc", label: "CIPC", status: "pending", summary: "Awaiting company verification." },
  { key: "sars", label: "SARS", status: "pending", summary: "Awaiting tax status check." },
  { key: "bbbee", label: "B-BBEE", status: "pending", summary: "Awaiting contributor assessment." },
];

export default function App() {
  const [registrationNumber, setRegistrationNumber] = useState("2024/123456/07");
  const [audit, setAudit] = useState(null);
  const [steps, setSteps] = useState(DEFAULT_STEPS);
  const [activeStep, setActiveStep] = useState(null);
  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState("");

  const completionScore = useMemo(() => {
    const complete = steps.filter((step) => ["checked", "ready"].includes(step.status)).length;
    return Math.round((complete / steps.length) * 100);
  }, [steps]);

  async function handleStartAudit(event) {
    event.preventDefault();
    setError("");
    setAudit(null);
    setIsRunning(true);
    setSteps(DEFAULT_STEPS);

    const simulatedProgress = ["cipc", "sars", "bbbee"];
    let timer;

    try {
      for (const key of simulatedProgress) {
        setActiveStep(key);
        await new Promise((resolve) => {
          timer = window.setTimeout(resolve, 260);
        });
      }

      const result = await startAudit(registrationNumber);
      setAudit(result);
      setSteps(result.steps);
      setActiveStep(null);
    } catch (auditError) {
      setError(auditError.message);
      setActiveStep(null);
    } finally {
      window.clearTimeout(timer);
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

          {error ? <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}
        </form>

        <div className="space-y-6">
          <Stepper activeStep={activeStep} steps={steps} />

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
