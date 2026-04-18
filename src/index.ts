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

app.get("/", async (c) => {
  const username = process.env.GITHUB_USERNAME;
  const token = process.env.GITHUB_TOKEN;

  if (!username) {
    return c.html(`<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>GitHub Streak</title>
  <style>
    * { margin: 0; padding: 0; }
    body {
      width: 400px;
      height: 200px;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .card {
      width: 380px;
      height: 180px;
      background: #000;
      border-radius: 8px;
      display: flex;
      flex-direction: column;
      justify-content: center;
      align-items: center;
      font-family: 'Segoe UI', sans-serif;
      color: #fff;
    }
    h1 { font-size: 24px; color: #3b82f6; }
    p { font-size: 14px; color: #888; margin-top: 8px; }
  </style>
</head>
<body>
  <div class="card">
    <h1>GitHub Streak</h1>
    <p>Set GITHUB_USERNAME env variable</p>
  </div>
</body>
</html>`);
  }

  if (!token) {
    return c.html(`<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>GitHub Streak</title>
  <style>
    * { margin: 0; padding: 0; }
    body {
      width: 400px;
      height: 200px;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .card {
      width: 380px;
      height: 180px;
      background: #000;
      border-radius: 8px;
      display: flex;
      flex-direction: column;
      justify-content: center;
      align-items: center;
      font-family: 'Segoe UI', sans-serif;
      color: #fff;
    }
    h1 { font-size: 24px; color: #3b82f6; }
    p { font-size: 14px; color: #888; margin-top: 8px; }
  </style>
</head>
<body>
  <div class="card">
    <h1>GitHub Streak</h1>
    <p>Set GITHUB_TOKEN env variable</p>
  </div>
</body>
</html>`);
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
    return c.html(`<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>GitHub Streak</title>
  <style>
    * { margin: 0; padding: 0; }
    body {
      width: 500px;
      height: 200px;
      background: #fff;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .card {
      width: 480px;
      height: 180px;
      background: #000;
      border-radius: 8px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-family: 'Segoe UI', sans-serif;
      color: #fff;
    }
    h1 { font-size: 24px; color: #3b82f6; }
    p { font-size: 14px; color: #888; margin-top: 8px; }
  </style>
</head>
<body>
  <div class="card">
    <h1>GitHub Streak</h1>
    <p>User not found: ${username}</p>
  </div>
</body>
</html>`);
  }

  const calendar =
    graphqlData.data?.user?.contributionsCollection?.contributionCalendar;
  const weeks = calendar?.weeks || [];
  const totalContributions = calendar?.totalContributions || 0;
  const streak = calculateStreakFromCalendar(weeks);

  return c.html(
    `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>GitHub Streak</title>
  <style>
    * { margin: 0; padding: 0; }
    body {
      width: 500px;
      height: 200px;
      background: #fff;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .card {
      width: 480px;
      height: 180px;
      background: #000;
      border-radius: 8px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-family: 'Segoe UI', sans-serif;
      color: #fff;
    }
    .stats { display: flex; align-items: center; gap: 24px; }
    .stat { text-align: center; padding: 0 20px; }
    .stat-number { font-size: 36px; font-weight: bold; }
    .stat-label { font-size: 11px; color: #666; margin-top: 2px; }
    .total .stat-number { color: #fff; }
    .current .stat-number { color: #3b82f6; }
    .longest .stat-number { color: #888; }
    .divider { width: 1px; height: 60px; background: #333; }
  </style>
</head>
<body>
  <div class="card">
    <div class="stats">
      <div class="stat total">
        <div class="stat-number">${totalContributions}</div>
        <div class="stat-label">all time</div>
      </div>
      <div class="divider"></div>
      <div class="stat current">
        <div class="stat-number">${streak.currentStreak}</div>
        <div class="stat-label">current</div>
      </div>
      <div class="divider"></div>
      <div class="stat longest">
        <div class="stat-number">${streak.longestStreak}</div>
        <div class="stat-label">longest</div>
      </div>
    </div>
  </div>
</body>
</html>`,
    200,
    {
      "Cache-Control": "public, max-age=3600",
      "Content-Type": "text/html",
    },
  );
});

export default app;
