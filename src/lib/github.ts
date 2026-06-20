const GITHUB_API_BASE = "https://api.github.com";
const API_VERSION = "2022-11-28";
const RUN_LIMIT = 20;

type WorkflowRun = {
  id: number;
  name: string;
  status: string;
  conclusion: string | null;
  run_duration_ms: number | null;
  created_at: string;
  html_url: string;
  head_branch: string | null;
  event: string;
};

type JobsResponse = {
  jobs?: WorkflowJob[];
};

type WorkflowJob = {
  id: number;
  name: string;
  status: string;
  conclusion: string | null;
};

type WorkflowRunsResponse = {
  workflow_runs?: WorkflowRun[];
};

export type MetricCard = {
  label: string;
  value: string;
  detail: string;
};

export type BuildRunSummary = {
  id: number;
  name: string;
  status: "success" | "failure" | "cancelled" | "timed_out" | "other";
  duration: string;
  url: string;
  branch: string;
  event: string;
  createdAt: Date;
};

type DashboardData = {
  owner: string;
  repo: string;
  generatedAt: Date;
  metrics: MetricCard[];
  runs: BuildRunSummary[];
};

type DashboardError = {
  error: string;
};

function githubHeaders(token?: string) {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": API_VERSION,
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  return headers;
}

async function fetchJson<T>(url: string, token?: string): Promise<T> {
  const response = await fetch(url, {
    headers: githubHeaders(token),
    cache: "no-store",
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(
      `GitHub API request failed (${response.status} ${response.statusText}) for ${url}: ${body}`,
    );
  }

  return (await response.json()) as T;
}

function formatDuration(ms: number) {
  const totalSeconds = Math.max(0, Math.round(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;

  return `${minutes}m ${seconds.toString().padStart(2, "0")}s`;
}

function formatPercent(value: number) {
  return `${(value * 100).toFixed(1)}%`;
}

function toBuildStatus(conclusion: string | null): BuildRunSummary["status"] {
  switch (conclusion) {
    case "success":
      return "success";
    case "failure":
      return "failure";
    case "cancelled":
      return "cancelled";
    case "timed_out":
      return "timed_out";
    default:
      return "other";
  }
}

function isTestRelated(name: string) {
  return /test/i.test(name);
}

export async function getDashboardData(): Promise<DashboardData | DashboardError> {
  const owner = process.env.GITHUB_OWNER?.trim();
  const repo = process.env.GITHUB_REPO?.trim();
  const token = process.env.GITHUB_TOKEN?.trim();

  if (!owner || !repo) {
    return {
      error:
        "Set GITHUB_OWNER and GITHUB_REPO in .env.local before running the app.",
    };
  }

  const runsUrl = `${GITHUB_API_BASE}/repos/${owner}/${repo}/actions/runs?per_page=${RUN_LIMIT}&status=completed`;
  const runsResponse = await fetchJson<WorkflowRunsResponse>(runsUrl, token);
  const completedRuns = (runsResponse.workflow_runs ?? []).filter(
    (run) => run.status === "completed",
  );
  const countedRuns = completedRuns.filter((run) => run.conclusion !== "cancelled");
  const successfulRuns = countedRuns.filter((run) => run.conclusion === "success");
  const failedRuns = countedRuns.filter((run) =>
    run.conclusion === "failure" || run.conclusion === "timed_out",
  );

  const averageDurationMs = countedRuns.length
    ? Math.round(
        countedRuns.reduce(
          (sum, run) => sum + (run.run_duration_ms ?? 0),
          0,
        ) / countedRuns.length,
      )
    : 0;

  const recentRuns = countedRuns.slice(0, 8);
  const testJobBatches = await Promise.all(
    recentRuns.map(async (run) => {
      const jobsUrl = `${GITHUB_API_BASE}/repos/${owner}/${repo}/actions/runs/${run.id}/jobs`;
      const jobsResponse = await fetchJson<JobsResponse>(jobsUrl, token);
      return {
        run,
        jobs: jobsResponse.jobs ?? [],
      };
    }),
  );

  const testJobs = testJobBatches.flatMap(({ run, jobs }) =>
    jobs.filter((job) => isTestRelated(job.name) || isTestRelated(run.name)),
  );
  const completedTestJobs = testJobs.filter(
    (job) => job.status === "completed" && job.conclusion !== null,
  );
  const passingTestJobs = completedTestJobs.filter(
    (job) => job.conclusion === "success",
  );

  const metrics: MetricCard[] = [
    {
      label: "Build success rate",
      value: formatPercent(
        countedRuns.length ? successfulRuns.length / countedRuns.length : 0,
      ),
      detail: `${successfulRuns.length} successful out of ${countedRuns.length} completed runs`,
    },
    {
      label: "Average build duration",
      value: formatDuration(averageDurationMs),
      detail: "Average from the latest completed runs",
    },
    {
      label: "Failed builds",
      value: failedRuns.length.toString(),
      detail: "Completed runs with a failure or timeout conclusion",
    },
    {
      label: "Automated test pass rate",
      value: formatPercent(
        completedTestJobs.length
          ? passingTestJobs.length / completedTestJobs.length
          : 0,
      ),
      detail: completedTestJobs.length
        ? `${passingTestJobs.length} passing out of ${completedTestJobs.length} test jobs`
        : "No test jobs were found in the latest workflow runs",
    },
  ];

  const runs: BuildRunSummary[] = recentRuns.map((run) => ({
    id: run.id,
    name: run.name,
    status: toBuildStatus(run.conclusion),
    duration: formatDuration(run.run_duration_ms ?? 0),
    url: run.html_url,
    branch: run.head_branch ?? "unknown branch",
    event: run.event,
    createdAt: new Date(run.created_at),
  }));

  return {
    owner,
    repo,
    generatedAt: new Date(),
    metrics,
    runs,
  };
}
