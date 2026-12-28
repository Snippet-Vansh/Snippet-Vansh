import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const outputPath = resolve(root, "data/github.json");
const token = process.env.GITHUB_TOKEN;

if (!token) {
  console.log("GITHUB_TOKEN is not set; skipping GitHub data fetch.");
  process.exit(0);
}

const config = JSON.parse(await (await import("node:fs/promises")).readFile(resolve(root, "config.json"), "utf8"));
const today = new Date();
const from = new Date(today);
from.setUTCFullYear(from.getUTCFullYear() - 1);
const iso = (date) => date.toISOString().replace(/\.\d{3}Z$/, "Z");
const query = `
  query ProfileData($login: String!, $from: DateTime!, $to: DateTime!) {
    user(login: $login) {
      followers { totalCount }
      contributionsCollection(from: $from, to: $to) {
        totalCommitContributions
        contributionCalendar {
          totalContributions
          weeks {
            contributionDays { date contributionCount weekday }
          }
        }
      }
      repositories(first: 100, ownerAffiliations: OWNER, privacy: PUBLIC, isFork: false) {
        totalCount
        nodes {
          name
          url
          description
          stargazerCount
          primaryLanguage { name color }
          languages(first: 20) {
            edges { size node { name color } }
          }
        }
      }
    }
    pullRequests: search(query: "author:${config.username} type:pr", type: ISSUE, first: 1) {
      issueCount
    }
    issues: search(query: "author:${config.username} type:issue", type: ISSUE, first: 1) {
      issueCount
    }
  }`;

const response = await fetch("https://api.github.com/graphql", {
  method: "POST",
  headers: {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
    "User-Agent": "profile-cards"
  },
  body: JSON.stringify({ query, variables: { login: config.username, from: iso(from), to: iso(today) } })
});

if (!response.ok) {
  throw new Error(`GitHub GraphQL request failed (${response.status}): ${await response.text()}`);
}

const payload = await response.json();
if (payload.errors?.length) {
  throw new Error(`GitHub GraphQL error: ${payload.errors.map((error) => error.message).join("; ")}`);
}

const user = payload.data.user;
if (!user) {
  throw new Error(`GitHub user "${config.username}" was not found.`);
}

const repositories = user.repositories.nodes;
const languageSizes = {};
let stars = 0;
for (const repo of repositories) {
  stars += repo.stargazerCount;
  for (const { size, node } of repo.languages.edges) {
    languageSizes[node.name] = (languageSizes[node.name] ?? 0) + size;
  }
}

const days = user.contributionsCollection.contributionCalendar.weeks.flatMap((week) => week.contributionDays);
let currentStreak = 0;
let currentStreakStart = "";
for (const day of [...days].reverse()) {
  if (day.contributionCount === 0 && currentStreak === 0) continue;
  if (day.contributionCount === 0) break;
  currentStreak += 1;
  currentStreakStart = day.date;
}

let longestStreak = 0;
let streak = 0;
let longestStreakEnd = "";
for (const day of days) {
  if (day.contributionCount > 0) {
    streak += 1;
    if (streak > longestStreak) {
      longestStreak = streak;
      longestStreakEnd = day.date;
    }
  } else {
    streak = 0;
  }
}
const longestStreakStart = longestStreak
  ? new Date(new Date(`${longestStreakEnd}T00:00:00Z`).getTime() - (longestStreak - 1) * 86400000).toISOString().slice(0, 10)
  : "";

const data = {
  fetchedAt: today.toISOString(),
  sample: false,
  followers: user.followers.totalCount,
  commits: user.contributionsCollection.totalCommitContributions,
  pullRequests: payload.data.pullRequests.issueCount,
  issues: payload.data.issues.issueCount,
  stars,
  repositories: user.repositories.totalCount,
  contributions: user.contributionsCollection.contributionCalendar.totalContributions,
  currentStreak,
  currentStreakStart,
  longestStreak,
  longestStreakStart,
  longestStreakEnd,
  contributionDays: days,
  languageSizes,
  projects: repositories
};

await mkdir(dirname(outputPath), { recursive: true });
await writeFile(outputPath, `${JSON.stringify(data, null, 2)}\n`);
console.log(`Saved live GitHub data to ${outputPath}`);
