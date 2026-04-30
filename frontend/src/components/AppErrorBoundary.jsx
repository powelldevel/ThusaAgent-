import { Component } from "react";


export function LoadingFallback() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#020617] px-6 text-white">
      <section className="rounded-2xl border border-white/10 bg-white/10 p-8 text-center shadow-2xl shadow-black/30 backdrop-blur-md">
        <p className="text-xs font-semibold uppercase tracking-[0.32em] text-emerald">ThusaAgent</p>
        <h1 className="mt-4 text-3xl font-thin">Loading secure dashboard...</h1>
        <p className="mt-3 text-sm text-slate-400">Preparing the compliance workspace.</p>
      </section>
    </main>
  );
}


export default class AppErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error) {
    console.error("ThusaAgent render error", error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="flex min-h-screen items-center justify-center bg-[#020617] px-6 text-white">
          <section className="max-w-lg rounded-2xl border border-white/10 bg-white/10 p-8 shadow-2xl shadow-black/30 backdrop-blur-md">
            <p className="text-xs font-semibold uppercase tracking-[0.32em] text-emerald">ThusaAgent</p>
            <h1 className="mt-4 text-3xl font-thin">Loading...</h1>
            <p className="mt-3 text-sm leading-6 text-slate-300">
              The dashboard hit a frontend dependency issue. Refresh the page after the dev server finishes rebuilding.
            </p>
          </section>
        </main>
      );
    }

    return this.props.children;
  }
}
