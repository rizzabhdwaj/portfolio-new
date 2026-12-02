import { useState, useEffect, useMemo } from 'react'
import styles from './GitHubContributions.module.css'

interface ContributionDay {
  date: string
  contributionCount: number
  contributionLevel: string
}

interface ContributionWeek {
  contributionDays: ContributionDay[]
}

interface ContributionData {
  totalContributions: number
  weeks: ContributionWeek[]
}

interface RecentPush {
  id: string
  branch: string
  repository: string
  date: string
  commitCount: number | null
  url: string
}

const LEVEL_MAP: Record<string, number> = {
  NONE: 0,
  FIRST_QUARTILE: 1,
  SECOND_QUARTILE: 2,
  THIRD_QUARTILE: 3,
  FOURTH_QUARTILE: 4,
}

const DAY_LABEL_ROWS = [
  { index: 1, label: 'Mon' },
  { index: 3, label: 'Wed' },
  { index: 5, label: 'Fri' },
]

function formatDate(dateStr: string): string {
  const d = new Date(dateStr + 'T00:00:00')
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

function getMonthLabels(weeks: ContributionWeek[]): (string | null)[] {
  let lastMonth = -1
  return weeks.map((week) => {
    const firstDay = week.contributionDays[0]
    if (!firstDay) return null
    const d = new Date(firstDay.date + 'T00:00:00')
    const month = d.getMonth()
    if (month !== lastMonth) {
      lastMonth = month
      return d.toLocaleDateString('en-US', { month: 'short' })
    }
    return null
  })
}

function formatPushAge(date: string): string {
  const startOfDay = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())
  const days = Math.max(0, (startOfDay(new Date()) - startOfDay(new Date(date))) / 86_400_000)
  return days === 0 ? 'today' : `${days}d ago`
}

function RecentActivity() {
  const [pushes, setPushes] = useState<RecentPush[] | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/github-recent-activity', { signal: controller.signal })
      .then(res => {
        if (!res.ok) throw new Error('Failed to fetch recent activity')
        return res.json()
      })
      .then(setPushes)
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true)
      })
    return () => controller.abort()
  }, [])

  return (
    <div className={styles.recentActivity}>
      <h3 className={styles.activityHeading}>Recent activity</h3>
      {pushes?.length ? (
        <ul className={styles.activityList}>
          {pushes.map(({ id, branch, repository, date, commitCount, url }) => (
            <li key={id}>
              <a className={styles.activityLink} href={url}>
                Pushed{commitCount === null ? '' : ` ${commitCount} ${commitCount === 1 ? 'commit' : 'commits'}`} to {branch}
              </a>
              <div className={styles.activityMeta}>
                {repository} · <time dateTime={date} title={new Date(date).toLocaleString()}>{formatPushAge(date)}</time>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.activityMeta} role="status">
          {failed ? 'Recent activity is unavailable.' : pushes ? 'No recent public pushes.' : 'Loading recent activity…'}
        </p>
      )}
    </div>
  )
}

const GitHubContributions = () => {
  const [data, setData] = useState<ContributionData | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/github-contributions')
      .then((res) => {
        if (!res.ok) throw new Error('Failed to fetch')
        return res.json()
      })
      .then(setData)
       .catch(() => undefined)
      .finally(() => setLoading(false))
  }, [])

  const monthLabels = useMemo(() => (data ? getMonthLabels(data.weeks) : []), [data])

  return (
    <section className="content-section section-border" id="github">
      <div className="sectionHeading">
      </div>
      <div className={styles.container}>
        {loading && (
          <div className={styles.skeleton} aria-hidden="true">
            {Array.from({ length: 53 }).map((_, wi) => (
              <div className={styles.skeletonWeek} key={wi}>
                {Array.from({ length: 7 }).map((_, di) => (
                  <div
                    className={styles.skeletonCell}
                    key={di}
                    style={{ animationDelay: `${(wi * 7 + di) * 4}ms` }}
                  />
                ))}
              </div>
            ))}
          </div>
        )}


        {data && (
          <>
            <div className={styles.total}>
              <strong>{data.totalContributions.toLocaleString()} </strong> GitHub contributions in the last year
            </div>
            <div className={styles.graphWrapper}>
              <div className={styles.graphInner}>
                <div className={styles.months}>
                  {monthLabels.map((label, wi) => (
                    <div className={styles.monthLabel} key={wi}>
                      {label && <span>{label}</span>}
                    </div>
                  ))}
                </div>
                <div className={styles.body}>
                  <div className={styles.dayLabels}>
                    {Array.from({ length: 7 }).map((_, di) => {
                      const match = DAY_LABEL_ROWS.find((r) => r.index === di)
                      return (
                        <div className={styles.dayLabel} key={di}>
                          {match?.label}
                        </div>
                      )
                    })}
                  </div>
                  <div className={styles.graph}>
                    {data.weeks.map((week, wi) => (
                      <div
                        className={styles.week}
                        key={wi}
                        style={{ animationDelay: `${wi * 8}ms` }}
                      >
                        {week.contributionDays.map((day) => {
                          const level = LEVEL_MAP[day.contributionLevel] ?? 0
                          return (
                            <div
                              className={`${styles.cell} ${styles[`level${level}`]}`}
                              key={day.date}
                              title={`${day.contributionCount} contributions \u2014 ${formatDate(day.date)}`}
                            />
                          )
                        })}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
            <div className={styles.legend}>
              <span>Less</span>
              <div className={`${styles.cell} ${styles.level0}`} />
              <div className={`${styles.cell} ${styles.level1}`} />
              <div className={`${styles.cell} ${styles.level2}`} />
              <div className={`${styles.cell} ${styles.level3}`} />
              <div className={`${styles.cell} ${styles.level4}`} />
              <span>More</span>
            </div>
          </>
        )}
        <RecentActivity />
      </div>
    </section>
  )
}

export default GitHubContributions
