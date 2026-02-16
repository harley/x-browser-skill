# X Browser Skill (CDP)

Use an existing Chromium session (already logged into X/Twitter) via CDP at `http://127.0.0.1:9222` to extract structured JSON.

## Requirements
- Chromium must already be running with remote debugging on port `9222`
- X account should already be logged in in that browser profile
- Node.js 18+

## Install
```bash
cd ~/code/x-browser-skill
npm install
```

## Scripts

### 1) Home timeline
Fetch recent posts from the home timeline.

```bash
node scripts/timeline.js [limit]
# example
node scripts/timeline.js 20
```

Output:
- `ok`: boolean
- `source`: `timeline`
- `count`: number
- `tweets`: array of tweet objects

### 2) Profile
Fetch profile metadata + recent tweets for a username.

```bash
node scripts/profile.js <username> [limit]
# example
node scripts/profile.js elonmusk 10
```

Output:
- `ok`: boolean
- `source`: `profile`
- `profile`: `{ username, displayName, bio, followers, following }`
- `count`: number
- `tweets`: array of tweet objects

### 3) Search
Search X and fetch recent results.

```bash
node scripts/search.js <query> [limit]
# example
node scripts/search.js "openai gpt" 20
```

Output:
- `ok`: boolean
- `source`: `search`
- `query`: search string
- `count`: number
- `tweets`: array of tweet objects

## Tweet JSON shape
Each tweet includes:
- `id`
- `url`
- `authorName`
- `authorHandle`
- `text`
- `timestamp`
- `stats`: `{ replies, retweets, likes, views, bookmarks }`

## Notes
- The scripts connect with `puppeteer-core` using:
  - `browserURL: 'http://127.0.0.1:9222'`
- They **do not** launch a new browser.
- They wait for X timeline items via `article[data-testid="tweet"]`.
- Errors are returned as JSON with `ok: false` and a message.
