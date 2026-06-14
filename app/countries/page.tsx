"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { AdminLayout } from "@/components/admin/admin-layout"
import { FloatingFeedback } from "@/components/admin/floating-feedback"
import { StatusBadge } from "@/components/admin/status-badge"
import type { LucideIcon } from "lucide-react"
import {
  Search, Plus, MoreHorizontal, Pencil, Trash2, RefreshCw,
  Globe2, Globe, ImagePlus, X, FileEdit, Loader2, Briefcase, Award, Eye,
  Plane, DollarSign, CalendarDays, CheckCircle2,
  ChevronDown, ChevronUp,
  Leaf, Snowflake, Sun, Sprout, MinusCircle,
  Building2, BookOpen, ListOrdered, Sparkles,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription,
} from "@/components/ui/dialog"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import { SearchableSelect } from "@/components/ui/searchable-select"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { cn } from "@/lib/utils"
import {
  adminModulesApi,
  type CountryGuideDetailWritePayload,
  type CountryGuideJobWritePayload,
  type CountryGuidePopularJobWritePayload,
  type CountryGuideScholarshipWritePayload,
} from "@/lib/api/modules"
import { ApiError } from "@/lib/api/client"
import type {
  CountryGuideDetail, CountryGuideJob, CountryGuidePopularJob,
  CountryGuideScholarship, CountryListItem,
  CountryGuideVisaStep, CountryGuideExpenseItem, CountryGuideIntakeSeason,
  CountryGuideIntakesDetail,
} from "@/lib/types/admin-api"

// ─── Constants ─────────────────────────────────────────────────────────────────

const PER_PAGE = 10
const SEASONS = ["fall", "winter", "summer", "spring"] as const
type Season = typeof SEASONS[number]

/** Calendar order for editing (payload keys unchanged). */
const SEASONS_DISPLAY: Season[] = ["spring", "summer", "fall", "winter"]

const SEASON_META: Record<
  Season,
  {
    title: string
    caption: string
    Icon: LucideIcon
    chip: string
    bar: string
    iconRing: string
  }
> = {
  spring: {
    title: "Spring",
    caption: "Jan–Apr cohorts · renewal & mid-year starts",
    Icon: Sprout,
    chip: "border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200",
    bar: "border-l-emerald-500",
    iconRing: "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  },
  summer: {
    title: "Summer",
    caption: "May–Jul cohorts · shorter terms & pre-fall prep",
    Icon: Sun,
    chip: "border-amber-500/30 bg-amber-500/10 text-amber-900 dark:text-amber-200",
    bar: "border-l-amber-500",
    iconRing: "border-amber-500/25 bg-amber-500/10 text-amber-800 dark:text-amber-200",
  },
  fall: {
    title: "Fall",
    caption: "Aug–Dec cohorts · primary intake for most regions",
    Icon: Leaf,
    chip: "border-orange-500/30 bg-orange-500/10 text-orange-900 dark:text-orange-200",
    bar: "border-l-orange-500",
    iconRing: "border-orange-500/25 bg-orange-500/10 text-orange-800 dark:text-orange-200",
  },
  winter: {
    title: "Winter",
    caption: "Nov–Feb cohorts · rolling & spring bridge",
    Icon: Snowflake,
    chip: "border-sky-500/30 bg-sky-500/10 text-sky-900 dark:text-sky-200",
    bar: "border-l-sky-500",
    iconRing: "border-sky-500/25 bg-sky-500/10 text-sky-800 dark:text-sky-200",
  },
}

// ─── Draft types ───────────────────────────────────────────────────────────────

type VisaStepDraft   = { title: string; description: string }
type ExpenseItemDraft = { category: string; usdAmount: string }
type IntakeSeasonDraft = { enabled: boolean; timeline: string; pros: string[]; cons: string[] }
type IntakesDraft = Record<Season, IntakeSeasonDraft>

const emptyVisaStep = (): VisaStepDraft => ({ title: "", description: "" })
const emptyExpenseItem = (): ExpenseItemDraft => ({ category: "", usdAmount: "" })
const emptyIntakesDraft = (): IntakesDraft => ({
  fall:   { enabled: false, timeline: "", pros: [], cons: [] },
  winter: { enabled: false, timeline: "", pros: [], cons: [] },
  summer: { enabled: false, timeline: "", pros: [], cons: [] },
  spring: { enabled: false, timeline: "", pros: [], cons: [] },
})

// ─── Form shapes ───────────────────────────────────────────────────────────────

const emptyBasicForm = {
  countryCode: "", countryName: "",
  flagImageUrl: "", heroImageUrl: "",
  sortOrder: "0", isActive: true,
}

const emptyScalarForm = {
  visaApprovalRate: "", visaProcessingTime: "",
}

const emptyJobForm = { category: "", avgSalary: "", description: "", sortOrder: "0" }
const emptyPopularJobForm = { title: "", avgSalary: "", sortOrder: "0" }
const emptyScholarshipForm = { provider: "", name: "", amount: "", sortOrder: "0" }

// ─── Helpers ───────────────────────────────────────────────────────────────────

const parseSortOrder = (v: string) => { const n = Number(v); return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0 }
const parseNullableNumber = (v: string) => { const t = v.trim(); if (!t) return null; const n = Number(t); return Number.isFinite(n) ? n : null }

function basicToPayload(f: typeof emptyBasicForm): CountryGuideDetailWritePayload {
  return {
    countryCode: f.countryCode.trim().toUpperCase(),
    countryName: f.countryName.trim(),
    flagImageUrl: f.flagImageUrl.trim() || null,
    heroImageUrl: f.heroImageUrl.trim() || null,
    isActive: f.isActive,
    sortOrder: parseSortOrder(f.sortOrder),
  }
}

function itemToBasicForm(c: CountryListItem): typeof emptyBasicForm {
  return {
    countryCode: c.code, countryName: c.name,
    flagImageUrl: c.flagImageUrl || "", heroImageUrl: c.heroImageUrl || "",
    sortOrder: String(c.sortOrder ?? 0), isActive: c.status === "active",
  }
}

function detailToScalarForm(d: CountryGuideDetail): typeof emptyScalarForm {
  return {
    visaApprovalRate: d.visaApprovalRate || "",
    visaProcessingTime: d.visaProcessingTime || "",
  }
}

function detailToVisaSteps(d: CountryGuideDetail): VisaStepDraft[] {
  return (d.visaSteps ?? []).map((s) => ({ title: s.title, description: s.description ?? "" }))
}

function detailToExpenseItems(d: CountryGuideDetail): ExpenseItemDraft[] {
  return (d.expensesBreakdown ?? []).map((e) => ({
    category: e.category,
    usdAmount: e.usdAmount != null ? String(e.usdAmount) : "",
  }))
}

function detailToIntakesDraft(d: CountryGuideDetail): IntakesDraft {
  const base = emptyIntakesDraft()
  if (!d.intakesDetail) return base
  const id = d.intakesDetail
  const mapSeason = (s: CountryGuideIntakeSeason | null): IntakeSeasonDraft => {
    if (!s) return { enabled: false, timeline: "", pros: [], cons: [] }
    return { enabled: true, timeline: s.timeline ?? "", pros: [...(s.pros ?? [])], cons: [...(s.cons ?? [])] }
  }
  return {
    fall:   mapSeason(id.fall),
    winter: mapSeason(id.winter),
    summer: mapSeason(id.summer),
    spring: mapSeason(id.spring),
  }
}

function visaStepsToPayload(steps: VisaStepDraft[]): CountryGuideVisaStep[] {
  return steps.map((s, i) => ({ step: i + 1, title: s.title, description: s.description || null }))
}

function expenseItemsToPayload(items: ExpenseItemDraft[]): CountryGuideExpenseItem[] {
  return items
    .filter((i) => i.category.trim())
    .map((i) => ({
      category: i.category.trim(),
      usdAmount: Number(i.usdAmount) || 0,
      inrAmount: 0,
    }))
}

function intakesDraftToPayload(draft: IntakesDraft): Partial<CountryGuideIntakesDetail> {
  // Backend uses .optional() per season — omit disabled seasons entirely (don't send null)
  const result: Partial<CountryGuideIntakesDetail> = {}
  for (const season of SEASONS) {
    const s = draft[season]
    if (s.enabled) {
      result[season] = { timeline: s.timeline.trim() || null, pros: s.pros, cons: s.cons }
    }
  }
  return result
}

// ─── Sub-components ────────────────────────────────────────────────────────────

function FlagCell({ row }: { row: CountryListItem }) {
  if (row.flagImageUrl) {
    return <img src={row.flagImageUrl} alt="" className="h-8 w-11 object-cover rounded border border-border" />
  }
  return (
    <div className="flex h-8 w-11 items-center justify-center rounded border border-dashed border-border bg-muted/30 text-muted-foreground">
      <Globe2 className="h-4 w-4" />
    </div>
  )
}

function formatUsd(n: number): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n)
}

function ViewDetailSection({
  icon: Icon,
  title,
  subtitle,
  children,
  className,
}: {
  icon: LucideIcon
  title: string
  subtitle?: string
  children: React.ReactNode
  className?: string
}) {
  return (
    <section
      className={cn(
        "overflow-hidden rounded-2xl border border-border/80 bg-card/60 shadow-sm ring-1 ring-black/[0.03] dark:ring-white/[0.04]",
        className,
      )}
    >
      <div className="flex items-start gap-3 border-b border-border/70 bg-gradient-to-r from-muted/50 to-muted/20 px-4 py-3.5 sm:px-5">
        <div
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/12 text-primary shadow-inner ring-1 ring-primary/20"
          aria-hidden
        >
          <Icon className="h-5 w-5" />
        </div>
        <div className="min-w-0 pt-0.5">
          <h3 className="text-sm font-semibold tracking-tight text-foreground">{title}</h3>
          {subtitle ? <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{subtitle}</p> : null}
        </div>
      </div>
      <div className="p-4 sm:p-5">{children}</div>
    </section>
  )
}

function ViewEmptyState({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border/90 bg-muted/25 py-10 px-4 text-center">
      <Sparkles className="mb-2 h-8 w-8 text-muted-foreground/45" aria-hidden />
      <p className="text-sm text-muted-foreground">{message}</p>
    </div>
  )
}

/** Read-only summary of a loaded country guide (view dialog). */
function CountryGuideReadOnlyBody({ d }: { d: CountryGuideDetail }) {
  const intakes = d.intakesDetail
  const expensesTotal = d.expensesBreakdown.reduce((acc, row) => acc + (Number(row.usdAmount) || 0), 0)
  const dateFmt: Intl.DateTimeFormatOptions = {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }

  return (
    <div className="space-y-6 pb-1">
      {/* Hero + identity */}
      <div className="relative overflow-hidden rounded-2xl border border-border/80 shadow-md">
        {d.heroImageUrl ? (
          <>
            <img
              src={d.heroImageUrl}
              alt=""
              className="absolute inset-0 h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-br from-background/95 via-background/85 to-background/70" />
            <div className="absolute inset-0 bg-gradient-to-t from-background via-transparent to-transparent" />
          </>
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-primary/[0.14] via-violet-500/[0.08] to-background" />
        )}
        <div className="relative flex flex-col gap-5 p-5 sm:flex-row sm:items-end sm:justify-between sm:p-6">
          <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-end">
            <div className="shrink-0">
              {d.flagImageUrl ? (
                <img
                  src={d.flagImageUrl}
                  alt=""
                  className="h-[4.5rem] w-[6.25rem] rounded-xl object-cover shadow-lg ring-2 ring-background/80"
                />
              ) : (
                <div className="flex h-[4.5rem] w-[6.25rem] items-center justify-center rounded-xl border border-dashed border-border/80 bg-background/40 backdrop-blur-sm">
                  <Globe2 className="h-9 w-9 text-muted-foreground" />
                </div>
              )}
            </div>
            <div className="min-w-0 space-y-2">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-background/50 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground backdrop-blur-sm">
                <Globe className="h-3 w-3" aria-hidden />
                Guide overview
              </div>
              <h2 className="text-2xl font-semibold tracking-tight text-foreground sm:text-[1.65rem]">{d.name}</h2>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline" className="font-mono text-xs font-semibold tabular-nums">
                  {d.code}
                </Badge>
                <StatusBadge status={d.status} />
              </div>
            </div>
          </div>
          {!d.heroImageUrl && d.flagImageUrl ? (
            <p className="max-w-xs text-xs leading-relaxed text-muted-foreground sm:text-right">
              Add a hero image in edit mode for a richer header backdrop.
            </p>
          ) : null}
        </div>
      </div>

      {/* Quick stats */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {(
          [
            {
              label: "Universities",
              value: d.universityCount,
              Icon: Building2,
              ring: "ring-blue-500/20",
              iconBg: "bg-blue-500/12 text-blue-700 dark:text-blue-300",
            },
            {
              label: "Courses",
              value: d.courseCount,
              Icon: BookOpen,
              ring: "ring-violet-500/20",
              iconBg: "bg-violet-500/12 text-violet-700 dark:text-violet-300",
            },
            {
              label: "List order",
              value: d.sortOrder,
              Icon: ListOrdered,
              ring: "ring-amber-500/20",
              iconBg: "bg-amber-500/12 text-amber-800 dark:text-amber-200",
            },
            {
              label: "Job categories",
              value: d.jobs.length,
              Icon: Briefcase,
              ring: "ring-emerald-500/20",
              iconBg: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
            },
          ] as const
        ).map((card) => (
          <div
            key={card.label}
            className={cn(
              "flex flex-col gap-3 rounded-xl border border-border/80 bg-card/80 p-4 shadow-sm ring-1 ring-inset ring-black/[0.02] dark:ring-white/[0.03]",
              card.ring,
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-muted-foreground">{card.label}</span>
              <div className={cn("flex h-9 w-9 items-center justify-center rounded-lg", card.iconBg)}>
                <card.Icon className="h-4 w-4 shrink-0" aria-hidden />
              </div>
            </div>
            <p className="text-2xl font-bold tabular-nums tracking-tight text-foreground">{card.value}</p>
          </div>
        ))}
      </div>

      {/* Audit row */}
      <div className="flex flex-col gap-2 rounded-xl border border-border/60 bg-muted/25 px-4 py-3 text-xs sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-6 sm:gap-y-1">
        <span className="text-muted-foreground">
          <span className="font-medium text-foreground/80">Created</span>{" "}
          {d.created ? new Date(d.created).toLocaleString("en-GB", dateFmt) : "—"}
        </span>
        <span className="hidden text-border sm:inline" aria-hidden>
          ·
        </span>
        <span className="text-muted-foreground">
          <span className="font-medium text-foreground/80">Updated</span>{" "}
          {d.updated ? new Date(d.updated).toLocaleString("en-GB", dateFmt) : "—"}
        </span>
      </div>

      <ViewDetailSection icon={Plane} title="Visa guidance" subtitle="Typical approval signals, processing time, and numbered steps for students.">
        <div className="mb-5 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-border/70 bg-muted/20 px-4 py-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Approval rate</p>
            <p className="mt-1 text-sm font-medium text-foreground">{d.visaApprovalRate?.trim() || "—"}</p>
          </div>
          <div className="rounded-xl border border-border/70 bg-muted/20 px-4 py-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Processing time</p>
            <p className="mt-1 text-sm font-medium text-foreground">{d.visaProcessingTime?.trim() || "—"}</p>
          </div>
        </div>
        {d.visaSteps.length === 0 ? (
          <ViewEmptyState message="No visa steps have been added yet." />
        ) : (
          <ul className="relative space-y-0 pl-1">
            {d.visaSteps.map((s, idx) => {
              const last = idx === d.visaSteps.length - 1
              return (
                <li key={s.step} className="relative flex gap-4 pb-6 last:pb-0">
                  {!last ? (
                    <span
                      className="absolute left-[15px] top-8 bottom-0 w-px bg-gradient-to-b from-border to-transparent"
                      aria-hidden
                    />
                  ) : null}
                  <div className="relative z-[1] flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground shadow-md ring-4 ring-background">
                    {s.step}
                  </div>
                  <div className="min-w-0 flex-1 pt-0.5">
                    <p className="font-semibold text-foreground">{s.title}</p>
                    {s.description ? (
                      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{s.description}</p>
                    ) : null}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </ViewDetailSection>

      <ViewDetailSection icon={DollarSign} title="Cost breakdown" subtitle="Estimated annual expense lines in USD (reference for students).">
        {d.expensesBreakdown.length === 0 ? (
          <ViewEmptyState message="No expense categories configured." />
        ) : (
          <div className="overflow-hidden rounded-xl border border-border/80">
            <div className="grid grid-cols-[1fr_auto] gap-3 bg-muted/40 px-4 py-2.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              <span>Category</span>
              <span className="text-right">Per year</span>
            </div>
            {d.expensesBreakdown.map((row, i) => (
              <div
                key={i}
                className={cn(
                  "grid grid-cols-[1fr_auto] gap-3 border-t border-border/60 px-4 py-3 text-sm",
                  i % 2 === 1 && "bg-muted/15",
                )}
              >
                <span className="font-medium text-foreground">{row.category}</span>
                <span className="text-right tabular-nums text-sm font-semibold text-foreground">{formatUsd(row.usdAmount)}</span>
              </div>
            ))}
            <div className="grid grid-cols-[1fr_auto] gap-3 border-t-2 border-primary/25 bg-primary/5 px-4 py-3">
              <span className="text-sm font-semibold text-foreground">Total (USD)</span>
              <span className="text-right text-base font-bold tabular-nums text-primary">{formatUsd(expensesTotal)}</span>
            </div>
          </div>
        )}
      </ViewDetailSection>

      <ViewDetailSection icon={CalendarDays} title="Intake seasons" subtitle="When to apply, plus pros and cons per intake window.">
        {!intakes ? (
          <ViewEmptyState message="Intake details are not configured for this guide." />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {SEASONS_DISPLAY.map((season) => {
              const block = intakes[season]
              const meta = SEASON_META[season]
              const SeasonIcon = meta.Icon
              const empty =
                !block || (!block.timeline && block.pros.length === 0 && block.cons.length === 0)
              if (empty) {
                return (
                  <div
                    key={season}
                    className="flex items-start gap-3 rounded-xl border border-dashed border-border/90 bg-muted/15 px-4 py-4"
                  >
                    <div
                      className={cn(
                        "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border bg-background/80",
                        meta.iconRing,
                      )}
                    >
                      <SeasonIcon className="h-5 w-5 opacity-70" aria-hidden />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-foreground">{meta.title}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">Not configured</p>
                    </div>
                  </div>
                )
              }
              return (
                <div
                  key={season}
                  className={cn(
                    "overflow-hidden rounded-xl border border-border/80 bg-gradient-to-b from-card to-muted/20 shadow-sm",
                    meta.bar,
                    "border-l-4",
                  )}
                >
                  <div className="flex items-start gap-3 border-b border-border/50 bg-muted/25 px-4 py-3">
                    <div
                      className={cn(
                        "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border shadow-sm",
                        meta.iconRing,
                      )}
                    >
                      <SeasonIcon className="h-5 w-5" aria-hidden />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-foreground">{meta.title}</p>
                      <p className="text-[11px] text-muted-foreground">{meta.caption}</p>
                    </div>
                  </div>
                  <div className="space-y-3 p-4">
                    {block.timeline ? (
                      <p className="text-sm leading-relaxed text-muted-foreground">{block.timeline}</p>
                    ) : null}
                    {block.pros.length > 0 && (
                      <div>
                        <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
                          Pros
                        </p>
                        <ul className="space-y-1.5 text-sm text-foreground/90">
                          {block.pros.map((t, i) => (
                            <li key={i} className="flex gap-2">
                              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                              <span>{t}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {block.cons.length > 0 && (
                      <div>
                        <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-rose-700 dark:text-rose-400">
                          Cons
                        </p>
                        <ul className="space-y-1.5 text-sm text-foreground/90">
                          {block.cons.map((t, i) => (
                            <li key={i} className="flex gap-2">
                              <MinusCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600 dark:text-rose-400" />
                              <span>{t}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </ViewDetailSection>

      <ViewDetailSection icon={Briefcase} title="Jobs & careers" subtitle="Categories, typical pay bands, and popular roles linked to this destination.">
        {d.jobs.length === 0 ? (
          <ViewEmptyState message="No job categories added yet." />
        ) : (
          <div className="space-y-4">
            {d.jobs.map((job) => (
              <div
                key={job.id}
                className="rounded-xl border border-border/80 border-l-4 border-l-primary/50 bg-card/90 p-4 shadow-sm"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-base font-semibold text-foreground">{job.category}</span>
                  {job.avgSalary != null && (
                    <Badge className="bg-primary/15 text-primary hover:bg-primary/20">${Number(job.avgSalary).toLocaleString()}/mo</Badge>
                  )}
                </div>
                {job.description ? (
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{job.description}</p>
                ) : null}
                {job.popularJobs.length > 0 && (
                  <div className="mt-3">
                    <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">Popular roles</p>
                    <div className="flex flex-wrap gap-2">
                      {job.popularJobs.map((pj) => (
                        <Badge
                          key={pj.id}
                          variant="secondary"
                          className="border border-border/60 py-1 font-normal text-[11px] leading-tight"
                        >
                          {pj.title}
                          {pj.avgSalary != null ? ` · $${Number(pj.avgSalary).toLocaleString()}` : ""}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </ViewDetailSection>

      <ViewDetailSection icon={Award} title="Scholarships" subtitle="Named awards, providers, and indicative amounts where available.">
        {d.scholarships.length === 0 ? (
          <ViewEmptyState message="No scholarships listed for this country." />
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {d.scholarships.map((s) => (
              <li
                key={s.id}
                className="relative overflow-hidden rounded-xl border border-border/80 bg-gradient-to-br from-card to-amber-500/[0.04] p-4 shadow-sm ring-1 ring-amber-500/10 dark:from-card dark:to-amber-500/[0.06]"
              >
                <Award className="absolute -right-1 -top-1 h-16 w-16 text-amber-500/10" aria-hidden />
                <p className="relative pr-8 font-semibold leading-snug text-foreground">{s.name}</p>
                <p className="relative mt-1 text-xs text-muted-foreground">{s.provider}</p>
                {s.amount != null && (
                  <p className="relative mt-2 inline-flex rounded-md bg-amber-500/12 px-2 py-1 text-xs font-bold tabular-nums text-amber-950 dark:text-amber-100">
                    ${Number(s.amount).toLocaleString()} / year
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </ViewDetailSection>
    </div>
  )
}

function ImageUploadRow({
  label, url, uploading, onPick, onClear, inputRef, disabled,
}: {
  label: string; url: string; uploading: boolean
  onPick: (e: React.ChangeEvent<HTMLInputElement>) => void
  onClear: () => void
  inputRef: React.RefObject<HTMLInputElement | null>
  disabled?: boolean
}) {
  return (
    <div className="grid gap-2">
      <Label>{label}</Label>
      <div className="flex flex-wrap items-start gap-3">
        <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp,image/jpg"
          className="hidden" onChange={onPick} disabled={disabled || uploading} />
        <Button type="button" variant="outline" size="sm" className="gap-1.5"
          disabled={disabled || uploading} onClick={() => inputRef.current?.click()}>
          <ImagePlus className="h-4 w-4" />
          {uploading ? "Uploading…" : "Upload"}
        </Button>
        {url && (
          <div className="relative inline-block">
            <img src={url} alt="" className="h-16 max-w-[200px] rounded-md border border-border object-cover" />
            <button type="button" onClick={onClear} aria-label="Remove"
              className="absolute -right-1 -top-1 rounded-full bg-background p-0.5 shadow border border-border">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>
      <p className="text-[11px] text-muted-foreground">JPEG, PNG, WebP · max 5 MB</p>
    </div>
  )
}

/** Tag list editor — used for pros/cons inside intake season cards */
function TagEditor({
  tags, onChange, placeholder, colorClass,
}: {
  tags: string[]
  onChange: (t: string[]) => void
  placeholder?: string
  colorClass?: string
}) {
  const [input, setInput] = useState("")
  const add = () => {
    const v = input.trim()
    if (!v) return
    onChange([...tags, v])
    setInput("")
  }
  return (
    <div className="space-y-2">
      <div className="flex gap-1.5">
        <Input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add() } }}
          placeholder={placeholder}
          className="h-8 text-xs flex-1"
        />
        <Button type="button" size="sm" variant="outline" onClick={add} className="h-8 px-3 text-xs shrink-0">
          Add
        </Button>
      </div>
      {tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {tags.map((t, i) => (
            <span key={i} className={`flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-muted text-xs border border-border ${colorClass ?? ""}`}>
              {t}
              <button type="button" onClick={() => onChange(tags.filter((_, j) => j !== i))} className="opacity-60 hover:opacity-100">
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

/** Single visa step card */
function VisaStepCard({
  index, step, total, onChange, onDelete, onMove,
}: {
  index: number
  step: VisaStepDraft
  total: number
  onChange: (s: VisaStepDraft) => void
  onDelete: () => void
  onMove: (dir: -1 | 1) => void
}) {
  return (
    <div className="rounded-lg border border-border bg-card p-4 space-y-3">
      <div className="flex items-center gap-3">
        <div className="flex items-center justify-center w-7 h-7 rounded-full bg-primary/10 text-primary text-xs font-bold shrink-0">
          {index + 1}
        </div>
        <Input
          value={step.title}
          onChange={(e) => onChange({ ...step, title: e.target.value })}
          placeholder="Step title (e.g. Get CAS Letter)"
          className="h-8 text-sm flex-1"
        />
        <div className="flex items-center gap-0.5 shrink-0">
          <Button type="button" size="icon" variant="ghost" className="h-7 w-7 text-muted-foreground"
            disabled={index === 0} onClick={() => onMove(-1)}>
            <ChevronUp className="w-3.5 h-3.5" />
          </Button>
          <Button type="button" size="icon" variant="ghost" className="h-7 w-7 text-muted-foreground"
            disabled={index === total - 1} onClick={() => onMove(1)}>
            <ChevronDown className="w-3.5 h-3.5" />
          </Button>
          <Button type="button" size="icon" variant="ghost" className="h-7 w-7 text-destructive hover:text-destructive"
            onClick={onDelete}>
            <Trash2 className="w-3.5 h-3.5" />
          </Button>
        </div>
      </div>
      <Textarea
        value={step.description}
        onChange={(e) => onChange({ ...step, description: e.target.value })}
        placeholder="Description (optional)"
        rows={2}
        className="text-sm resize-none"
      />
    </div>
  )
}

/** Single expense row */
function ExpenseRow({
  item, onChange, onDelete,
}: {
  item: ExpenseItemDraft
  onChange: (i: ExpenseItemDraft) => void
  onDelete: () => void
}) {
  return (
    <div className="grid grid-cols-[1fr_140px_36px] gap-2 items-center">
      <Input
        value={item.category}
        onChange={(e) => onChange({ ...item, category: e.target.value })}
        placeholder="Category (e.g. Accommodation)"
        className="h-9 text-sm"
      />
      <div className="relative">
        <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">$</span>
        <Input
          type="number"
          value={item.usdAmount}
          onChange={(e) => onChange({ ...item, usdAmount: e.target.value })}
          placeholder="0"
          className="h-9 text-sm pl-6"
        />
      </div>
      <Button type="button" size="icon" variant="ghost" className="h-9 w-9 text-destructive hover:text-destructive" onClick={onDelete}>
        <Trash2 className="w-3.5 h-3.5" />
      </Button>
    </div>
  )
}

/** Single intake season card */
function IntakeSeasonCard({
  season, data, onChange,
}: {
  season: Season
  data: IntakeSeasonDraft
  onChange: (d: IntakeSeasonDraft) => void
}) {
  const meta = SEASON_META[season]
  const { Icon } = meta
  const pointCount = data.pros.length + data.cons.length

  return (
    <div
      className={[
        "rounded-xl border transition-all",
        data.enabled
          ? `border-border bg-card shadow-sm border-l-4 ${meta.bar}`
          : "border-dashed border-border/80 bg-muted/30",
      ].join(" ")}
    >
      <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <div
            className={[
              "flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border",
              meta.iconRing,
            ].join(" ")}
            aria-hidden
          >
            <Icon className="h-5 w-5" strokeWidth={1.75} />
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h4 className="text-sm font-semibold tracking-tight text-foreground">{meta.title}</h4>
              <Badge
                variant="outline"
                className={`text-[10px] font-medium uppercase tracking-wide h-5 px-2 border ${meta.chip}`}
              >
                Intake
              </Badge>
              {data.enabled && pointCount > 0 && (
                <Badge variant="secondary" className="h-5 px-2 text-[10px] font-medium tabular-nums">
                  {pointCount} {pointCount === 1 ? "note" : "notes"}
                </Badge>
              )}
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">{meta.caption}</p>
          </div>
        </div>
        <div className="flex shrink-0 items-center justify-between gap-3 sm:justify-end sm:pl-2">
          <span className="text-xs font-medium text-muted-foreground sm:hidden">
            {data.enabled ? "Shown on guide" : "Hidden from guide"}
          </span>
          <div className="flex items-center gap-2">
            <span className="hidden text-xs text-muted-foreground sm:inline">
              {data.enabled ? "Active" : "Off"}
            </span>
            <Switch
              checked={data.enabled}
              onCheckedChange={(v) => onChange({ ...data, enabled: v })}
              aria-label={`${meta.title} intake ${data.enabled ? "enabled" : "disabled"}`}
            />
          </div>
        </div>
      </div>

      {data.enabled && (
        <>
          <Separator />
          <div className="space-y-4 p-4 pt-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-foreground">Application window</Label>
              <p className="text-[11px] text-muted-foreground">When students should apply for this intake.</p>
              <Input
                value={data.timeline}
                onChange={(e) => onChange({ ...data, timeline: e.target.value })}
                placeholder="e.g. January – April (rolling after Feb)"
                className="h-9 text-sm"
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2 rounded-lg border border-border/60 bg-muted/20 p-3">
                <Label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden />
                  Pros
                </Label>
                <TagEditor
                  tags={data.pros}
                  onChange={(pros) => onChange({ ...data, pros })}
                  placeholder="Add a strength… Enter"
                  colorClass="text-emerald-800 dark:text-emerald-200 border-emerald-200/80 dark:border-emerald-800/80 bg-emerald-50/80 dark:bg-emerald-950/40"
                />
              </div>
              <div className="space-y-2 rounded-lg border border-border/60 bg-muted/20 p-3">
                <Label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                  <MinusCircle className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" aria-hidden />
                  Cons
                </Label>
                <TagEditor
                  tags={data.cons}
                  onChange={(cons) => onChange({ ...data, cons })}
                  placeholder="Add a limitation… Enter"
                  colorClass="text-rose-800 dark:text-rose-200 border-rose-200/80 dark:border-rose-800/80 bg-rose-50/80 dark:bg-rose-950/40"
                />
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  )
}

// ─── Page ──────────────────────────────────────────────────────────────────────

export default function CountriesPage() {
  // List
  const [items, setItems] = useState<CountryListItem[]>([])
  const [searchInput, setSearchInput] = useState("")
  const [debouncedSearch, setDebouncedSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all")
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 })
  const [isLoading, setIsLoading] = useState(false)

  // Location countries for dropdown
  const [locationCountries, setLocationCountries] = useState<{ name: string; iso2: string }[]>([])
  const [locationLoadError, setLocationLoadError] = useState("")

  // Feedback
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")
  const successTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Basic add/edit dialog
  const [addOpen, setAddOpen] = useState(false)
  const [addForm, setAddForm] = useState(emptyBasicForm)
  const [addSaving, setAddSaving] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [editId, setEditId] = useState<string | null>(null)
  const [editForm, setEditForm] = useState(emptyBasicForm)
  const [editSaving, setEditSaving] = useState(false)

  // Delete
  const [deleteId, setDeleteId] = useState<string | null>(null)

  // Refresh
  const [refreshingId, setRefreshingId] = useState<string | null>(null)
  const [refreshingAll, setRefreshingAll] = useState(false)

  // Image uploads
  const [uploadingAdd, setUploadingAdd] = useState<"flag" | "hero" | null>(null)
  const [uploadingEdit, setUploadingEdit] = useState<"flag" | "hero" | null>(null)
  const addFlagRef = useRef<HTMLInputElement>(null)
  const addHeroRef = useRef<HTMLInputElement>(null)
  const editFlagRef = useRef<HTMLInputElement>(null)
  const editHeroRef = useRef<HTMLInputElement>(null)

  // Guide details modal
  const [detailOpen, setDetailOpen] = useState(false)
  const [detailCountryId, setDetailCountryId] = useState<string | null>(null)
  const [detailCountryName, setDetailCountryName] = useState("")
  const [detail, setDetail] = useState<CountryGuideDetail | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailSaving, setDetailSaving] = useState(false)

  // Read-only view (row click)
  const [viewOpen, setViewOpen] = useState(false)
  const [viewLoading, setViewLoading] = useState(false)
  const [viewDetail, setViewDetail] = useState<CountryGuideDetail | null>(null)

  // Structured form state (replaces JSON strings)
  const [scalarForm, setScalarForm] = useState(emptyScalarForm)
  const [visaSteps, setVisaSteps] = useState<VisaStepDraft[]>([])
  const [expenseItems, setExpenseItems] = useState<ExpenseItemDraft[]>([])
  const [intakesDraft, setIntakesDraft] = useState<IntakesDraft>(emptyIntakesDraft())

  // Job dialogs
  const [jobDialogOpen, setJobDialogOpen] = useState(false)
  const [editingJob, setEditingJob] = useState<CountryGuideJob | null>(null)
  const [jobForm, setJobForm] = useState(emptyJobForm)
  const [jobSaving, setJobSaving] = useState(false)
  const [deleteJobId, setDeleteJobId] = useState<string | null>(null)

  // Popular job dialogs
  const [popularJobDialogOpen, setPopularJobDialogOpen] = useState(false)
  const [popularJobParent, setPopularJobParent] = useState<CountryGuideJob | null>(null)
  const [editingPopularJob, setEditingPopularJob] = useState<CountryGuidePopularJob | null>(null)
  const [popularJobForm, setPopularJobForm] = useState(emptyPopularJobForm)
  const [popularJobSaving, setPopularJobSaving] = useState(false)
  const [deletePopularJob, setDeletePopularJob] = useState<{ jobId: string; popularJobId: string } | null>(null)

  // Scholarship dialogs
  const [scholarshipDialogOpen, setScholarshipDialogOpen] = useState(false)
  const [editingScholarship, setEditingScholarship] = useState<CountryGuideScholarship | null>(null)
  const [scholarshipForm, setScholarshipForm] = useState(emptyScholarshipForm)
  const [scholarshipSaving, setScholarshipSaving] = useState(false)
  const [deleteScholarshipId, setDeleteScholarshipId] = useState<string | null>(null)

  // ─── Feedback helpers ───────────────────────────────────────────────────────

  const showSuccess = (msg: string) => {
    setSuccess(msg)
    if (successTimer.current) clearTimeout(successTimer.current)
    successTimer.current = setTimeout(() => setSuccess(""), 4000)
  }

  const showError = (err: unknown) => {
    setError(err instanceof ApiError ? err.message : "Something went wrong")
  }

  // ─── Load location countries ────────────────────────────────────────────────

  useEffect(() => {
    adminModulesApi.listLocationCountries()
      .then((list) => setLocationCountries(list.sort((a, b) => a.name.localeCompare(b.name))))
      .catch(() => setLocationLoadError("Could not load country list"))
  }, [])

  // ─── Debounce search ────────────────────────────────────────────────────────

  useEffect(() => {
    const t = setTimeout(() => { setDebouncedSearch(searchInput.trim()); setPage(1) }, 400)
    return () => clearTimeout(t)
  }, [searchInput])

  // ─── Load list ──────────────────────────────────────────────────────────────

  const load = useCallback(async () => {
    setIsLoading(true)
    setError("")
    try {
      const q = new URLSearchParams()
      q.set("page", String(page))
      q.set("limit", String(PER_PAGE))
      q.set("sortBy", "sortOrder")
      q.set("sortOrder", "asc")
      if (debouncedSearch) q.set("search", debouncedSearch)
      if (statusFilter === "active") q.set("isActive", "true")
      if (statusFilter === "inactive") q.set("isActive", "false")
      const res = await adminModulesApi.listCountries(q.toString())
      setItems(res.items)
      setPagination({ total: res.pagination.total, totalPages: res.pagination.totalPages || 1 })
    } catch (err) { showError(err) }
    finally { setIsLoading(false) }
  }, [page, debouncedSearch, statusFilter])

  useEffect(() => { void load() }, [load])

  // ─── S3 upload ──────────────────────────────────────────────────────────────

  const uploadToS3 = async (file: File) => {
    const signed = await adminModulesApi.generateUploadUrl(file.type, "countries")
    const res = await fetch(signed.uploadUrl, { method: "PUT", headers: { "Content-Type": file.type }, body: file })
    if (!res.ok) throw new Error("Upload failed")
    return signed.publicUrl
  }

  const makeUploadHandler = (
    setUploading: (v: "flag" | "hero" | null) => void,
    setForm: React.Dispatch<React.SetStateAction<typeof emptyBasicForm>>,
    field: "flagImageUrl" | "heroImageUrl",
    kind: "flag" | "hero"
  ) => async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(kind)
    setError("")
    try {
      const url = await uploadToS3(file)
      setForm((p) => ({ ...p, [field]: url }))
    } catch { setError(`Failed to upload ${kind} image`) }
    finally { setUploading(null); e.target.value = "" }
  }

  const handleAddFlag = makeUploadHandler(setUploadingAdd, setAddForm, "flagImageUrl", "flag")
  const handleAddHero = makeUploadHandler(setUploadingAdd, setAddForm, "heroImageUrl", "hero")
  const handleEditFlag = makeUploadHandler(setUploadingEdit, setEditForm, "flagImageUrl", "flag")
  const handleEditHero = makeUploadHandler(setUploadingEdit, setEditForm, "heroImageUrl", "hero")

  // ─── Add country ────────────────────────────────────────────────────────────

  const handleAdd = async () => {
    if (!addForm.countryCode.trim() || !addForm.countryName.trim()) { setError("Select a country from the list"); return }
    setAddSaving(true)
    setError("")
    try {
      await adminModulesApi.createCountry(basicToPayload(addForm))
      setAddOpen(false)
      setAddForm(emptyBasicForm)
      showSuccess("Country created")
      void load()
    } catch (err) { showError(err) }
    finally { setAddSaving(false) }
  }

  // ─── Edit country ───────────────────────────────────────────────────────────

  const openEdit = (c: CountryListItem) => {
    setEditId(c.id)
    setEditForm(itemToBasicForm(c))
    setEditOpen(true)
  }

  const handleEditSave = async () => {
    if (!editId || !editForm.countryCode.trim() || !editForm.countryName.trim()) { setError("Country code and name are required"); return }
    setEditSaving(true)
    setError("")
    try {
      await adminModulesApi.updateCountry(editId, basicToPayload(editForm))
      setEditOpen(false)
      showSuccess("Country updated")
      void load()
    } catch (err) { showError(err) }
    finally { setEditSaving(false) }
  }

  // ─── Delete ─────────────────────────────────────────────────────────────────

  const handleDelete = async () => {
    if (!deleteId) return
    setError("")
    try {
      await adminModulesApi.deleteCountry(deleteId)
      setDeleteId(null)
      showSuccess("Country deleted")
      void load()
    } catch (err) { showError(err) }
  }

  // ─── Refresh counts ─────────────────────────────────────────────────────────

  const handleRefreshRow = async (id: string) => {
    setRefreshingId(id)
    setError("")
    try {
      await adminModulesApi.refreshCountryCounts(id)
      showSuccess("Counts refreshed")
      void load()
    } catch (err) { showError(err) }
    finally { setRefreshingId(null) }
  }

  const handleRefreshAll = async () => {
    setRefreshingAll(true)
    setError("")
    try {
      const { message } = await adminModulesApi.refreshAllCountryCounts()
      showSuccess(message)
      void load()
    } catch (err) { showError(err) }
    finally { setRefreshingAll(false) }
  }

  // ─── Populate all structured state from a detail ────────────────────────────

  const populateDetailState = (d: CountryGuideDetail) => {
    setDetail(d)
    setScalarForm(detailToScalarForm(d))
    setVisaSteps(detailToVisaSteps(d))
    setExpenseItems(detailToExpenseItems(d))
    setIntakesDraft(detailToIntakesDraft(d))
  }

  // ─── View guide (read-only) ─────────────────────────────────────────────────

  const openCountryView = async (c: CountryListItem) => {
    setViewOpen(true)
    setViewLoading(true)
    setViewDetail(null)
    try {
      const d = await adminModulesApi.getCountryById(c.id)
      setViewDetail(d)
    } catch (err) {
      showError(err)
      setViewOpen(false)
    } finally {
      setViewLoading(false)
    }
  }

  const openEditGuideFromView = () => {
    if (!viewDetail) return
    setViewOpen(false)
    setDetailCountryId(viewDetail.id)
    setDetailCountryName(viewDetail.name)
    populateDetailState(viewDetail)
    setDetailOpen(true)
  }

  // ─── Open guide details modal ───────────────────────────────────────────────

  const openDetailModal = async (c: CountryListItem) => {
    setDetailCountryId(c.id)
    setDetailCountryName(c.name)
    setDetail(null)
    setDetailOpen(true)
    setDetailLoading(true)
    try {
      const d = await adminModulesApi.getCountryById(c.id)
      populateDetailState(d)
    } catch (err) { showError(err) }
    finally { setDetailLoading(false) }
  }

  const reloadDetail = async () => {
    if (!detailCountryId) return
    try {
      const d = await adminModulesApi.getCountryById(detailCountryId)
      populateDetailState(d)
    } catch (err) { showError(err) }
  }

  // ─── Save detail (visa / expenses / intakes) ────────────────────────────────

  const saveDetail = async () => {
    if (!detailCountryId) return
    setDetailSaving(true)
    setError("")
    try {
      await adminModulesApi.updateCountry(detailCountryId, {
        visaApprovalRate: scalarForm.visaApprovalRate.trim() || null,
        visaProcessingTime: scalarForm.visaProcessingTime.trim() || null,
        visaSteps: visaStepsToPayload(visaSteps),
        expensesBreakdown: expenseItemsToPayload(expenseItems),
        intakesDetail: intakesDraftToPayload(intakesDraft),
      })
      showSuccess("Details saved")
      await reloadDetail()
    } catch (err) { showError(err) }
    finally { setDetailSaving(false) }
  }

  // ─── Visa step helpers ───────────────────────────────────────────────────────

  const moveStep = (index: number, dir: -1 | 1) => {
    setVisaSteps((prev) => {
      const next = [...prev]
      const swap = index + dir
      if (swap < 0 || swap >= next.length) return prev
      ;[next[index], next[swap]] = [next[swap], next[index]]
      return next
    })
  }

  // ─── Jobs ───────────────────────────────────────────────────────────────────

  const openAddJob = () => { setEditingJob(null); setJobForm(emptyJobForm); setJobDialogOpen(true) }
  const openEditJob = (job: CountryGuideJob) => {
    setEditingJob(job)
    setJobForm({ category: job.category, avgSalary: job.avgSalary != null ? String(job.avgSalary) : "", description: job.description || "", sortOrder: String(job.sortOrder ?? 0) })
    setJobDialogOpen(true)
  }

  const saveJob = async () => {
    if (!detailCountryId || !jobForm.category.trim()) { setError("Category name is required"); return }
    setJobSaving(true)
    setError("")
    try {
      const payload: CountryGuideJobWritePayload = { category: jobForm.category.trim(), avgSalary: parseNullableNumber(jobForm.avgSalary), description: jobForm.description.trim() || null, sortOrder: parseSortOrder(jobForm.sortOrder) }
      if (editingJob) await adminModulesApi.updateCountryJob(detailCountryId, editingJob.id, payload)
      else await adminModulesApi.createCountryJob(detailCountryId, payload)
      setJobDialogOpen(false)
      showSuccess(editingJob ? "Job category updated" : "Job category added")
      await reloadDetail()
    } catch (err) { showError(err) }
    finally { setJobSaving(false) }
  }

  const confirmDeleteJob = async () => {
    if (!detailCountryId || !deleteJobId) return
    setError("")
    try {
      await adminModulesApi.deleteCountryJob(detailCountryId, deleteJobId)
      setDeleteJobId(null)
      showSuccess("Job category deleted")
      await reloadDetail()
    } catch (err) { showError(err) }
  }

  // ─── Popular Jobs ────────────────────────────────────────────────────────────

  const openAddPopularJob = (job: CountryGuideJob) => { setPopularJobParent(job); setEditingPopularJob(null); setPopularJobForm(emptyPopularJobForm); setPopularJobDialogOpen(true) }
  const openEditPopularJob = (job: CountryGuideJob, pj: CountryGuidePopularJob) => {
    setPopularJobParent(job); setEditingPopularJob(pj)
    setPopularJobForm({ title: pj.title, avgSalary: pj.avgSalary != null ? String(pj.avgSalary) : "", sortOrder: String(pj.sortOrder ?? 0) })
    setPopularJobDialogOpen(true)
  }

  const savePopularJob = async () => {
    if (!detailCountryId || !popularJobParent || !popularJobForm.title.trim()) { setError("Title is required"); return }
    setPopularJobSaving(true)
    setError("")
    try {
      const payload: CountryGuidePopularJobWritePayload = { title: popularJobForm.title.trim(), avgSalary: parseNullableNumber(popularJobForm.avgSalary), sortOrder: parseSortOrder(popularJobForm.sortOrder) }
      if (editingPopularJob) await adminModulesApi.updateCountryPopularJob(detailCountryId, popularJobParent.id, editingPopularJob.id, payload)
      else await adminModulesApi.createCountryPopularJob(detailCountryId, popularJobParent.id, payload)
      setPopularJobDialogOpen(false)
      showSuccess(editingPopularJob ? "Popular job updated" : "Popular job added")
      await reloadDetail()
    } catch (err) { showError(err) }
    finally { setPopularJobSaving(false) }
  }

  const confirmDeletePopularJob = async () => {
    if (!detailCountryId || !deletePopularJob) return
    try {
      await adminModulesApi.deleteCountryPopularJob(detailCountryId, deletePopularJob.jobId, deletePopularJob.popularJobId)
      setDeletePopularJob(null)
      showSuccess("Popular job deleted")
      await reloadDetail()
    } catch (err) { showError(err) }
  }

  // ─── Scholarships ────────────────────────────────────────────────────────────

  const openAddScholarship = () => { setEditingScholarship(null); setScholarshipForm(emptyScholarshipForm); setScholarshipDialogOpen(true) }
  const openEditScholarship = (s: CountryGuideScholarship) => {
    setEditingScholarship(s)
    setScholarshipForm({ provider: s.provider, name: s.name, amount: s.amount != null ? String(s.amount) : "", sortOrder: String(s.sortOrder ?? 0) })
    setScholarshipDialogOpen(true)
  }

  const saveScholarship = async () => {
    if (!detailCountryId || !scholarshipForm.provider.trim() || !scholarshipForm.name.trim()) { setError("Provider and name are required"); return }
    setScholarshipSaving(true)
    setError("")
    try {
      const payload: CountryGuideScholarshipWritePayload = { provider: scholarshipForm.provider.trim(), name: scholarshipForm.name.trim(), amount: parseNullableNumber(scholarshipForm.amount), sortOrder: parseSortOrder(scholarshipForm.sortOrder) }
      if (editingScholarship) await adminModulesApi.updateCountryScholarship(detailCountryId, editingScholarship.id, payload)
      else await adminModulesApi.createCountryScholarship(detailCountryId, payload)
      setScholarshipDialogOpen(false)
      showSuccess(editingScholarship ? "Scholarship updated" : "Scholarship added")
      await reloadDetail()
    } catch (err) { showError(err) }
    finally { setScholarshipSaving(false) }
  }

  const confirmDeleteScholarship = async () => {
    if (!detailCountryId || !deleteScholarshipId) return
    try {
      await adminModulesApi.deleteCountryScholarship(detailCountryId, deleteScholarshipId)
      setDeleteScholarshipId(null)
      showSuccess("Scholarship deleted")
      await reloadDetail()
    } catch (err) { showError(err) }
  }

  // ─── Render ──────────────────────────────────────────────────────────────────

  const totalPages = Math.max(1, pagination.totalPages)

  const editCountrySelectOptions = useMemo(() => {
    const base = locationCountries.map((c) => ({ label: c.name, value: c.iso2 }))
    if (editForm.countryCode && !locationCountries.some((c) => c.iso2 === editForm.countryCode)) {
      return [
        {
          label: `${editForm.countryName || editForm.countryCode} (current)`,
          value: editForm.countryCode,
        },
        ...base,
      ]
    }
    return base
  }, [locationCountries, editForm.countryCode, editForm.countryName])

  return (
    <AdminLayout breadcrumbs={[{ label: "Dashboard", href: "/" }, { label: "Countries" }]}>
      <div className="space-y-5">

        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Countries</h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              {pagination.total} guide{pagination.total !== 1 ? "s" : ""} · Click a row to view full details
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" className="gap-1.5"
              disabled={refreshingAll || isLoading} onClick={() => void handleRefreshAll()}>
              <RefreshCw className={`w-4 h-4 ${refreshingAll ? "animate-spin" : ""}`} />
              Refresh all counts
            </Button>
            <Button
              size="sm"
              className="gap-1.5"
              onClick={() => {
                setAddForm(emptyBasicForm)
                setError("")
                setAddOpen(true)
              }}
            >
              <Plus className="w-4 h-4" /> Add country
            </Button>
          </div>
        </div>

        <FloatingFeedback
          error={error}
          success={success}
          onDismissError={() => setError("")}
          onDismissSuccess={() => setSuccess("")}
        />

        {/* Search + filter */}
        <div className="flex flex-col sm:flex-row gap-3 sm:items-center">
          <div className="relative max-w-sm flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input placeholder="Search by country name…" value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)} className="pl-9 h-9" />
          </div>
          <Select value={statusFilter} onValueChange={(v) => { setPage(1); setStatusFilter(v as typeof statusFilter) }}>
            <SelectTrigger className="w-full sm:w-[160px] h-9">
              <Globe2 className="w-3.5 h-3.5 mr-1 text-muted-foreground" />
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="inactive">Inactive</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Table */}
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[820px]">
              <thead>
                <tr className="border-b border-border bg-muted/40">
                  {["Flag", "Code", "Country", "Unis", "Courses", "Order", "Status", "Updated", "Actions"].map((h, i) => (
                    <th key={h} className={`px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider ${i >= 3 && i <= 5 ? "text-right" : i === 8 ? "text-right" : "text-left"}`}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {isLoading && items.length === 0 ? (
                  <tr><td colSpan={9} className="text-center py-16 text-muted-foreground">Loading…</td></tr>
                ) : items.length === 0 ? (
                  <tr><td colSpan={9} className="text-center py-16 text-muted-foreground">No countries found</td></tr>
                ) : items.map((c) => (
                  <tr
                    key={c.id}
                    role="button"
                    tabIndex={0}
                    className="hover:bg-muted/20 transition-colors cursor-pointer"
                    onClick={() => void openCountryView(c)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault()
                        void openCountryView(c)
                      }
                    }}
                  >
                    <td className="px-4 py-3"><FlagCell row={c} /></td>
                    <td className="px-4 py-3 font-mono text-xs font-semibold">{c.code}</td>
                    <td className="px-4 py-3 font-medium text-foreground max-w-[200px] truncate" title={c.name}>{c.name}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{c.universityCount}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{c.courseCount}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{c.sortOrder}</td>
                    <td className="px-4 py-3"><StatusBadge status={c.status} /></td>
                    <td className="px-4 py-3 text-muted-foreground text-xs whitespace-nowrap">
                      {c.updated ? new Date(c.updated).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "—"}
                    </td>
                    <td className="px-4 py-3 text-right" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="w-8 h-8"><MoreHorizontal className="w-4 h-4" /></Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem className="gap-2" onClick={() => void openCountryView(c)}>
                            <Eye className="w-3.5 h-3.5" /> View details
                          </DropdownMenuItem>
                          <DropdownMenuItem className="gap-2" onClick={() => void openDetailModal(c)}>
                            <FileEdit className="w-3.5 h-3.5" /> Edit guide details
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem className="gap-2" onClick={() => openEdit(c)}>
                            <Pencil className="w-3.5 h-3.5" /> Edit basic info
                          </DropdownMenuItem>
                          <DropdownMenuItem className="gap-2" disabled={refreshingId === c.id} onClick={() => void handleRefreshRow(c.id)}>
                            <RefreshCw className={`w-3.5 h-3.5 ${refreshingId === c.id ? "animate-spin" : ""}`} /> Refresh counts
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem className="gap-2 text-destructive focus:text-destructive" onClick={() => setDeleteId(c.id)}>
                            <Trash2 className="w-3.5 h-3.5" /> Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-border text-sm text-muted-foreground">
              <span>Page {page} of {totalPages}</span>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
                <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>Next</Button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════════════════════ */}
      {/* DIALOGS                                                                */}
      {/* ═══════════════════════════════════════════════════════════════════════ */}

      {/* Add Country */}
      <Dialog
        open={addOpen}
        onOpenChange={(open) => {
          setAddOpen(open)
          if (!open) setError("")
        }}
      >
        <DialogContent className="flex max-h-[92vh] max-w-xl flex-col gap-0 overflow-hidden p-0 sm:max-w-xl">
          <DialogHeader className="shrink-0 space-y-0 border-b border-border/80 bg-gradient-to-r from-primary/[0.08] via-background to-violet-500/[0.06] px-6 pb-4 pt-5">
            <div className="flex items-start gap-3 pr-10">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-background/85 shadow-sm ring-1 ring-border/60">
                <Plus className="h-5 w-5 text-primary" aria-hidden />
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <DialogTitle className="text-lg font-semibold tracking-tight sm:text-xl">Add country guide</DialogTitle>
                <DialogDescription className="text-left text-xs leading-relaxed text-muted-foreground sm:text-sm">
                  Link a destination to your catalogue. Add visa, intakes, jobs, and scholarships from the guide editor after it exists.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="min-h-0 flex-1 overflow-y-auto bg-muted/20 px-5 py-5 sm:px-6">
            <div className="mx-auto max-w-lg space-y-5">
              {(locationLoadError || error) && (
                <Alert variant="destructive" className="rounded-xl border-destructive/35">
                  <AlertTitle className="text-sm">Something needs attention</AlertTitle>
                  <AlertDescription className="space-y-1 text-sm">
                    {locationLoadError ? <p>{locationLoadError}</p> : null}
                    {error ? <p>{error}</p> : null}
                  </AlertDescription>
                </Alert>
              )}

              <ViewDetailSection
                icon={Globe}
                title="Country selection"
                subtitle="Pick from the global list — ISO2 code and display name are set for you."
              >
                <div className="space-y-4">
                  <div className="grid gap-2">
                    <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Country <span className="text-destructive">*</span>
                    </Label>
                    <SearchableSelect
                      value={addForm.countryCode}
                      onChange={(iso2) => {
                        const c = locationCountries.find((x) => x.iso2 === iso2)
                        if (c) setAddForm((p) => ({ ...p, countryCode: c.iso2, countryName: c.name }))
                      }}
                      options={locationCountries.map((c) => ({ label: c.name, value: c.iso2 }))}
                      placeholder="Search or select a country"
                      searchPlaceholder="Search country…"
                      emptyText="No country found."
                      disabled={locationCountries.length === 0}
                      icon={<Globe className="h-3.5 w-3.5" />}
                    />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="grid gap-2">
                      <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Country code</Label>
                      <Input
                        readOnly
                        className="h-10 border-border/80 bg-muted/30 font-mono text-sm font-medium"
                        value={addForm.countryCode}
                        placeholder="—"
                      />
                    </div>
                    <div className="grid gap-2">
                      <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Country name</Label>
                      <Input
                        readOnly
                        className="h-10 border-border/80 bg-muted/30 text-sm font-medium"
                        value={addForm.countryName}
                        placeholder="—"
                      />
                    </div>
                  </div>
                </div>
              </ViewDetailSection>

              <ViewDetailSection
                icon={ImagePlus}
                title="Brand imagery"
                subtitle="Optional but recommended — flag appears in lists; hero powers the destination header."
              >
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="rounded-xl border border-dashed border-border/80 bg-muted/15 p-4 transition-colors hover:border-border">
                    <ImageUploadRow
                      label="Flag image"
                      url={addForm.flagImageUrl}
                      uploading={uploadingAdd === "flag"}
                      onPick={handleAddFlag}
                      onClear={() => setAddForm((p) => ({ ...p, flagImageUrl: "" }))}
                      inputRef={addFlagRef}
                      disabled={!!uploadingAdd}
                    />
                  </div>
                  <div className="rounded-xl border border-dashed border-border/80 bg-muted/15 p-4 transition-colors hover:border-border">
                    <ImageUploadRow
                      label="Hero / cover image"
                      url={addForm.heroImageUrl}
                      uploading={uploadingAdd === "hero"}
                      onPick={handleAddHero}
                      onClear={() => setAddForm((p) => ({ ...p, heroImageUrl: "" }))}
                      inputRef={addHeroRef}
                      disabled={!!uploadingAdd}
                    />
                  </div>
                </div>
              </ViewDetailSection>

              <ViewDetailSection
                icon={ListOrdered}
                title="Listing & visibility"
                subtitle="Control sort position in the country list and whether students see this guide on explore."
              >
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="grid gap-2">
                    <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Sort order</Label>
                    <Input
                      type="number"
                      min={0}
                      className="h-10 border-border/80"
                      value={addForm.sortOrder}
                      onChange={(e) => setAddForm((p) => ({ ...p, sortOrder: e.target.value }))}
                    />
                    <p className="text-[11px] text-muted-foreground">Lower numbers appear first where sorting applies.</p>
                  </div>
                  <div
                    className={cn(
                      "flex flex-col justify-between gap-3 rounded-xl border border-border/80 bg-gradient-to-br from-card to-muted/25 p-4 shadow-sm",
                      "ring-1 ring-black/[0.02] dark:ring-white/[0.03]",
                    )}
                  >
                    <div className="space-y-0.5">
                      <Label htmlFor="add-country-active" className="text-sm font-semibold text-foreground">
                        Active
                      </Label>
                      <p className="text-xs leading-relaxed text-muted-foreground" id="add-country-active-desc">
                        When off, the guide is hidden from student-facing explore and lists.
                      </p>
                    </div>
                    <div className="flex items-center justify-between gap-3 rounded-lg border border-border/60 bg-background/60 px-3 py-2.5">
                      <span className="text-xs font-medium text-muted-foreground">{addForm.isActive ? "Visible" : "Hidden"}</span>
                      <Switch
                        id="add-country-active"
                        checked={addForm.isActive}
                        onCheckedChange={(v) => setAddForm((p) => ({ ...p, isActive: v }))}
                        aria-describedby="add-country-active-desc"
                      />
                    </div>
                  </div>
                </div>
              </ViewDetailSection>
            </div>
          </div>

          <DialogFooter className="shrink-0 gap-2 border-t border-border/80 bg-card/50 px-6 py-4 backdrop-blur-sm sm:gap-2">
            <Button variant="outline" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => void handleAdd()} disabled={addSaving} className="min-w-[7.5rem] gap-2 shadow-sm">
              {addSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Create country
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Basic Info */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Edit country</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            {locationLoadError && <p className="text-sm text-destructive">{locationLoadError}</p>}
            <div className="grid gap-1.5">
              <Label>Country</Label>
              <SearchableSelect
                value={editForm.countryCode}
                onChange={(iso2) => {
                  const c = locationCountries.find((x) => x.iso2 === iso2)
                  if (c) setEditForm((p) => ({ ...p, countryCode: c.iso2, countryName: c.name }))
                }}
                options={editCountrySelectOptions}
                placeholder="Select a country"
                searchPlaceholder="Search country…"
                emptyText="No country found."
                disabled={locationCountries.length === 0 && !editForm.countryCode}
                icon={<Globe className="h-3.5 w-3.5" />}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label>Country code <span className="text-destructive">*</span></Label>
                <Input className="font-mono text-sm" value={editForm.countryCode}
                  onChange={(e) => setEditForm((p) => ({ ...p, countryCode: e.target.value.toUpperCase() }))} maxLength={3} />
              </div>
              <div className="grid gap-1.5">
                <Label>Country name <span className="text-destructive">*</span></Label>
                <Input value={editForm.countryName} onChange={(e) => setEditForm((p) => ({ ...p, countryName: e.target.value }))} />
              </div>
            </div>
            <ImageUploadRow label="Flag image" url={editForm.flagImageUrl} uploading={uploadingEdit === "flag"}
              onPick={handleEditFlag} onClear={() => setEditForm((p) => ({ ...p, flagImageUrl: "" }))} inputRef={editFlagRef} disabled={!!uploadingEdit} />
            <ImageUploadRow label="Hero / cover image" url={editForm.heroImageUrl} uploading={uploadingEdit === "hero"}
              onPick={handleEditHero} onClear={() => setEditForm((p) => ({ ...p, heroImageUrl: "" }))} inputRef={editHeroRef} disabled={!!uploadingEdit} />
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-1.5">
                <Label>Sort order</Label>
                <Input type="number" min={0} value={editForm.sortOrder} onChange={(e) => setEditForm((p) => ({ ...p, sortOrder: e.target.value }))} />
              </div>
              <div className="flex items-center justify-between rounded-lg border border-border px-3 py-2">
                <div><Label className="text-sm">Active</Label><p className="text-[11px] text-muted-foreground">Visible on explore</p></div>
                <Switch checked={editForm.isActive} onCheckedChange={(v) => setEditForm((p) => ({ ...p, isActive: v }))} />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditOpen(false)}>Cancel</Button>
            <Button onClick={() => void handleEditSave()} disabled={editSaving} className="gap-2">
              {editSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Save changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* View details (read-only) */}
      <Dialog
        open={viewOpen}
        onOpenChange={(open) => {
          setViewOpen(open)
          if (!open) setViewDetail(null)
        }}
      >
        <DialogContent className="flex max-h-[92vh] max-w-4xl flex-col gap-0 overflow-hidden p-0 sm:max-w-4xl">
          <DialogHeader className="shrink-0 space-y-0 border-b border-border/80 bg-gradient-to-r from-primary/[0.07] via-background to-violet-500/[0.05] px-6 pb-4 pt-5">
            <div className="flex items-center gap-3 pr-10">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-background/80 shadow-sm ring-1 ring-border/60">
                <Eye className="h-5 w-5 text-primary" aria-hidden />
              </div>
              <div className="min-w-0 flex-1">
                <DialogTitle className="text-lg font-semibold tracking-tight sm:text-xl">
                  {viewDetail?.name ?? "Country guide"}
                </DialogTitle>
                <DialogDescription className="mt-1 text-left text-xs text-muted-foreground">
                  {viewDetail ? (
                    <span>
                      Read-only preview ·{" "}
                      <span className="font-mono font-medium text-foreground/80">{viewDetail.code}</span>
                    </span>
                  ) : (
                    "Loading guide…"
                  )}
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>
          <div className="min-h-0 flex-1 overflow-y-auto bg-muted/20 px-5 py-5 sm:px-6">
            {viewLoading ? (
              <div className="flex flex-col items-center justify-center gap-3 py-20">
                <Loader2 className="h-8 w-8 animate-spin text-primary/70" />
                <p className="text-sm text-muted-foreground">Loading full guide…</p>
              </div>
            ) : viewDetail ? (
              <CountryGuideReadOnlyBody d={viewDetail} />
            ) : null}
          </div>
          <DialogFooter className="shrink-0 gap-2 border-t border-border/80 bg-card/50 px-6 py-4 backdrop-blur-sm sm:gap-2">
            <Button variant="outline" onClick={() => setViewOpen(false)}>
              Close
            </Button>
            <Button className="gap-1.5 shadow-sm" onClick={openEditGuideFromView} disabled={!viewDetail}>
              <FileEdit className="w-3.5 h-3.5" /> Edit guide details
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete */}
      <Dialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Delete country</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">This will permanently delete the country guide and all its data (jobs, scholarships, visa info). This cannot be undone.</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteId(null)}>Cancel</Button>
            <Button variant="destructive" onClick={() => void handleDelete()}>Delete</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ═══════════════════════════════════════════════════════════════════════ */}
      {/* GUIDE DETAILS MODAL                                                    */}
      {/* ═══════════════════════════════════════════════════════════════════════ */}

      <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
        <DialogContent className="max-w-3xl h-[88vh] max-h-[88vh] flex flex-col overflow-hidden p-0 gap-0 min-h-0">
          <DialogHeader className="px-6 pt-5 pb-4 border-b border-border shrink-0">
            <DialogTitle className="flex items-center gap-2">
              <Globe2 className="w-4 h-4 text-muted-foreground" />
              {detailCountryName} — Guide Details
            </DialogTitle>
            <p className="text-xs text-muted-foreground mt-0.5">Fill in visa, expenses, intakes, jobs and scholarships</p>
          </DialogHeader>

          {detailLoading ? (
            <div className="flex min-h-0 flex-1 items-center justify-center">
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <Tabs defaultValue="visa" className="flex min-h-0 flex-1 flex-col gap-0 overflow-hidden">
              <TabsList className="mx-6 mt-4 w-fit shrink-0">
                <TabsTrigger value="visa" className="gap-1.5 text-xs"><Plane className="w-3.5 h-3.5" />Visa</TabsTrigger>
                <TabsTrigger value="expenses" className="gap-1.5 text-xs"><DollarSign className="w-3.5 h-3.5" />Expenses</TabsTrigger>
                <TabsTrigger value="intakes" className="gap-1.5 text-xs"><CalendarDays className="w-3.5 h-3.5" />Intakes</TabsTrigger>
                <TabsTrigger value="jobs" className="gap-1.5 text-xs">
                  <Briefcase className="w-3.5 h-3.5" />Jobs
                  {detail && detail.jobs.length > 0 && <Badge className="ml-1 h-4 px-1 text-[10px]">{detail.jobs.length}</Badge>}
                </TabsTrigger>
                <TabsTrigger value="scholarships" className="gap-1.5 text-xs">
                  <Award className="w-3.5 h-3.5" />Scholarships
                  {detail && detail.scholarships.length > 0 && <Badge className="ml-1 h-4 px-1 text-[10px]">{detail.scholarships.length}</Badge>}
                </TabsTrigger>
              </TabsList>

              <div className="mt-4 min-h-0 flex-1 overflow-hidden">
                <ScrollArea className="h-full max-h-full pr-4">

                {/* ── Visa ─────────────────────────────────────────────────── */}
                <TabsContent value="visa" className="mt-0 space-y-5 px-6 pb-6">

                  {/* Quick stats */}
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label className="text-xs text-muted-foreground">Visa Approval Rate</Label>
                      <Input placeholder="e.g. ~85%" className="h-9 text-sm"
                        value={scalarForm.visaApprovalRate}
                        onChange={(e) => setScalarForm((p) => ({ ...p, visaApprovalRate: e.target.value }))} />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs text-muted-foreground">Processing Time</Label>
                      <Input placeholder="e.g. 6–11 weeks" className="h-9 text-sm"
                        value={scalarForm.visaProcessingTime}
                        onChange={(e) => setScalarForm((p) => ({ ...p, visaProcessingTime: e.target.value }))} />
                    </div>
                  </div>

                  {/* Steps builder */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <Label className="text-sm font-semibold">Visa Steps</Label>
                        <p className="text-[11px] text-muted-foreground mt-0.5">
                          {visaSteps.length === 0 ? "No steps added yet" : `${visaSteps.length} step${visaSteps.length !== 1 ? "s" : ""} · displayed in order`}
                        </p>
                      </div>
                      <Button type="button" size="sm" variant="outline" className="gap-1.5 h-8 text-xs"
                        onClick={() => setVisaSteps((p) => [...p, emptyVisaStep()])}>
                        <Plus className="w-3.5 h-3.5" /> Add step
                      </Button>
                    </div>

                    {visaSteps.length === 0 ? (
                      <div className="flex flex-col items-center justify-center py-8 rounded-lg border border-dashed border-border text-muted-foreground">
                        <Plane className="w-7 h-7 mb-2 opacity-30" />
                        <p className="text-sm">Click "Add step" to build the visa process</p>
                      </div>
                    ) : (
                      <div className="max-h-[340px] overflow-y-auto pr-1 space-y-2.5">
                        {visaSteps.map((step, i) => (
                          <VisaStepCard
                            key={i}
                            index={i}
                            step={step}
                            total={visaSteps.length}
                            onChange={(s) => setVisaSteps((p) => p.map((x, j) => j === i ? s : x))}
                            onDelete={() => setVisaSteps((p) => p.filter((_, j) => j !== i))}
                            onMove={(dir) => moveStep(i, dir)}
                          />
                        ))}
                      </div>
                    )}
                  </div>

                  <Button onClick={() => void saveDetail()} disabled={detailSaving} className="gap-2">
                    {detailSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Save visa info
                  </Button>
                </TabsContent>

                {/* ── Expenses ─────────────────────────────────────────────── */}
                <TabsContent value="expenses" className="px-6 pb-6 mt-0 space-y-5">

                  {/* Expense breakdown table */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <Label className="text-sm font-semibold">Expense Breakdown</Label>
                        <p className="text-[11px] text-muted-foreground mt-0.5">
                          {expenseItems.length === 0 ? "No items added yet" : `${expenseItems.length} item${expenseItems.length !== 1 ? "s" : ""} · amounts in USD`}
                        </p>
                      </div>
                      <Button type="button" size="sm" variant="outline" className="gap-1.5 h-8 text-xs"
                        onClick={() => setExpenseItems((p) => [...p, emptyExpenseItem()])}>
                        <Plus className="w-3.5 h-3.5" /> Add item
                      </Button>
                    </div>

                    {expenseItems.length === 0 ? (
                      <div className="flex flex-col items-center justify-center py-8 rounded-lg border border-dashed border-border text-muted-foreground">
                        <DollarSign className="w-7 h-7 mb-2 opacity-30" />
                        <p className="text-sm">Click "Add item" to list expense categories</p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {/* Column headers */}
                        <div className="grid grid-cols-[1fr_140px_36px] gap-2 px-0.5">
                          <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Category</span>
                          <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">USD / year</span>
                          <span />
                        </div>
                        {expenseItems.map((item, i) => (
                          <ExpenseRow
                            key={i}
                            item={item}
                            onChange={(updated) => setExpenseItems((p) => p.map((x, j) => j === i ? updated : x))}
                            onDelete={() => setExpenseItems((p) => p.filter((_, j) => j !== i))}
                          />
                        ))}
                        {/* Total row */}
                        {expenseItems.length > 1 && (
                          <div className="grid grid-cols-[1fr_140px_36px] gap-2 pt-2 border-t border-border">
                            <span className="text-xs font-semibold text-muted-foreground self-center">Total</span>
                            <span className="text-xs font-bold pl-6 self-center tabular-nums">
                              ${expenseItems.reduce((s, i) => s + (Number(i.usdAmount) || 0), 0).toLocaleString()}
                            </span>
                            <span />
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <Button onClick={() => void saveDetail()} disabled={detailSaving} className="gap-2">
                    {detailSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Save expenses
                  </Button>
                </TabsContent>

                {/* ── Intakes ──────────────────────────────────────────────── */}
                <TabsContent value="intakes" className="px-6 pb-6 mt-0 space-y-4">
                  <div className="space-y-1">
                    <Label className="text-sm font-semibold">Intake seasons</Label>
                    <p className="text-xs text-muted-foreground leading-relaxed max-w-xl">
                      Turn on each period you want on the country guide. Add timelines and balanced pros and cons so
                      counsellors can brief students clearly.
                    </p>
                  </div>
                  <div className="flex flex-col gap-3">
                    {SEASONS_DISPLAY.map((season) => (
                      <IntakeSeasonCard
                        key={season}
                        season={season}
                        data={intakesDraft[season]}
                        onChange={(d) => setIntakesDraft((p) => ({ ...p, [season]: d }))}
                      />
                    ))}
                  </div>
                  <Button onClick={() => void saveDetail()} disabled={detailSaving} className="gap-2">
                    {detailSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Save intakes
                  </Button>
                </TabsContent>

                {/* ── Jobs ─────────────────────────────────────────────────── */}
                <TabsContent value="jobs" className="px-6 pb-6 mt-0">
                  <div className="flex items-center justify-between mb-4">
                    <h4 className="text-sm font-semibold">Job Categories</h4>
                    <Button size="sm" variant="outline" className="gap-1.5 h-8 text-xs" onClick={openAddJob}>
                      <Plus className="w-3.5 h-3.5" /> Add Category
                    </Button>
                  </div>
                  {!detail || detail.jobs.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-10 rounded-lg border border-dashed border-border text-muted-foreground">
                      <Briefcase className="w-8 h-8 mb-2 opacity-30" />
                      <p className="text-sm">No job categories yet</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {detail.jobs.map((job) => (
                        <div key={job.id} className="rounded-lg border border-border bg-card p-4">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <p className="text-sm font-semibold">{job.category}</p>
                                {job.avgSalary != null && <Badge variant="secondary" className="text-xs">${Number(job.avgSalary).toLocaleString()}/mo</Badge>}
                              </div>
                              {job.description && <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{job.description}</p>}
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={() => openEditJob(job)}><Pencil className="w-3.5 h-3.5" /></Button>
                              <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-destructive hover:text-destructive" onClick={() => setDeleteJobId(job.id)}><Trash2 className="w-3.5 h-3.5" /></Button>
                            </div>
                          </div>
                          <div className="mt-3 pt-3 border-t border-border/60">
                            <div className="flex items-center justify-between mb-2">
                              <p className="text-xs font-medium text-muted-foreground">Popular Jobs ({job.popularJobs.length})</p>
                              <Button size="sm" variant="ghost" className="h-6 gap-1 text-xs px-2" onClick={() => openAddPopularJob(job)}>
                                <Plus className="w-3 h-3" /> Add
                              </Button>
                            </div>
                            {job.popularJobs.length === 0 ? (
                              <p className="text-xs text-muted-foreground italic">None added yet</p>
                            ) : (
                              <div className="flex flex-wrap gap-1.5">
                                {job.popularJobs.map((pj) => (
                                  <div key={pj.id} className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-muted text-xs border border-border">
                                    <span className="font-medium">{pj.title}</span>
                                    {pj.avgSalary != null && <span className="text-muted-foreground">· ${Number(pj.avgSalary).toLocaleString()}</span>}
                                    <button onClick={() => openEditPopularJob(job, pj)} className="text-muted-foreground hover:text-foreground transition-colors"><Pencil className="w-2.5 h-2.5" /></button>
                                    <button onClick={() => setDeletePopularJob({ jobId: job.id, popularJobId: pj.id })} className="text-muted-foreground hover:text-destructive transition-colors"><Trash2 className="w-2.5 h-2.5" /></button>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </TabsContent>

                {/* ── Scholarships ─────────────────────────────────────────── */}
                <TabsContent value="scholarships" className="px-6 pb-6 mt-0">
                  <div className="flex items-center justify-between mb-4">
                    <h4 className="text-sm font-semibold">Scholarships</h4>
                    <Button size="sm" variant="outline" className="gap-1.5 h-8 text-xs" onClick={openAddScholarship}>
                      <Plus className="w-3.5 h-3.5" /> Add Scholarship
                    </Button>
                  </div>
                  {!detail || detail.scholarships.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-10 rounded-lg border border-dashed border-border text-muted-foreground">
                      <Award className="w-8 h-8 mb-2 opacity-30" />
                      <p className="text-sm">No scholarships added yet</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {detail.scholarships.map((s) => (
                        <div key={s.id} className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card px-4 py-3">
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium">{s.name}</p>
                            <p className="text-xs text-muted-foreground">{s.provider}</p>
                            {s.amount != null && <p className="text-xs font-semibold text-primary mt-0.5">${Number(s.amount).toLocaleString()} / year</p>}
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={() => openEditScholarship(s)}><Pencil className="w-3.5 h-3.5" /></Button>
                            <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-destructive hover:text-destructive" onClick={() => setDeleteScholarshipId(s.id)}><Trash2 className="w-3.5 h-3.5" /></Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </TabsContent>

                </ScrollArea>
              </div>
            </Tabs>
          )}
        </DialogContent>
      </Dialog>

      {/* Job category dialog */}
      <Dialog open={jobDialogOpen} onOpenChange={setJobDialogOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>{editingJob ? "Edit Job Category" : "Add Job Category"}</DialogTitle></DialogHeader>
          <div className="space-y-3 py-1">
            <div className="space-y-1.5"><Label className="text-xs">Category Name *</Label>
              <Input placeholder="e.g. Customer Service" className="h-9 text-sm" value={jobForm.category} onChange={(e) => setJobForm((p) => ({ ...p, category: e.target.value }))} /></div>
            <div className="space-y-1.5"><Label className="text-xs">Avg Salary ($/month)</Label>
              <Input type="number" placeholder="e.g. 150000" className="h-9 text-sm" value={jobForm.avgSalary} onChange={(e) => setJobForm((p) => ({ ...p, avgSalary: e.target.value }))} /></div>
            <div className="space-y-1.5"><Label className="text-xs">Description</Label>
              <Textarea rows={3} placeholder="Brief description…" className="text-sm" value={jobForm.description} onChange={(e) => setJobForm((p) => ({ ...p, description: e.target.value }))} /></div>
            <div className="space-y-1.5"><Label className="text-xs">Sort Order</Label>
              <Input type="number" className="h-9 text-sm" value={jobForm.sortOrder} onChange={(e) => setJobForm((p) => ({ ...p, sortOrder: e.target.value }))} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setJobDialogOpen(false)}>Cancel</Button>
            <Button onClick={() => void saveJob()} disabled={jobSaving} className="gap-2">
              {jobSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />} {editingJob ? "Save" : "Add"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!deleteJobId} onOpenChange={() => setDeleteJobId(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Delete Job Category</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">This will also delete all popular jobs within this category.</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteJobId(null)}>Cancel</Button>
            <Button variant="destructive" onClick={() => void confirmDeleteJob()}>Delete</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Popular job dialog */}
      <Dialog open={popularJobDialogOpen} onOpenChange={setPopularJobDialogOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{editingPopularJob ? "Edit Popular Job" : "Add Popular Job"}</DialogTitle>
            {popularJobParent && <p className="text-xs text-muted-foreground mt-1">Category: {popularJobParent.category}</p>}
          </DialogHeader>
          <div className="space-y-3 py-1">
            <div className="space-y-1.5"><Label className="text-xs">Job Title *</Label>
              <Input placeholder="e.g. Sales Associate" className="h-9 text-sm" value={popularJobForm.title} onChange={(e) => setPopularJobForm((p) => ({ ...p, title: e.target.value }))} /></div>
            <div className="space-y-1.5"><Label className="text-xs">Avg Salary ($/month)</Label>
              <Input type="number" placeholder="e.g. 96000" className="h-9 text-sm" value={popularJobForm.avgSalary} onChange={(e) => setPopularJobForm((p) => ({ ...p, avgSalary: e.target.value }))} /></div>
            <div className="space-y-1.5"><Label className="text-xs">Sort Order</Label>
              <Input type="number" className="h-9 text-sm" value={popularJobForm.sortOrder} onChange={(e) => setPopularJobForm((p) => ({ ...p, sortOrder: e.target.value }))} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPopularJobDialogOpen(false)}>Cancel</Button>
            <Button onClick={() => void savePopularJob()} disabled={popularJobSaving} className="gap-2">
              {popularJobSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />} {editingPopularJob ? "Save" : "Add"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!deletePopularJob} onOpenChange={() => setDeletePopularJob(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Delete Popular Job</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">Are you sure you want to delete this popular job?</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeletePopularJob(null)}>Cancel</Button>
            <Button variant="destructive" onClick={() => void confirmDeletePopularJob()}>Delete</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Scholarship dialog */}
      <Dialog open={scholarshipDialogOpen} onOpenChange={setScholarshipDialogOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>{editingScholarship ? "Edit Scholarship" : "Add Scholarship"}</DialogTitle></DialogHeader>
          <div className="space-y-3 py-1">
            <div className="space-y-1.5"><Label className="text-xs">Provider *</Label>
              <Input placeholder="e.g. Government of Canada" className="h-9 text-sm" value={scholarshipForm.provider} onChange={(e) => setScholarshipForm((p) => ({ ...p, provider: e.target.value }))} /></div>
            <div className="space-y-1.5"><Label className="text-xs">Scholarship Name *</Label>
              <Input placeholder="e.g. Vanier Canada Graduate Scholarship" className="h-9 text-sm" value={scholarshipForm.name} onChange={(e) => setScholarshipForm((p) => ({ ...p, name: e.target.value }))} /></div>
            <div className="space-y-1.5"><Label className="text-xs">Amount ($ / year)</Label>
              <Input type="number" placeholder="e.g. 2980000" className="h-9 text-sm" value={scholarshipForm.amount} onChange={(e) => setScholarshipForm((p) => ({ ...p, amount: e.target.value }))} /></div>
            <div className="space-y-1.5"><Label className="text-xs">Sort Order</Label>
              <Input type="number" className="h-9 text-sm" value={scholarshipForm.sortOrder} onChange={(e) => setScholarshipForm((p) => ({ ...p, sortOrder: e.target.value }))} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setScholarshipDialogOpen(false)}>Cancel</Button>
            <Button onClick={() => void saveScholarship()} disabled={scholarshipSaving} className="gap-2">
              {scholarshipSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />} {editingScholarship ? "Save" : "Add"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!deleteScholarshipId} onOpenChange={() => setDeleteScholarshipId(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Delete Scholarship</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">Are you sure you want to delete this scholarship?</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteScholarshipId(null)}>Cancel</Button>
            <Button variant="destructive" onClick={() => void confirmDeleteScholarship()}>Delete</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

    </AdminLayout>
  )
}
