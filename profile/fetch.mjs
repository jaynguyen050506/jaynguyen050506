import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const CONFIG_PATH = path.join(__dirname, "config.json");
const DATA_DIR = path.join(__dirname, "data");
const OUTPUT_PATH = path.join(DATA_DIR, "github.json");

const LEVEL_MAP = {
  NONE: 0,
  FIRST_QUARTILE: 1,
  SECOND_QUARTILE: 2,
  THIRD_QUARTILE: 3,
  FOURTH_QUARTILE: 4,
};

const QUERY = `
query($login: String!) {
  user(login: $login) {
    login
    followers {
      totalCount
    }
    contributionsCollection {
      totalCommitContributions
      restrictedContributionsCount
      totalPullRequestContributions
      totalIssueContributions
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays {
            date
            contributionCount
            contributionLevel
          }
        }
      }
    }
    pullRequests {
      totalCount
    }
    issues {
      totalCount
    }
    repositories(
      first: 100
      ownerAffiliations: OWNER
      isFork: false
      privacy: PUBLIC
      orderBy: { field: UPDATED_AT, direction: DESC }
    ) {
      totalCount
      nodes {
        name
        stargazerCount
        languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
          edges {
            size
            node {
              name
              color
            }
          }
        }
      }
    }
  }
}
`;

function computeStreaks(days) {
  if (!days.length) {
    return {
      total: 0,
      totalRange: "",
      current: 0,
      currentRange: "",
      longest: 0,
      longestRange: "",
      longestDates: [],
    };
  }

  let total = 0;
  let longest = 0;
  let longestStart = null;
  let longestEnd = null;
  let longestDates = [];

  let run = 0;
  let runStart = null;
  let runDates = [];

  for (const day of days) {
    total += day.count;
    if (day.count > 0) {
      if (run === 0) {
        runStart = day.date;
        runDates = [];
      }
      run += 1;
      runDates.push(day.date);
      if (run >= longest) {
        longest = run;
        longestStart = runStart;
        longestEnd = day.date;
        longestDates = [...runDates];
      }
    } else {
      run = 0;
      runStart = null;
      runDates = [];
    }
  }

  // Current streak: count backwards from today, or from yesterday if today has 0 commits so far
  let endIdx = days.length - 1;
  if (endIdx > 0 && days[endIdx].count === 0 && days[endIdx - 1].count > 0) {
    endIdx -= 1;
  }
  let current = 0;
  let currentStart = null;
  let currentEnd = null;
  for (let i = endIdx; i >= 0; i -= 1) {
    if (days[i].count > 0) {
      if (current === 0) currentEnd = days[i].date;
      current += 1;
      currentStart = days[i].date;
    } else {
      break;
    }
  }

  const fmt = (iso) => {
    if (!iso) return "—";
    const d = new Date(`${iso}T00:00:00Z`);
    return d.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      timeZone: "UTC",
    });
  };
  const fmtShort = (iso) => {
    if (!iso) return "—";
    const d = new Date(`${iso}T00:00:00Z`);
    return d.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    });
  };

  return {
    total,
    totalRange: `${fmt(days[0].date)} - ${fmt(days[days.length - 1].date)}`,
    current,
    currentRange:
      current > 0 ? `${fmtShort(currentStart)} - ${fmtShort(currentEnd)}` : "No active streak",
    longest,
    longestRange:
      longest > 0 ? `${fmtShort(longestStart)} - ${fmtShort(longestEnd)}` : "No streak yet",
    longestDates,
  };
}

async function main() {
  const token = process.env.GITHUB_TOKEN?.trim();
  if (!token) {
    console.log("No GITHUB_TOKEN set; skipping GitHub API fetch (cards will use sample data).");
    return;
  }

  const config = JSON.parse(await fs.readFile(CONFIG_PATH, "utf8"));
  const username = config.username;

  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "User-Agent": `${username}-profile-cards`,
    },
    body: JSON.stringify({ query: QUERY, variables: { login: username } }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`GitHub GraphQL error ${res.status}: ${body}`);
  }

  const json = await res.json();
  if (json.errors?.length) {
    throw new Error(`GitHub GraphQL errors: ${JSON.stringify(json.errors)}`);
  }

  const user = json.data?.user;
  if (!user) {
    throw new Error(`GitHub user "${username}" not found.`);
  }

  const cc = user.contributionsCollection;
  const weeks = cc.contributionCalendar.weeks.map((week) =>
    week.contributionDays.map((day) => ({
      date: day.date,
      count: day.contributionCount,
      level: LEVEL_MAP[day.contributionLevel] ?? 0,
    }))
  );
  const flatDays = weeks.flat();

  const repoNodes = user.repositories.nodes ?? [];
  const stars = repoNodes.reduce((sum, repo) => sum + (repo.stargazerCount ?? 0), 0);

  const langTotals = new Map();
  for (const repo of repoNodes) {
    for (const edge of repo.languages?.edges ?? []) {
      const name = edge.node?.name;
      if (!name) continue;
      langTotals.set(name, (langTotals.get(name) ?? 0) + (edge.size ?? 0));
    }
  }

  const totalBytes = [...langTotals.values()].reduce((a, b) => a + b, 0);
  const sortedLangs = [...langTotals.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([name, bytes]) => ({
      name,
      bytes,
      pct: totalBytes > 0 ? (bytes / totalBytes) * 100 : 0,
    }));

  const streak = computeStreaks(flatDays);
  const commits =
    (cc.totalCommitContributions ?? 0) + (cc.restrictedContributionsCount ?? 0);

  const output = {
    fetchedAt: new Date().toISOString(),
    username: user.login,
    stats: {
      commits,
      prs: Math.max(user.pullRequests?.totalCount ?? 0, cc.totalPullRequestContributions ?? 0),
      issues: Math.max(user.issues?.totalCount ?? 0, cc.totalIssueContributions ?? 0),
      stars,
      repos: user.repositories?.totalCount ?? repoNodes.length,
      followers: user.followers?.totalCount ?? 0,
    },
    languages: sortedLangs,
    calendar: {
      totalContributions: cc.contributionCalendar.totalContributions,
      weeks,
    },
    streak,
  };

  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(OUTPUT_PATH, JSON.stringify(output, null, 2) + "\n", "utf8");
  console.log(
    `Fetched GitHub data for @${user.login}: ${output.stats.commits} commits, ${output.stats.repos} repos, ${sortedLangs.length} languages -> ${path.relative(ROOT, OUTPUT_PATH)}`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
