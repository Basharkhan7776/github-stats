# GitHub Streak Setup Guide

## Prerequisites

- [Bun](https://bun.sh) installed
- [Vercel CLI](https://vercel.com/docs/cli) installed
- GitHub account

## Environment Variables

Create a `.env` file in the project root:

```bash
GITHUB_USERNAME=your_github_username
GITHUB_TOKEN=ghp_your_personal_access_token
```

---

## Getting a GitHub Token

1. Go to [GitHub Settings > Developer settings](https://github.com/settings/apps)

2. Click **Personal access tokens** → **Tokens (classic)**

3. Click **Generate new token (classic)**

4. Give it a name and set expiration

5. Select scopes:
   - `read:user` (optional, for future features)
   - No scopes needed for public events

6. Click **Generate token**

7. **Copy the token immediately** - you won't see it again!

---

## Local Development

```bash
# Install dependencies
bun install

# Run locally
bun dev
```

Open http://localhost:3000

---

## Deploy to Vercel

### Option 1: CLI

```bash
# Install Vercel CLI globally if needed
npm i -g vercel

# Deploy
vc dev        # Development server
vc build      # Build for production
vc deploy     # Deploy to Vercel
```

### Option 2: GitHub Integration

1. Push your code to GitHub:
   ```bash
   git init
   git add .
   git commit -m "initial commit"
   ```

2. Go to [vercel.com/new](https://vercel.com/new)

3. Import your repository

4. In **Environment Variables**, add:
   - `GITHUB_USERNAME` = your username
   - `GITHUB_TOKEN` = your token

5. Click **Deploy**

---

## After Deployment

Your streak will be available at your Vercel URL (e.g., `https://your-project.vercel.app`)

The card displays (400px × 200px):
- Your GitHub username
- Current day streak (blue accent)
- Longest streak (white)