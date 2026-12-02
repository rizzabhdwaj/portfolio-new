import 'dotenv/config'
import express from 'express'
import { fileURLToPath } from 'url'
import { dirname, join } from 'path'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

const app = express()
const PORT = process.env.PORT || 3000
const GITHUB_USER = 'rizzabhdwaj'

// --- GitHub contributions cache ---
let cache = null
let cacheTime = 0
const CACHE_TTL = 1000 * 60 * 30 // 30 minutes
async function fetchContributions() {
  const now = Date.now()

  if (cache && now - cacheTime < CACHE_TTL) {
    return cache
  }

  const token = process.env.GITHUB_TOKEN

  if (!token) {
    throw new Error('GITHUB_TOKEN is not loaded')
  }

  const query = `
    query {
      user(login: "${GITHUB_USER}") {
        contributionsCollection {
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
      }
    }
  `

  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'portfolio',
    },
    body: JSON.stringify({ query }),
  })

  const json = await res.json()


  if (!res.ok) {
    throw new Error(
      `GitHub HTTP error ${res.status}: ${
        json.message || JSON.stringify(json)
      }`
    )
  }

  if (json.errors) {
    throw new Error(
      `GitHub GraphQL error: ${JSON.stringify(json.errors)}`
    )
  }

  const calendar =
    json?.data?.user?.contributionsCollection?.contributionCalendar

  if (!calendar) {
    throw new Error('GitHub returned no contribution calendar')
  }

  cache = {
    totalContributions: calendar.totalContributions,
    weeks: calendar.weeks,
  }

  cacheTime = now

  return cache
}


// --- API endpoint ---
app.get('/api/github-contributions', async (req, res) => {
  try {
    const data = await fetchContributions()
    res.json(data)
  } catch (err) {
    console.error('GitHub contributions fetch failed:', err.message)
    res.status(502).json({ error: 'GitHub activity unavailable.' })
  }
})

let pushCache
let pushCacheExpires = 0
let pushRequest
const PUSH_CACHE_TTL = 10 * 60 * 1000

async function fetchPublicGitHub(path) {
  const res = await fetch(`https://api.github.com/${path}`, {
    headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'portfolio' },
    signal: AbortSignal.timeout(5000),
  })
  if (!res.ok) throw new Error(`GitHub HTTP error ${res.status}`)
  return res.json()
}

async function fetchRecentPushes() {
  const events = await fetchPublicGitHub(`users/${GITHUB_USER}/events/public?per_page=100`)
  const latest = events
    .filter(event => event.type === 'PushEvent' && event.payload?.ref?.startsWith('refs/heads/'))
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
    .slice(0, 3)

  return Promise.all(latest.map(async event => {
    const { before, head, ref } = event.payload
    const repository = event.repo.name
    const repoPath = repository.split('/').map(encodeURIComponent).join('/')
    const branch = ref.slice('refs/heads/'.length)
    const repoUrl = `https://github.com/${repoPath}`
    const hasHead = /^[a-f0-9]{40}$/i.test(head) && !/^0+$/.test(head)
    let commitCount = null
    let url = hasHead ? `${repoUrl}/commit/${head}` : `${repoUrl}/tree/${encodeURIComponent(branch)}`

    // Push events report the commit range, but no longer include a commit count.
    if (hasHead && /^[a-f0-9]{40}$/i.test(before) && !/^0+$/.test(before)) {
      const range = `${before}...${head}`
      try {
        const comparison = await fetchPublicGitHub(`repos/${repoPath}/compare/${range}?per_page=1`)
        if (Number.isInteger(comparison.ahead_by) && comparison.ahead_by > 0) {
          commitCount = comparison.ahead_by
          url = `${repoUrl}/compare/${range}`
        }
      } catch {
        // Keep the activity row if GitHub cannot compare the commits.
      }
    }

    return { id: event.id, branch, repository, date: event.created_at, commitCount, url }
  }))
}

app.get('/api/github-recent-activity', async (req, res) => {
  try {
    if (Date.now() >= pushCacheExpires) {
      pushRequest ??= fetchRecentPushes().then(pushes => {
        pushCache = pushes
        pushCacheExpires = Date.now() + PUSH_CACHE_TTL
      }).finally(() => { pushRequest = undefined })
      await pushRequest
    }
    res.json(pushCache)
  } catch (err) {
    console.error('GitHub recent activity fetch failed:', err.message)
    if (pushCache) return res.json(pushCache)
    res.status(502).json({ error: 'GitHub recent activity unavailable.' })
  }
})

// --- Serve static build in production ---
const distPath = join(__dirname, 'dist')
app.use(express.static(distPath))
app.get('/{*splat}', (req, res) => {
  res.sendFile(join(distPath, 'index.html'))
})

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`)
})
