import { Hono } from 'hono'

const app = new Hono()

function calculateStreak(events: { created_at: string; type: string }[]): { currentStreak: number; longestStreak: number; lastContributionDate: string | null } {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  
  const contributionDates = new Set<string>()
  
  for (const event of events) {
    if (event.type === 'PushEvent') {
      const date = new Date(event.created_at)
      date.setHours(0, 0, 0, 0)
      contributionDates.add(date.toISOString().split('T')[0])
    }
  }
  
  const sortedDates = Array.from(contributionDates).sort()
  
  if (sortedDates.length === 0) {
    return { currentStreak: 0, longestStreak: 0, lastContributionDate: null }
  }
  
  let longestStreak = 0
  let currentRun = 1
  
  for (let i = 1; i < sortedDates.length; i++) {
    const prev = new Date(sortedDates[i - 1])
    const curr = new Date(sortedDates[i])
    const diffDays = Math.floor((curr.getTime() - prev.getTime()) / (1000 * 60 * 60 * 24))
    
    if (diffDays === 1) {
      currentRun++
    } else {
      longestStreak = Math.max(longestStreak, currentRun)
      currentRun = 1
    }
  }
  longestStreak = Math.max(longestStreak, currentRun)
  
  const lastDate = new Date(sortedDates[sortedDates.length - 1])
  lastDate.setHours(0, 0, 0, 0)
  
  let streak = 0
  let checkDate = new Date(today)
  checkDate.setHours(0, 0, 0, 0)
  
  const lastDateStr = lastDate.toISOString().split('T')[0]
  const todayStr = checkDate.toISOString().split('T')[0]
  
  if (lastDateStr !== todayStr) {
    const yesterday = new Date(checkDate)
    yesterday.setDate(yesterday.getDate() - 1)
    if (lastDateStr !== yesterday.toISOString().split('T')[0]) {
      return { currentStreak: 0, longestStreak, lastContributionDate: lastDateStr }
    }
    checkDate = yesterday
  }
  
  while (true) {
    const dateStr = checkDate.toISOString().split('T')[0]
    if (contributionDates.has(dateStr)) {
      streak++
      checkDate.setDate(checkDate.getDate() - 1)
    } else {
      break
    }
  }
  
  return { currentStreak: streak, longestStreak, lastContributionDate: lastDateStr }
}

app.get('/', async (c) => {
  const username = process.env.GITHUB_USERNAME
  const token = process.env.GITHUB_TOKEN
  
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
      background: #000;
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
  <h1>GitHub Streak</h1>
  <p>Set GITHUB_USERNAME env variable</p>
</body>
</html>`)
  }
  
  const headers: Record<string, string> = { 'Accept': 'application/vnd.github.v3+json' }
  if (token) headers['Authorization'] = `token ${token}`
  
  const eventsRes = await fetch(`https://api.github.com/users/${username}/events/public`, { headers })
  
  if (!eventsRes.ok) {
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
      background: #000;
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
  <h1>GitHub Streak</h1>
  <p>User not found: ${username}</p>
</body>
</html>`)
  }
  
  const events = await eventsRes.json() as { created_at: string; type: string }[]
  const streak = calculateStreak(events)
  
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
      width: 400px;
      height: 200px;
      background: #000;
      display: flex;
      flex-direction: column;
      justify-content: center;
      align-items: center;
      font-family: 'Segoe UI', sans-serif;
      color: #fff;
    }
    .username { font-size: 14px; color: #888; margin-bottom: 4px; }
    .streaks { display: flex; gap: 32px; }
    .streak { text-align: center; }
    .streak-number { font-size: 40px; font-weight: bold; }
    .current .streak-number { color: #3b82f6; }
    .longest .streak-number { color: #fff; }
    .streak-label { font-size: 12px; color: #666; }
  </style>
</head>
<body>
  <div class="username">@${username}</div>
  <div class="streaks">
    <div class="streak current">
      <div class="streak-number">${streak.currentStreak}</div>
      <div class="streak-label">current</div>
    </div>
    <div class="streak longest">
      <div class="streak-number">${streak.longestStreak}</div>
      <div class="streak-label">longest</div>
    </div>
  </div>
</body>
</html>`,
    200,
    {
      'Cache-Control': 'public, max-age=3600',
      'Content-Type': 'text/html'
    }
  )
})

export default app
