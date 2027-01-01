// Reads recent commits and pull requests of a GitHub repository, for the project page.
const API = "https://api.github.com";
const MINUTE = 60 * 1000;
const cache = new Map();

/** Accepts "owner/name" or a github.com link and returns "owner/name", or null when it is neither. */
export function repoName(value) {
  const match = /^(?:https?:\/\/(?:www\.)?github\.com\/)?([a-z\d](?:[a-z\d-]{0,38}))\/([\w.-]{1,100}?)(?:\.git)?\/?$/i.exec(value.trim());
  return match && ![".", ".."].includes(match[2]) ? match[1] + "/" + match[2] : null;
}

async function github(path) {
  const token = process.env.GITHUB_TOKEN;
  const response = await fetch(API + path, {
    signal: AbortSignal.timeout(8000),
    headers: {
      Accept: "application/vnd.github+json",
      "User-Agent": "niw-api",
      "X-GitHub-Api-Version": "2022-11-28",
      ...(token && { Authorization: "Bearer " + token }),
    },
  });
  if (response.ok) return response.json();
  const limited = response.status === 429 || (response.status === 403 && response.headers.get("x-ratelimit-remaining") === "0");
  throw Object.assign(Error("GitHub answered " + response.status),
    { reason: limited ? "rateLimited" : { 404: "notFound", 409: "empty" }[response.status] ?? "failed" });
}

// The team works on feature branches, so the default branch alone would look idle.
// Take the three branches with the latest pushes and merge their commits.
async function load(repo) {
  const base = "/repos/" + repo;
  const [pushes, pulls] = await Promise.all([
    github(base + "/activity?per_page=30").catch((error) => {
      if (!["failed", "empty"].includes(error.reason)) throw error;
      return []; // Without the push list, show the default branch.
    }),
    github(base + "/pulls?state=all&sort=updated&direction=desc&per_page=5"),
  ]);
  const seen = new Set();
  const branches = [];
  for (const { ref, activity_type } of pushes) {
    if (!ref?.startsWith("refs/heads/") || seen.has(ref)) continue;
    seen.add(ref); // The newest event of a branch decides: a deleted branch has no commits to read.
    if (activity_type !== "branch_deletion" && branches.length < 3) branches.push(ref.slice("refs/heads/".length));
  }
  const lists = await Promise.all((branches.length ? branches : [null]).map(async (branch) => {
    const query = branch ? "&sha=" + encodeURIComponent(branch) : "";
    const commits = await github(base + "/commits?per_page=8" + query).catch((error) => {
      // 409: a new repository without commits. 404 for one branch: it was deleted or renamed, the others still count.
      if (error.reason === "empty" || (branch && error.reason === "notFound")) return [];
      throw error;
    });
    return commits.map((c) => ({
      sha: c.sha,
      message: c.commit.message.split("\n")[0].slice(0, 200),
      author: c.author?.login ?? c.commit.author?.name ?? "",
      date: c.commit.committer?.date ?? c.commit.author?.date,
      branch,
      url: c.html_url,
    }));
  }));
  const commits = [...new Map(lists.flat().reverse().map((c) => [c.sha, c])).values()]
    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date)).slice(0, 8);
  return {
    status: "ready",
    commits,
    pulls: pulls.map((p) => ({
      number: p.number,
      title: p.title,
      author: p.user?.login ?? "",
      state: p.merged_at ? "merged" : p.state === "open" ? "open" : "closed",
      date: p.updated_at,
      url: p.html_url,
    })),
  };
}

/** Never throws: a GitHub problem is a status, so the rest of the project page still works. */
export function githubActivity(repo) {
  const key = repo.toLowerCase();
  const kept = cache.get(key);
  if (kept && kept.until > Date.now()) return kept.answer;
  // Without a token GitHub allows 60 requests an hour, and one load takes up to 5.
  const entry = { until: Date.now() + (process.env.GITHUB_TOKEN ? 2 : 10) * MINUTE };
  entry.answer = load(repo).catch((error) => {
    entry.until = Date.now() + MINUTE;
    return { status: error.reason ?? "failed", commits: [], pulls: [] };
  });
  cache.delete(key);
  cache.set(key, entry);
  if (cache.size > 100) cache.delete(cache.keys().next().value);
  return entry.answer;
}
