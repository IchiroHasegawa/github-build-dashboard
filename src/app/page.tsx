import {
  getDashboardData,
  type BuildRunSummary,
  type MetricCard,
} from "@/lib/github";

export const dynamic = "force-dynamic";

function relativeTime(date: Date) {
  const deltaSeconds = Math.round((date.getTime() - Date.now()) / 1000);
  const absSeconds = Math.abs(deltaSeconds);
  const units: Array<[Intl.RelativeTimeFormatUnit, number]> = [
    ["year", 60 * 60 * 24 * 365],
    ["month", 60 * 60 * 24 * 30],
    ["day", 60 * 60 * 24],
    ["hour", 60 * 60],
    ["minute", 60],
    ["second", 1],
  ];

  for (const [unit, secondsPerUnit] of units) {
    if (absSeconds >= secondsPerUnit || unit === "second") {
      return new Intl.RelativeTimeFormat("en", { numeric: "auto" }).format(
        Math.round(deltaSeconds / secondsPerUnit),
        unit,
      );
    }
  }

  return "just now";
}

function buildBadgeClass(status: BuildRunSummary["status"]) {
  switch (status) {
    case "success":
      return "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-400/30";
    case "failure":
      return "bg-rose-500/15 text-rose-300 ring-1 ring-rose-400/30";
    case "timed_out":
      return "bg-amber-500/15 text-amber-300 ring-1 ring-amber-400/30";
    default:
      return "bg-slate-500/15 text-slate-200 ring-1 ring-slate-400/30";
  }
}

function StatCard({ metric }: { metric: MetricCard }) {
  return (
    <section className="rounded-2xl border border-white/10 bg-white/5 p-5 shadow-lg shadow-black/10 backdrop-blur">
      <p className="text-sm text-slate-300">{metric.label}</p>
      <div className="mt-2 flex items-end justify-between gap-4">
        <div>
          <p className="text-3xl font-semibold text-white">{metric.value}</p>
          <p className="mt-1 text-sm text-slate-400">{metric.detail}</p>
        </div>
        <span className="rounded-full bg-sky-400/10 px-3 py-1 text-xs font-medium text-sky-200 ring-1 ring-sky-400/20">
          GitHub API
        </span>
      </div>
    </section>
  );
}

export default async function Home() {
  const data = await getDashboardData();

  if ("error" in data) {
    return (
      <main className="min-h-screen bg-slate-950 px-6 py-10 text-slate-100">
        <div className="mx-auto max-w-4xl rounded-3xl border border-rose-500/30 bg-rose-500/10 p-8">
          <p className="text-sm uppercase tracking-[0.3em] text-rose-200">
            Dashboard unavailable
          </p>
          <h1 className="mt-3 text-3xl font-semibold">GitHub data could not be loaded</h1>
          <p className="mt-4 max-w-2xl text-slate-200">{data.error}</p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top,_#1e293b_0,_#020617_55%)] px-6 py-10 text-slate-100">
      <div className="mx-auto max-w-7xl space-y-8">
        <header className="rounded-3xl border border-white/10 bg-white/5 p-8 shadow-2xl shadow-black/20 backdrop-blur">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="text-sm uppercase tracking-[0.35em] text-sky-200">
                GitHub Actions dashboard
              </p>
              <h1 className="mt-3 text-4xl font-semibold tracking-tight">
                {data.owner}/{data.repo}
              </h1>
              <p className="mt-4 max-w-3xl text-slate-300">
                Build success, average duration, failed builds, and automated test
                pass rate from the latest completed workflow runs.
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-slate-300">
              Updated {relativeTime(data.generatedAt)}
            </div>
          </div>
        </header>

        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {data.metrics.map((metric) => (
            <StatCard key={metric.label} metric={metric} />
          ))}
        </section>

        <section className="grid gap-6 lg:grid-cols-[1.7fr_1fr]">
          <div className="rounded-3xl border border-white/10 bg-white/5 p-6 shadow-lg shadow-black/10 backdrop-blur">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-xl font-semibold">Recent workflow runs</h2>
                <p className="mt-1 text-sm text-slate-400">
                  Latest completed builds from GitHub Actions.
                </p>
              </div>
              <span className="rounded-full bg-white/10 px-3 py-1 text-xs text-slate-300">
                {data.runs.length} runs
              </span>
            </div>

            <div className="mt-6 space-y-3">
              {data.runs.map((run) => (
                <a
                  key={run.id}
                  href={run.url}
                  target="_blank"
                  rel="noreferrer"
                  className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-slate-900/60 p-4 transition hover:border-sky-400/30 hover:bg-slate-900"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-medium text-white">{run.name}</p>
                      <p className="text-sm text-slate-400">
                        {run.branch} • {run.event}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wide ${buildBadgeClass(
                        run.status,
                      )}`}
                    >
                      {run.status.replace("_", " ")}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-4 text-sm text-slate-400">
                    <span>Started {relativeTime(run.createdAt)}</span>
                    <span>Duration {run.duration}</span>
                  </div>
                </a>
              ))}
            </div>
          </div>

          <aside className="space-y-6">
            <div className="rounded-3xl border border-white/10 bg-white/5 p-6 shadow-lg shadow-black/10 backdrop-blur">
              <h2 className="text-xl font-semibold">Setup</h2>
              <p className="mt-2 text-sm text-slate-400">
                The dashboard reads from the GitHub API. Set these environment
                variables before running the app:
              </p>
              <div className="mt-4 space-y-2 text-sm text-slate-200">
                <p>
                  <code className="rounded bg-black/30 px-2 py-1">GITHUB_OWNER</code>
                </p>
                <p>
                  <code className="rounded bg-black/30 px-2 py-1">GITHUB_REPO</code>
                </p>
                <p>
                  <code className="rounded bg-black/30 px-2 py-1">GITHUB_TOKEN</code>
                </p>
              </div>
            </div>

            <div className="rounded-3xl border border-white/10 bg-white/5 p-6 shadow-lg shadow-black/10 backdrop-blur">
              <h2 className="text-xl font-semibold">Metric source</h2>
              <p className="mt-2 text-sm text-slate-400">
                Build success rate and failed builds come from the latest completed
                workflow runs. Test pass rate is calculated from jobs with{" "}
                <code className="rounded bg-black/30 px-1.5 py-0.5">test</code> in the
                job or workflow name.
              </p>
            </div>
          </aside>
        </section>
      </div>
    </main>
  );
}
