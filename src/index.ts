import { Hono } from "hono";

const app = new Hono();

interface ContributionDay {
  date: string;
  contributionCount: number;
}

interface ContributionWeek {
  contributionDays: ContributionDay[];
}

interface ContributionsCollection {
  contributionCalendar: {
    totalContributions: number;
    weeks: ContributionWeek[];
  };
}

interface GraphQLResponse {
  data?: {
    user: {
      contributionsCollection: ContributionsCollection;
    };
  };
  errors?: { message: string }[];
}

function calculateStreakFromCalendar(weeks: ContributionWeek[]): {
  currentStreak: number;
  longestStreak: number;
  lastContributionDate: string | null;
} {
  const contributionDates = new Set<string>();

  for (const week of weeks) {
    for (const day of week.contributionDays) {
      if (day.contributionCount > 0) {
        contributionDates.add(day.date);
      }
    }
  }

  const sortedDates = Array.from(contributionDates).sort();

  if (sortedDates.length === 0) {
    return { currentStreak: 0, longestStreak: 0, lastContributionDate: null };
  }

  let longestStreak = 0;
  let currentRun = 1;

  for (let i = 1; i < sortedDates.length; i++) {
    const prev = new Date(sortedDates[i - 1]);
    const curr = new Date(sortedDates[i]);
    const diffDays = Math.floor(
      (curr.getTime() - prev.getTime()) / (1000 * 60 * 60 * 24),
    );

    if (diffDays === 1) {
      currentRun++;
    } else {
      longestStreak = Math.max(longestStreak, currentRun);
      currentRun = 1;
    }
  }
  longestStreak = Math.max(longestStreak, currentRun);

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const lastDate = new Date(sortedDates[sortedDates.length - 1]);
  lastDate.setHours(0, 0, 0, 0);

  let streak = 0;
  let checkDate = new Date(today);
  checkDate.setHours(0, 0, 0, 0);

  const lastDateStr = lastDate.toISOString().split("T")[0];
  const todayStr = checkDate.toISOString().split("T")[0];

  if (lastDateStr !== todayStr) {
    const yesterday = new Date(checkDate);
    yesterday.setDate(yesterday.getDate() - 1);
    if (lastDateStr !== yesterday.toISOString().split("T")[0]) {
      return {
        currentStreak: 0,
        longestStreak,
        lastContributionDate: lastDateStr,
      };
    }
    checkDate = yesterday;
  }

  while (true) {
    const dateStr = checkDate.toISOString().split("T")[0];
    if (contributionDates.has(dateStr)) {
      streak++;
      checkDate.setDate(checkDate.getDate() - 1);
    } else {
      break;
    }
  }

  return {
    currentStreak: streak,
    longestStreak,
    lastContributionDate: lastDateStr,
  };
}

function getSvg(content: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="500" height="200" viewBox="0 0 500 200">
    <defs>
      <linearGradient id="cardGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" style="stop-color:#1a1a1a"/>
        <stop offset="100%" style="stop-color:#000"/>
      </linearGradient>
    </defs>
    ${content}
  </svg>`;
}

app.get("/", async (c) => {
  const username = process.env.GITHUB_USERNAME;
  const token = process.env.GITHUB_TOKEN;

  if (!username) {
    const content = `
      <rect width="500" height="200" fill="#ffffff"/>
      <rect x="10" y="10" width="480" height="180" rx="12" fill="url(#cardGrad)"/>
      <text x="250" y="95" font-family="Segoe UI, sans-serif" font-size="20" font-weight="600" fill="#3b82f6" text-anchor="middle">GitHub Streak</text>
      <text x="250" y="120" font-family="Segoe UI, sans-serif" font-size="14" fill="#888888" text-anchor="middle">Set GITHUB_USERNAME env variable</text>
    `;
    return c.text(getSvg(content), 200, {
      "Cache-Control": "public, max-age=3600",
      "Content-Type": "image/svg+xml",
    });
  }

  if (!token) {
    const content = `
      <rect width="500" height="200" fill="#ffffff"/>
      <rect x="10" y="10" width="480" height="180" rx="12" fill="url(#cardGrad)"/>
      <text x="250" y="95" font-family="Segoe UI, sans-serif" font-size="20" font-weight="600" fill="#3b82f6" text-anchor="middle">GitHub Streak</text>
      <text x="250" y="120" font-family="Segoe UI, sans-serif" font-size="14" fill="#888888" text-anchor="middle">Set GITHUB_TOKEN env variable</text>
    `;
    return c.text(getSvg(content), 200, {
      "Cache-Control": "public, max-age=3600",
      "Content-Type": "image/svg+xml",
    });
  }

  const query = `
    query($username: String!) {
      user(login: $username) {
        contributionsCollection {
          contributionCalendar {
            totalContributions
            weeks {
              contributionDays {
                date
                contributionCount
              }
            }
          }
        }
      }
    }
  `;

  const graphqlRes = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query, variables: { username } }),
  });

  const graphqlData = (await graphqlRes.json()) as GraphQLResponse;

  if (graphqlData.errors) {
    const content = `
      <rect width="500" height="200" fill="#ffffff"/>
      <rect x="10" y="10" width="480" height="180" rx="12" fill="url(#cardGrad)"/>
      <text x="250" y="95" font-family="Segoe UI, sans-serif" font-size="20" font-weight="600" fill="#3b82f6" text-anchor="middle">GitHub Streak</text>
      <text x="250" y="120" font-family="Segoe UI, sans-serif" font-size="14" fill="#888888" text-anchor="middle">User not found: ${username}</text>
    `;
    return c.text(getSvg(content), 200, {
      "Cache-Control": "public, max-age=3600",
      "Content-Type": "image/svg+xml",
    });
  }

  const calendar =
    graphqlData.data?.user?.contributionsCollection?.contributionCalendar;
  const weeks = calendar?.weeks || [];
  const totalContributions = calendar?.totalContributions || 0;
  const streak = calculateStreakFromCalendar(weeks);

  const content = `
    <rect width="500" height="200" fill="#ffffff"/>
    <rect x="10" y="10" width="480" height="180" rx="12" fill="#000000"/>
    <line x1="180" y1="60" x2="180" y2="140" stroke="#333333" stroke-width="1"/>
    <line x1="320" y1="60" x2="320" y2="140" stroke="#333333" stroke-width="1"/>
    <text x="95" y="98" font-family="Segoe UI, sans-serif" font-size="36" font-weight="bold" fill="#ffffff" text-anchor="middle">${totalContributions}</text>
    <text x="95" y="122" font-family="Segoe UI, sans-serif" font-size="11" fill="#666666" text-anchor="middle">all time</text>
    <text x="250" y="98" font-family="Segoe UI, sans-serif" font-size="36" font-weight="bold" fill="#3b82f6" text-anchor="middle">${streak.currentStreak}</text>
    <text x="250" y="122" font-family="Segoe UI, sans-serif" font-size="11" fill="#666666" text-anchor="middle">current</text>
    <text x="405" y="98" font-family="Segoe UI, sans-serif" font-size="36" font-weight="bold" fill="#888888" text-anchor="middle">${streak.longestStreak}</text>
    <text x="405" y="122" font-family="Segoe UI, sans-serif" font-size="11" fill="#666666" text-anchor="middle">longest</text>
  `;

  return c.text(getSvg(content), 200, {
    "Cache-Control": "public, max-age=3600",
    "Content-Type": "image/svg+xml",
  });
});

export default app;
