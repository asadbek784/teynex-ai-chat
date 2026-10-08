import * as React from "react"
import { motion, AnimatePresence } from "framer-motion"
import { cn } from "@/utils/cn"
import { RefreshCw, Activity } from "lucide-react"

export interface ContributionDay {
  color: string
  contributionCount: number
  contributionLevel: "NONE" | "FIRST_QUARTILE" | "SECOND_QUARTILE" | "THIRD_QUARTILE" | "FOURTH_QUARTILE"
  date: string
}

export interface GithubContributionData {
  contributions: ContributionDay[][]
  totalContributions: number
}

export interface GithubCalendarProps {
  username: string
  variant?: "default" | "city-lights" | "minimal"
  shape?: "square" | "rounded" | "circle" | "squircle"
  glowIntensity?: number
  className?: string
  showTotal?: boolean
  colorSchema?: "green" | "blue" | "purple" | "orange" | "gray"
  /** Pre-fetched data — skips the network call entirely. */
  data?: GithubContributionData | null
  /** Called when the GitHub fetch fails, so a caller can show its own state. */
  onError?: (message: string) => void
}

// Color schemas for custom styling
const colorSchemas = {
  gray: {
    level0: "bg-zinc-100 dark:bg-zinc-900",
    level1: "bg-zinc-300 dark:bg-zinc-800",
    level2: "bg-zinc-400 dark:bg-zinc-700",
    level3: "bg-zinc-600 dark:bg-zinc-500",
    level4: "bg-zinc-800 dark:bg-zinc-300",
  },
  green: {
    level0: "bg-zinc-100 dark:bg-zinc-900",
    level1: "bg-emerald-200 dark:bg-emerald-900",
    level2: "bg-emerald-300 dark:bg-emerald-700",
    level3: "bg-emerald-400 dark:bg-emerald-500",
    level4: "bg-emerald-500 dark:bg-emerald-400",
  },
  blue: {
    level0: "bg-zinc-100 dark:bg-zinc-900",
    level1: "bg-blue-200 dark:bg-blue-900",
    level2: "bg-blue-300 dark:bg-blue-700",
    level3: "bg-blue-400 dark:bg-blue-500",
    level4: "bg-blue-500 dark:bg-blue-400",
  },
  purple: {
    level0: "bg-zinc-100 dark:bg-zinc-900",
    level1: "bg-purple-200 dark:bg-purple-900",
    level2: "bg-purple-300 dark:bg-purple-700",
    level3: "bg-purple-400 dark:bg-purple-500",
    level4: "bg-purple-500 dark:bg-purple-400",
  },
  orange: {
    level0: "bg-zinc-100 dark:bg-zinc-900",
    level1: "bg-orange-200 dark:bg-orange-900",
    level2: "bg-orange-300 dark:bg-orange-700",
    level3: "bg-orange-400 dark:bg-orange-500",
    level4: "bg-orange-500 dark:bg-orange-400",
  },
}

function getLevelClass(level: string, schema: keyof typeof colorSchemas = "green") {
  const s = colorSchemas[schema]
  switch (level) {
    case "FIRST_QUARTILE":
      return s.level1
    case "SECOND_QUARTILE":
      return s.level2
    case "THIRD_QUARTILE":
      return s.level3
    case "FOURTH_QUARTILE":
      return s.level4
    case "NONE":
    default:
      return s.level0
  }
}

function getShapeClass(shape: string) {
  switch (shape) {
    case "circle":
      return "rounded-full"
    case "square":
      return "rounded-none"
    case "squircle":
      return "rounded-[4px]"
    case "rounded":
    default:
      return "rounded-[2px]"
  }
}

/** One request per username per session — navigating away and back does not refetch. */
const cache = new Map<string, GithubContributionData>()

export function GithubCalendar({
  username,
  variant = "default",
  shape = "rounded",
  glowIntensity = 5,
  className,
  showTotal = true,
  colorSchema = "green",
  data: provided,
  onError,
}: GithubCalendarProps) {
  const [data, setData] = React.useState<GithubContributionData | null>(() => provided ?? cache.get(username) ?? null)
  const [loading, setLoading] = React.useState<boolean>(() => !provided && !cache.has(username))
  const [error, setError] = React.useState<string | null>(null)
  const [hoveredDate, setHoveredDate] = React.useState<string | null>(null)
  const [hoveredCount, setHoveredCount] = React.useState<number | null>(null)
  const [mousePos, setMousePos] = React.useState({ x: 0, y: 0 })
  const [attempt, setAttempt] = React.useState(0)
  // Keep the latest callback without making it an effect dependency — otherwise an
  // inline `onError` would re-run the fetch on every parent render.
  const onErrorRef = React.useRef(onError)
  React.useEffect(() => { onErrorRef.current = onError }, [onError])

  React.useEffect(() => {
    if (provided) { setData(provided); setLoading(false); return }
    const cached = cache.get(username)
    if (cached) { setData(cached); setLoading(false); return }
    if (!username) return

    const controller = new AbortController()
    const run = async () => {
      setLoading(true)
      setError(null)
      try {
        const response = await fetch(`https://github-contributions-api.deno.dev/${encodeURIComponent(username)}.json`, { signal: controller.signal })
        if (!response.ok) throw new Error(response.status === 404 ? `No GitHub user called “${username}”.` : "GitHub data is unavailable right now.")
        const json = (await response.json()) as GithubContributionData
        cache.set(username, json)
        setData(json)
      } catch (err) {
        if (controller.signal.aborted) return
        const message = err instanceof Error ? err.message : "An error occurred"
        setError(message)
        onErrorRef.current?.(message)
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }
    void run()
    return () => controller.abort()
  }, [username, provided, attempt])

  if (loading) {
    return <div className={cn("skeleton h-32 w-full rounded-xl", className)} aria-label="Loading GitHub activity" />
  }

  if (error || !data) {
    return (
      <div className={cn("flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-6 py-8 text-center", className)} role="status">
        <Activity className="size-5 text-muted-foreground/60" />
        <p className="text-[13px] font-medium">{error ?? "No activity to show"}</p>
        <p className="max-w-xs text-[11.5px] leading-relaxed text-muted-foreground">
          Contributions come from GitHub's public profile. Check the username, or try again if the network blocked the request.
        </p>
        <button onClick={() => setAttempt((a) => a + 1)} className="press mt-1 inline-flex h-7 items-center gap-1.5 rounded-full border px-3 text-[11.5px] font-medium text-muted-foreground hover:border-ring/50 hover:text-foreground">
          <RefreshCw className="size-3" />Retry
        </button>
      </div>
    )
  }

  const weeks = data.contributions || []
  const total = data.totalContributions
  const lastDay = weeks[weeks.length - 1]?.[6] ?? weeks[weeks.length - 1]?.[weeks[weeks.length - 1].length - 1]

  return (
    <div className={cn("flex w-max max-w-full flex-col gap-4", className)}>
      {showTotal && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <svg height="16" aria-hidden="true" viewBox="0 0 16 16" version="1.1" width="16" className="fill-current text-muted-foreground">
              <path d="M8 0c4.42 0 8 3.58 8 8a8.013 8.013 0 0 1-5.45 7.59c-.4.08-.55-.17-.55-.38 0-.27.01-1.13.01-2.2 0-.75-.25-1.23-.54-1.48 1.78-.2 3.65-.88 3.65-3.95 0-.88-.31-1.59-.82-2.15.08-.2.36-1.02-.08-2.12 0 0-.67-.22-2.2.82-.64-.18-1.32-.27-2-.27-.68 0-1.36.09-2 .27-1.53-1.03-2.2-.82-2.2-.82-.44 1.1-.16 1.92-.08 2.12-.51.56-.82 1.28-.82 2.15 0 3.06 1.86 3.75 3.64 3.95-.23.2-.44.55-.51 1.07-.46.21-1.61.55-2.33-.66-.15-.24-.6-.83-1.23-.82-.67.01-.27.38.01.53.34.19.73.9.82 1.13.16.45.68 1.31 2.69.94 0 .67.01 1.3.01 1.49 0 .21-.15.45-.55.38A7.995 7.995 0 0 1 0 8c0-4.42 3.58-8 8-8Z"></path>
            </svg>
            <span className="font-semibold text-sm">@{username}</span>
          </div>
          <span className="text-sm text-muted-foreground">
            <span className="num font-medium text-foreground">{total.toLocaleString()}</span> contributions in the last year
          </span>
        </div>
      )}

      <div
        className="relative flex w-max max-w-full flex-nowrap gap-[3px] overflow-x-auto pb-1"
        onMouseLeave={() => { setHoveredDate(null); setHoveredCount(null) }}
        role="img"
        aria-label={`${total.toLocaleString()} GitHub contributions by ${username} over the last year`}
      >
        <AnimatePresence>
          {hoveredDate && (
            <motion.div
              initial={{ opacity: 0, y: 10, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 5, scale: 0.9 }}
              transition={{ duration: 0.2 }}
              className="pointer-events-none absolute z-50 rounded-md bg-foreground px-3 py-1.5 text-xs text-background shadow-3 whitespace-nowrap"
              style={{ left: mousePos.x, top: mousePos.y - 40, transform: "translateX(-50%)" }}
            >
              <span className="font-bold mr-1">{hoveredCount}</span>
              <span className="opacity-60">contributions on {hoveredDate}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {weeks.map((week, weekIndex) => (
          <div key={weekIndex} className="flex w-[14px] flex-col gap-[3px]">
            {week.map((day, dayIndex) => {
              const isGlowing = variant === "city-lights" && day.contributionCount > 0
              const isMinimal = variant === "minimal"
              const shapeClass = getShapeClass(shape)
              const glowColor = colorSchema === "green" ? "#10b981" : colorSchema === "blue" ? "#3b82f6" : colorSchema === "purple" ? "#a855f7" : colorSchema === "orange" ? "#f97316" : "#71717a"

              return (
                <motion.div
                  key={day.date}
                  initial={{ opacity: 0, scale: 0 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: Math.min(weekIndex * 0.01 + dayIndex * 0.01, 1.2), type: "spring", stiffness: 260, damping: 20 }}
                  onMouseEnter={(e) => {
                    setHoveredDate(day.date)
                    setHoveredCount(day.contributionCount)
                    const rect = e.currentTarget.getBoundingClientRect()
                    const parentRect = e.currentTarget.offsetParent?.getBoundingClientRect()
                    if (!parentRect) return
                    setMousePos({ x: rect.left - parentRect.left + rect.width / 2, y: rect.top - parentRect.top })
                  }}
                  title={`${day.contributionCount} contribution${day.contributionCount === 1 ? "" : "s"} on ${day.date}`}
                  className={cn(
                    "aspect-square w-full transition-colors duration-200",
                    getLevelClass(day.contributionLevel, colorSchema),
                    isGlowing && "z-10",
                    shapeClass,
                    isMinimal && "scale-75 rounded-full",
                  )}
                  style={isGlowing ? {
                    boxShadow: day.contributionLevel !== "NONE"
                      ? `0 0 ${day.contributionCount > 3 ? glowIntensity * 1.5 : glowIntensity}px ${glowColor}`
                      : "none",
                  } : undefined}
                />
              )
            })}
          </div>
        ))}

        {lastDay && (
          <span className="sr-only">Last contribution on {lastDay.date}</span>
        )}
      </div>
    </div>
  )
}
