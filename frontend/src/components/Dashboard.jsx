import React from "react";
import { ClipboardCheck, Download, FileUp, Play, ShieldCheck } from "lucide-react";

import Stepper from "./Stepper.jsx";

const cardClass = "rounded-xl border border-slate-800 bg-slate-900 p-6 shadow-xl shadow-black/20";

export default function Dashboard({
  activeStep,
  audit,
  completionScore,
  downloadAuditReport,
  error,
  handleStartAudit,
  handleTaxPdf,
  isAnalyzingPdf,
  isRunning,
  registrationNumber,
  setRegistrationNumber,
  statusText,
  steps,
  taxPdfAnalysis,
  thoughtTrace,
}) {
  return (
    <main className="min-h-screen bg-[#020617] text-white">
      <div className="mx-auto flex max-w-7xl flex-col gap-8 px-5 py-8 md:px-8 animate-in fade-in duration-700 slide-in-from-bottom-4">
        <header className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald text-[#020617]">
                <ShieldCheck className="h-6 w-6" />
              </span>
              <p className="text-xs font-semibold uppercase tracking-[0.28em] text-emerald">ThusaAgent</p>
            </div>
            <h1 className="mt-6 max-w-4xl text-4xl font-light leading-tight text-white md:text-6xl">
              Compliance intelligence.
            </h1>
          </div>
          <section className={`${cardClass} lg:min-w-72`}>
            <p className="text-sm text-slate-300">Audit completion</p>
            <p className="mt-2 text-5xl font-bold text-white">
              {completionScore}%
            </p>
            <p className="mt-1 text-sm font-semibold text-emerald">{statusText}</p>
            <div className="mt-5 h-2 rounded-full bg-white/10">
              <div className="h-2 rounded-full bg-emerald transition-all duration-700" style={{ width: `${completionScore}%` }} />
            </div>
          </section>
        </header>

        <section className="grid auto-rows-min gap-5 lg:grid-cols-12">
          <section className={`${cardClass} lg:col-span-5 lg:row-span-2`}>
            <form onSubmit={handleStartAudit}>
              <div className="flex items-center gap-3">
                <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald/15 text-emerald">
                  <ClipboardCheck className="h-6 w-6" />
                </span>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-400">Hero scan</p>
                  <h2 className="text-3xl font-thin text-white">Compliance Scan</h2>
                </div>
              </div>

              <label className="mt-8 block text-sm font-medium text-slate-300" htmlFor="registration">
                Company registration number
              </label>
              <input
                className="mt-2 w-full rounded-xl border border-slate-800 bg-slate-950 px-4 py-4 text-base text-white outline-none transition placeholder:text-slate-500 focus:border-emerald focus:ring-4 focus:ring-emerald/10"
                id="registration"
                onChange={(event) => setRegistrationNumber(event.target.value)}
                placeholder="2024/123456/07"
                value={registrationNumber}
              />

              <button
                className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald px-5 py-4 font-bold text-[#020617] transition hover:bg-emerald/90 disabled:cursor-not-allowed disabled:opacity-60"
                disabled={isRunning || !registrationNumber.trim()}
                type="submit"
              >
                <Play className="h-4 w-4" />
                {isRunning ? "Running audit" : "Run audit"}
              </button>

              <label
                className="mt-5 flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-700 bg-slate-950 px-4 py-6 text-center transition hover:border-emerald hover:bg-emerald/10"
                htmlFor="tax-pdf"
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                  event.preventDefault();
                  handleTaxPdf(event.dataTransfer.files[0]);
                }}
              >
                <FileUp className="h-7 w-7 text-emerald" />
                <span className="mt-2 text-sm font-bold text-white">
                  {isAnalyzingPdf ? "Analyzing Tax Clearance PDF" : "Upload Tax Clearance PDF"}
                </span>
                <span className="mt-1 text-xs leading-5 text-slate-400">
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
                <div className="mt-4 rounded-xl border border-emerald/20 bg-emerald/10 p-4 text-sm text-emerald">
                  PDF ready: {taxPdfAnalysis.tax_compliance_status} status
                  {taxPdfAnalysis.expiry_date ? `, expires ${taxPdfAnalysis.expiry_date}` : ""}
                  {taxPdfAnalysis.annual_revenue ? `, revenue R${taxPdfAnalysis.annual_revenue.toLocaleString()}` : ""}
                </div>
              ) : null}

              {error ? <p className="mt-4 rounded-xl bg-red-500/10 p-4 text-sm text-red-200">{error}</p> : null}
            </form>
          </section>

          <div className="lg:col-span-7">
            <Stepper activeStep={activeStep} steps={steps} />
          </div>

          {audit ? (
            <section className={`${cardClass} lg:col-span-7`}>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-400">Audit result</p>
                  <h2 className="mt-1 text-4xl font-thin text-white">
                    {audit.overall_status === "tender_ready" ? "Tender ready" : "Needs attention"}
                  </h2>
                </div>
                <span className="rounded-full border border-emerald/20 bg-emerald/10 px-4 py-2 text-sm font-bold text-emerald">
                  {audit.company_registration_number}
                </span>
              </div>
              {completionScore === 100 ? (
                <button
                  className="mt-5 flex items-center justify-center gap-2 rounded-xl bg-emerald px-4 py-3 text-sm font-bold text-[#020617] transition hover:bg-emerald/90"
                  onClick={downloadAuditReport}
                  type="button"
                >
                  <Download className="h-4 w-4" />
                  Download Audit Report
                </button>
              ) : null}
              <div className="mt-5 grid gap-3">
                {audit.recommendations.map((recommendation) => (
                  <p className="rounded-xl border border-slate-800 bg-slate-950 p-4 text-sm leading-6 text-slate-200" key={recommendation}>
                    {recommendation}
                  </p>
                ))}
              </div>
            </section>
          ) : null}

          {thoughtTrace.length ? (
            <section className={`${cardClass} lg:col-span-12`}>
              <div className="flex items-center justify-between gap-4">
                <p className="text-xs font-semibold uppercase tracking-[0.22em] text-emerald">System Terminal</p>
                <span className="h-2 w-2 rounded-full bg-emerald shadow-lg shadow-emerald" />
              </div>
              <div className="mt-4 grid gap-3 font-mono">
                {thoughtTrace.map((traceItem) => (
                  <p className="rounded-xl border border-emerald/10 bg-[#020617]/60 px-4 py-3 text-sm leading-6 text-emerald" key={traceItem}>
                    <span className="text-slate-500">agent@thusa:~$ </span>
                    {traceItem}
                  </p>
                ))}
              </div>
            </section>
          ) : null}
        </section>
      </div>
    </main>
  );
}
