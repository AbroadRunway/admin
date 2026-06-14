"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { AdminLayout } from "@/components/admin/admin-layout"
import { FloatingFeedback } from "@/components/admin/floating-feedback"
import { StatusBadge } from "@/components/admin/status-badge"
import {
  MoreHorizontal, CalendarDays, LayoutGrid, List, Link2, Clock,
  Filter, CheckCircle2, XCircle, PlayCircle, Loader2,
  Mail, Phone, User, StickyNote, Ban, CalendarClock,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog"
import { Separator } from "@/components/ui/separator"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { adminModulesApi } from "@/lib/api/modules"
import { ApiError } from "@/lib/api/client"
import type { AdminAppointmentDetailItem, AdminAppointmentListItem, AppointmentStatus } from "@/lib/types/admin-api"
import { toast } from "@/components/ui/use-toast"

const statusOptions = ["All", "UPCOMING", "COMPLETED", "CANCELLED", "NO_SHOW"] as const

const calendarDays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]

const statusChipStyle = (status: AppointmentStatus | string) => {
  switch (status) {
    case "UPCOMING":
      return { bg: "bg-primary/10 hover:bg-primary/20", text: "text-primary", dot: "bg-primary" }
    case "COMPLETED":
      return { bg: "bg-success/10 hover:bg-success/20", text: "text-success", dot: "bg-success" }
    case "CANCELLED":
      return { bg: "bg-destructive/10 hover:bg-destructive/20", text: "text-destructive", dot: "bg-destructive" }
    case "NO_SHOW":
      return { bg: "bg-muted hover:bg-muted/80", text: "text-muted-foreground", dot: "bg-muted-foreground" }
    default:
      return { bg: "bg-muted hover:bg-muted/80", text: "text-muted-foreground", dot: "bg-muted-foreground" }
  }
}

export default function AppointmentsPage() {
  const [items, setItems] = useState<AdminAppointmentListItem[]>([])
  const [status, setStatus] = useState("All")
  const [view, setView] = useState<"list" | "calendar">("list")
  const [search, setSearch] = useState("")
  const [dateFrom, setDateFrom] = useState("")
  const [dateTo, setDateTo] = useState("")
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")
  const [selectedAppt, setSelectedAppt] = useState<AdminAppointmentDetailItem | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [actionBusyId, setActionBusyId] = useState<string | null>(null)
  const [actionBusyType, setActionBusyType] = useState<"complete" | "cancel" | "reschedule" | "notes" | "no_show" | null>(null)
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const now = new Date()
    return new Date(now.getFullYear(), now.getMonth(), 1)
  })
  const [calendarItems, setCalendarItems] = useState<AdminAppointmentListItem[]>([])
  const [cancelDialog, setCancelDialog] = useState<{ open: boolean; id: string | null; reason: string }>({
    open: false,
    id: null,
    reason: "",
  })
  const [rescheduleDialog, setRescheduleDialog] = useState<{ open: boolean; id: string | null; newSlotStart: string }>({
    open: false,
    id: null,
    newSlotStart: "",
  })
  const [notesDialog, setNotesDialog] = useState<{ open: boolean; id: string | null; notes: string }>({
    open: false,
    id: null,
    notes: "",
  })
  const perPage = 10

  const formatDate = (iso: string) => new Date(iso).toLocaleDateString()
  const formatTime = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })

  const buildParams = useCallback(() => {
    const params = new URLSearchParams()
    params.set("page", String(page))
    params.set("limit", String(perPage))
    params.set("sortOrder", "desc")
    if (status !== "All") params.set("status", status)
    if (search.trim()) params.set("search", search.trim())
    if (dateFrom) params.set("dateFrom", new Date(`${dateFrom}T00:00:00.000Z`).toISOString())
    if (dateTo) params.set("dateTo", new Date(`${dateTo}T23:59:59.999Z`).toISOString())
    return params.toString()
  }, [page, perPage, status, search, dateFrom, dateTo])

  const buildCalendarParams = useCallback((page: number) => {
    const start = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), 1)
    const end = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 0, 23, 59, 59, 999)
    const params = new URLSearchParams()
    params.set("page", String(page))
    params.set("limit", "100")
    params.set("sortOrder", "asc")
    params.set("dateFrom", start.toISOString())
    params.set("dateTo", end.toISOString())
    if (status !== "All") params.set("status", status)
    return params.toString()
  }, [calendarMonth, status])

  const load = useCallback(async () => {
    setIsLoading(true)
    setError("")
    try {
      const res = await adminModulesApi.listAppointments(buildParams())
      setItems(res.items)
      setTotal(res.pagination.total)
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Failed to load appointments")
      setItems([])
      setTotal(0)
    } finally {
      setIsLoading(false)
    }
  }, [buildParams])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    let cancelled = false
    const loadCalendar = async () => {
      try {
        const collected: AdminAppointmentListItem[] = []
        let page = 1
        // Cap to 5 pages × 100 = 500 items to avoid runaway requests on huge months.
        for (let i = 0; i < 5; i++) {
          const res = await adminModulesApi.listAppointments(buildCalendarParams(page))
          if (cancelled) return
          collected.push(...res.items)
          if (res.items.length < 100 || collected.length >= res.pagination.total) break
          page += 1
        }
        if (!cancelled) setCalendarItems(collected)
      } catch (e) {
        if (!cancelled) {
          setCalendarItems([])
          setError(e instanceof ApiError ? e.message : "Failed to load calendar appointments")
        }
      }
    }
    void loadCalendar()
    return () => {
      cancelled = true
    }
  }, [buildCalendarParams])

  const totalPages = Math.max(1, Math.ceil(total / perPage))

  const stats = {
    scheduled: items.filter((a) => a.status === "UPCOMING").length,
    completed: items.filter((a) => a.status === "COMPLETED").length,
    cancelled: items.filter((a) => a.status === "CANCELLED").length,
  }

  const calendarCells = useMemo(() => {
    const year = calendarMonth.getFullYear()
    const month = calendarMonth.getMonth()
    const firstDay = new Date(year, month, 1)
    const daysInMonth = new Date(year, month + 1, 0).getDate()
    const startOffset = (firstDay.getDay() + 6) % 7 // Monday first

    const byDay = new Map<number, AdminAppointmentListItem[]>()
    for (const appt of calendarItems) {
      const d = new Date(appt.scheduledAt)
      if (d.getFullYear() === year && d.getMonth() === month) {
        const day = d.getDate()
        const list = byDay.get(day) || []
        list.push(appt)
        byDay.set(day, list)
      }
    }
    byDay.forEach((list) => {
      list.sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime())
    })

    const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7
    const cells = Array.from({ length: totalCells }, (_, i) => {
      const dayNum = i - startOffset + 1
      const inMonth = dayNum >= 1 && dayNum <= daysInMonth
      return {
        day: inMonth ? dayNum : 0,
        appointments: inMonth ? byDay.get(dayNum) || [] : [],
      }
    })
    return cells
  }, [calendarMonth, calendarItems])

  const today = useMemo(() => new Date(), [])
  const isCellToday = useCallback(
    (day: number) =>
      day > 0 &&
      day === today.getDate() &&
      calendarMonth.getMonth() === today.getMonth() &&
      calendarMonth.getFullYear() === today.getFullYear(),
    [calendarMonth, today]
  )

  const selectedStatusLabel = useMemo(() => selectedAppt?.status?.toLowerCase() || "", [selectedAppt])

  const openDetails = async (id: string) => {
    setSelectedAppt(null)
    setDetailLoading(true)
    try {
      const detail = await adminModulesApi.getAppointmentById(id)
      setSelectedAppt(detail)
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Failed to load appointment details")
    } finally {
      setDetailLoading(false)
    }
  }

  const refreshAfterMutation = async (id?: string) => {
    await load()
    if (id && selectedAppt?.id === id) {
      const latest = await adminModulesApi.getAppointmentById(id)
      setSelectedAppt(latest)
    }
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("admin:counts-refresh"))
    }
  }

  const doComplete = async (id: string) => {
    setActionBusyId(id)
    setActionBusyType("complete")
    setError("")
    setSuccess("")
    try {
      await adminModulesApi.markAppointmentCompleted(id)
      await refreshAfterMutation(id)
      setSuccess("Appointment marked as completed.")
      toast({ title: "Appointment completed" })
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Failed to mark completed")
    } finally {
      setActionBusyId(null)
      setActionBusyType(null)
    }
  }

  const doCancel = async (id: string, reason?: string) => {
    setActionBusyId(id)
    setActionBusyType("cancel")
    setError("")
    setSuccess("")
    try {
      await adminModulesApi.cancelAppointment(id, reason)
      await refreshAfterMutation(id)
      setSuccess("Appointment cancelled successfully.")
      toast({ title: "Appointment cancelled" })
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Failed to cancel appointment")
    } finally {
      setActionBusyId(null)
      setActionBusyType(null)
    }
  }

  const doReschedule = async (id: string, newSlotStart: string) => {
    setActionBusyId(id)
    setActionBusyType("reschedule")
    setError("")
    setSuccess("")
    try {
      await adminModulesApi.rescheduleAppointment(id, newSlotStart)
      await refreshAfterMutation(id)
      setSuccess("Appointment rescheduled successfully.")
      toast({ title: "Appointment rescheduled" })
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Failed to reschedule appointment")
    } finally {
      setActionBusyId(null)
      setActionBusyType(null)
    }
  }

  const doNoShow = async (id: string) => {
    setActionBusyId(id)
    setActionBusyType("no_show")
    setError("")
    setSuccess("")
    try {
      await adminModulesApi.markAppointmentNoShow(id)
      await refreshAfterMutation(id)
      setSuccess("Appointment marked as no-show.")
      toast({ title: "Appointment marked as no-show" })
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Failed to mark no-show")
    } finally {
      setActionBusyId(null)
      setActionBusyType(null)
    }
  }

  const doNotes = async (id: string, notes: string) => {
    setActionBusyId(id)
    setActionBusyType("notes")
    setError("")
    setSuccess("")
    try {
      await adminModulesApi.updateAppointmentNotes(id, notes)
      await refreshAfterMutation(id)
      setSuccess("Appointment notes updated.")
      toast({ title: "Notes updated" })
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Failed to update notes")
    } finally {
      setActionBusyId(null)
      setActionBusyType(null)
    }
  }

  const openCancelDialog = (id: string) => setCancelDialog({ open: true, id, reason: "" })
  const openRescheduleDialog = (id: string, scheduledAt?: string) =>
    setRescheduleDialog({ open: true, id, newSlotStart: scheduledAt || "" })
  const openNotesDialog = (id: string, notes?: string) =>
    setNotesDialog({ open: true, id, notes: notes || "" })

  const selectCalendarDay = (day: number) => {
    const picked = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), day)
    const asDate = picked.toISOString().slice(0, 10)
    setDateFrom(asDate)
    setDateTo(asDate)
    setPage(1)
    setView("list")
  }

  return (
    <AdminLayout breadcrumbs={[{ label: "Dashboard", href: "/" }, { label: "Appointments" }]}>
      <div className="space-y-5">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Appointments</h1>
            <p className="text-sm text-muted-foreground mt-0.5">{total} total appointments</p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => void load()} disabled={isLoading}>
              {isLoading ? <><Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" />Refreshing</> : "Refresh"}
            </Button>
            <div className="flex items-center gap-1 bg-muted rounded-lg p-1">
              <Button variant={view === "list" ? "default" : "ghost"} size="sm" className="h-7 px-2 gap-1.5" onClick={() => setView("list")}>
                <List className="w-3.5 h-3.5" />List
              </Button>
              <Button variant={view === "calendar" ? "default" : "ghost"} size="sm" className="h-7 px-2 gap-1.5" onClick={() => setView("calendar")}>
                <LayoutGrid className="w-3.5 h-3.5" />Calendar
              </Button>
            </div>
          </div>
        </div>

        {/* Quick Stats */}
        <div className="grid grid-cols-3 gap-3 sm:gap-4">
          <div className="bg-card border border-border rounded-xl p-3 sm:p-4 flex items-center gap-2 sm:gap-3">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0"><PlayCircle className="w-4 h-4 sm:w-5 sm:h-5 text-primary" /></div>
            <div><p className="text-xl sm:text-2xl font-bold text-foreground">{stats.scheduled}</p><p className="text-xs text-muted-foreground">Scheduled</p></div>
          </div>
          <div className="bg-card border border-border rounded-xl p-3 sm:p-4 flex items-center gap-2 sm:gap-3">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-success/10 flex items-center justify-center shrink-0"><CheckCircle2 className="w-4 h-4 sm:w-5 sm:h-5 text-success" /></div>
            <div><p className="text-xl sm:text-2xl font-bold text-foreground">{stats.completed}</p><p className="text-xs text-muted-foreground">Completed</p></div>
          </div>
          <div className="bg-card border border-border rounded-xl p-3 sm:p-4 flex items-center gap-2 sm:gap-3">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-destructive/10 flex items-center justify-center shrink-0"><XCircle className="w-4 h-4 sm:w-5 sm:h-5 text-destructive" /></div>
            <div><p className="text-xl sm:text-2xl font-bold text-foreground">{stats.cancelled}</p><p className="text-xs text-muted-foreground">Cancelled</p></div>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <Filter className="w-4 h-4 text-muted-foreground shrink-0 hidden sm:block" />
          <Select value={status} onValueChange={(v) => { setStatus(v); setPage(1) }}>
            <SelectTrigger className="w-36 sm:w-40 h-9"><SelectValue /></SelectTrigger>
            <SelectContent>
              {statusOptions.map((s) => (
                <SelectItem key={s} value={s}>{s === "All" ? "All Statuses" : s.replace("_", " ")}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <input type="text" placeholder="Search student" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1) }} className="h-9 px-3 rounded-md border border-input bg-background text-sm focus:outline-none focus:ring-1 focus:ring-ring flex-1 min-w-0 sm:flex-none sm:w-44" />
          <input value={dateFrom} onChange={(e) => { setDateFrom(e.target.value); setPage(1) }} type="date" className="h-9 px-3 rounded-md border border-input bg-background text-sm focus:outline-none focus:ring-1 focus:ring-ring flex-1 min-w-0 sm:flex-none sm:w-auto" />
          <span className="text-muted-foreground text-sm hidden sm:block">to</span>
          <input value={dateTo} onChange={(e) => { setDateTo(e.target.value); setPage(1) }} type="date" className="h-9 px-3 rounded-md border border-input bg-background text-sm focus:outline-none focus:ring-1 focus:ring-ring flex-1 min-w-0 sm:flex-none sm:w-auto" />
        </div>
        <FloatingFeedback
          error={error}
          success={success}
          onDismissError={() => setError("")}
          onDismissSuccess={() => setSuccess("")}
        />

        {view === "list" ? (
          /* List View */
          <div className="bg-card border border-border rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/40">
                    {["Student", "Counselor", "Date", "Time", "Duration", "Status", "Meeting Link", ""].map((h) => (
                      <th key={h} className="text-left px-5 py-3.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {isLoading ? (
                    <tr><td colSpan={8} className="px-5 py-12 text-center text-muted-foreground"><Loader2 className="w-4 h-4 inline animate-spin mr-2" />Loading…</td></tr>
                  ) : items.map((appt) => (
                    <tr
                      key={appt.id}
                      className="hover:bg-muted/20 transition-colors cursor-pointer"
                      onClick={() => void openDetails(appt.id)}
                    >
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2">
                          <Avatar className="w-7 h-7">
                            <AvatarFallback className="bg-primary/10 text-primary text-xs font-bold">
                              {appt.userName.split(" ").map((n) => n[0]).join("")}
                            </AvatarFallback>
                          </Avatar>
                          <span className="font-medium text-foreground whitespace-nowrap">{appt.userName}</span>
                        </div>
                      </td>
                      <td className="px-5 py-4 text-muted-foreground whitespace-nowrap">{appt.userEmail || "—"}</td>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-1.5 text-muted-foreground whitespace-nowrap"><CalendarDays className="w-3.5 h-3.5" />{formatDate(appt.scheduledAt)}</div>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-1.5 text-muted-foreground whitespace-nowrap"><Clock className="w-3.5 h-3.5" />{formatTime(appt.scheduledAt)}</div>
                      </td>
                      <td className="px-5 py-4 text-muted-foreground whitespace-nowrap">{appt.duration} min</td>
                      <td className="px-5 py-4"><StatusBadge status={(appt.status as AppointmentStatus).toLowerCase()} /></td>
                      <td className="px-5 py-4" onClick={(e) => e.stopPropagation()}>
                        {appt.meetingLink ? (
                          <a href={appt.meetingLink} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 text-primary hover:underline text-xs font-medium">
                            <Link2 className="w-3.5 h-3.5" />Join
                          </a>
                        ) : (
                          <span className="text-muted-foreground text-xs">—</span>
                        )}
                      </td>
                      <td className="px-5 py-4 text-right" onClick={(e) => e.stopPropagation()}>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="w-8 h-8"><MoreHorizontal className="w-4 h-4" /></Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => void openDetails(appt.id)}>View Details</DropdownMenuItem>
                            <DropdownMenuItem disabled={actionBusyId === appt.id || appt.status !== "UPCOMING"} onClick={() => openRescheduleDialog(appt.id, appt.scheduledAt)}>Reschedule</DropdownMenuItem>
                            <DropdownMenuItem disabled={actionBusyId === appt.id || appt.status === "COMPLETED" || appt.status === "CANCELLED" || appt.status === "NO_SHOW"} onClick={() => void doComplete(appt.id)}>Mark Completed</DropdownMenuItem>
                            <DropdownMenuItem disabled={actionBusyId === appt.id || appt.status === "COMPLETED" || appt.status === "CANCELLED" || appt.status === "NO_SHOW"} onClick={() => void doNoShow(appt.id)}>Mark No-show</DropdownMenuItem>
                            <DropdownMenuItem disabled={actionBusyId === appt.id} onClick={() => openNotesDialog(appt.id, appt.notes)}>Add Notes</DropdownMenuItem>
                            <DropdownMenuItem disabled={actionBusyId === appt.id || appt.status !== "UPCOMING"} className="text-destructive focus:text-destructive" onClick={() => openCancelDialog(appt.id)}>Cancel</DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex items-center justify-between px-5 py-3.5 border-t border-border">
              <p className="text-sm text-muted-foreground">Showing {total === 0 ? 0 : ((page - 1) * perPage + 1)}–{Math.min(page * perPage, total)} of {total}</p>
              <div className="flex items-center gap-1">
                <Button variant="outline" size="sm" disabled={page === 1} onClick={() => setPage(p => p - 1)}>Prev</Button>
                {Array.from({ length: totalPages }, (_, i) => (
                  <Button key={i} variant={page === i + 1 ? "default" : "outline"} size="sm" className="w-8 h-8 p-0" onClick={() => setPage(i + 1)}>{i + 1}</Button>
                ))}
                <Button variant="outline" size="sm" disabled={page === totalPages || totalPages === 0} onClick={() => setPage(p => p + 1)}>Next</Button>
              </div>
            </div>
          </div>
        ) : (
          /* Calendar View */
          <div className="bg-card border border-border rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-border flex items-center justify-between">
              <h2 className="font-semibold text-foreground">
                {calendarMonth.toLocaleDateString([], { month: "long", year: "numeric" })}
              </h2>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={() => setCalendarMonth((d) => new Date(d.getFullYear(), d.getMonth() - 1, 1))}>Prev</Button>
                <Button variant="outline" size="sm" onClick={() => setCalendarMonth((d) => new Date(d.getFullYear(), d.getMonth() + 1, 1))}>Next</Button>
              </div>
            </div>
            <div className="p-3 sm:p-4">
              <div className="grid grid-cols-7 gap-0.5 sm:gap-1 mb-1">
                {calendarDays.map((d) => (
                  <div key={d} className="text-center text-[10px] sm:text-xs font-semibold text-muted-foreground py-1 sm:py-2">{d}</div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-0.5 sm:gap-1">
                {calendarCells.map((cell, i) => {
                  const todayCell = isCellToday(cell.day)
                  const visibleAppts = cell.appointments.slice(0, 3)
                  const extraCount = cell.appointments.length - visibleAppts.length
                  return (
                    <div
                      key={i}
                      className={`min-h-20 sm:min-h-28 rounded-md sm:rounded-lg p-1 sm:p-1.5 border flex flex-col ${
                        cell.day > 0
                          ? `border-border ${todayCell ? "bg-primary/5" : "bg-card"} hover:bg-muted/30 transition-colors`
                          : "border-transparent bg-transparent"
                      }`}
                    >
                      {cell.day > 0 && (
                        <>
                          <div className="flex items-center justify-between mb-0.5 sm:mb-1">
                            <button
                              type="button"
                              onClick={() => selectCalendarDay(cell.day)}
                              title="View appointments on this day"
                              className={`text-[10px] sm:text-xs font-semibold leading-none ${
                                todayCell
                                  ? "w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-primary text-primary-foreground inline-flex items-center justify-center"
                                  : "text-foreground hover:text-primary px-1"
                              }`}
                            >
                              {cell.day}
                            </button>
                          </div>
                          <div className="flex-1 space-y-0.5 sm:space-y-1 overflow-hidden">
                            {visibleAppts.map((appt) => {
                              const s = statusChipStyle(appt.status)
                              return (
                                <button
                                  key={appt.id}
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    void openDetails(appt.id)
                                  }}
                                  title={`${formatTime(appt.scheduledAt)} · ${appt.userName}`}
                                  className={`w-full text-left rounded px-1 py-0.5 sm:px-1.5 sm:py-1 text-[9px] sm:text-[10px] truncate flex items-center gap-1 ${s.bg} ${s.text} transition-colors`}
                                >
                                  <span className={`w-1 h-1 sm:w-1.5 sm:h-1.5 rounded-full shrink-0 ${s.dot}`} />
                                  <span className="font-semibold hidden sm:inline shrink-0">
                                    {formatTime(appt.scheduledAt)}
                                  </span>
                                  <span className="truncate">{appt.userName}</span>
                                </button>
                              )
                            })}
                            {extraCount > 0 && (
                              <button
                                type="button"
                                onClick={() => selectCalendarDay(cell.day)}
                                className="text-[9px] sm:text-[10px] text-primary font-medium hover:underline pl-1"
                              >
                                +{extraCount} more
                              </button>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Detail Modal */}
      {(selectedAppt || detailLoading) && (
        <Dialog
          open={!!selectedAppt || detailLoading}
          onOpenChange={(open) => {
            if (!open) setSelectedAppt(null)
          }}
        >
          <DialogContent className="max-w-[calc(100%-2rem)] sm:max-w-xl gap-0 overflow-hidden p-0">
            <DialogHeader className="sr-only">
              <DialogTitle>Appointment Details</DialogTitle>
            </DialogHeader>
            {detailLoading ? (
              <div className="py-16 text-center text-muted-foreground text-sm">
                <Loader2 className="w-5 h-5 inline animate-spin mr-2 align-middle" />
                Loading details…
              </div>
            ) : selectedAppt ? (
              <>
                <div className="border-b border-border bg-muted/30 px-6 pt-6 pb-4 pr-14">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex items-start gap-3 min-w-0">
                      <Avatar className="h-12 w-12 shrink-0 rounded-xl border border-border">
                        <AvatarFallback className="rounded-xl bg-primary/10 text-primary text-sm font-bold">
                          {selectedAppt.userName
                            .split(" ")
                            .map((n) => n[0])
                            .join("")
                            .slice(0, 2)
                            .toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Student</p>
                        <h2 className="text-lg font-semibold text-foreground leading-tight truncate">{selectedAppt.userName}</h2>
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <StatusBadge status={selectedStatusLabel} />
                          {selectedAppt.topic ? (
                            <span className="text-xs text-muted-foreground truncate max-w-[220px]" title={selectedAppt.topic}>
                              {selectedAppt.topic}
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="max-h-[min(60vh,520px)] overflow-y-auto px-6 py-5 space-y-6">
                  <section className="space-y-3">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                      <CalendarClock className="h-3.5 w-3.5" />
                      Schedule
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="rounded-xl border border-border bg-card px-3 py-2.5">
                        <p className="text-[11px] text-muted-foreground">Date</p>
                        <p className="text-sm font-medium text-foreground">{formatDate(selectedAppt.scheduledAt)}</p>
                      </div>
                      <div className="rounded-xl border border-border bg-card px-3 py-2.5">
                        <p className="text-[11px] text-muted-foreground">Time</p>
                        <p className="text-sm font-medium text-foreground">{formatTime(selectedAppt.scheduledAt)}</p>
                      </div>
                      <div className="rounded-xl border border-border bg-card px-3 py-2.5">
                        <p className="text-[11px] text-muted-foreground">Duration</p>
                        <p className="text-sm font-medium text-foreground">{selectedAppt.duration} min</p>
                      </div>
                    </div>
                  </section>

                  <Separator />

                  <section className="space-y-3">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                      <User className="h-3.5 w-3.5" />
                      Contact
                    </h3>
                    <div className="space-y-2">
                      <div className="flex items-start gap-2 rounded-xl border border-border bg-card px-3 py-2.5">
                        <Mail className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <p className="text-[11px] text-muted-foreground">Email</p>
                          {selectedAppt.userEmail ? (
                            <a href={`mailto:${selectedAppt.userEmail}`} className="text-sm font-medium text-primary hover:underline break-all">
                              {selectedAppt.userEmail}
                            </a>
                          ) : (
                            <p className="text-sm text-muted-foreground italic">Not provided</p>
                          )}
                        </div>
                      </div>
                      <div className="flex items-start gap-2 rounded-xl border border-border bg-card px-3 py-2.5">
                        <Phone className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <p className="text-[11px] text-muted-foreground">Phone</p>
                          <p className="text-sm font-medium text-foreground break-all">
                            {selectedAppt.user?.phone || selectedAppt.userPhone ? (
                              selectedAppt.user?.phone || selectedAppt.userPhone
                            ) : (
                              <span className="text-muted-foreground font-normal italic">Not provided</span>
                            )}
                          </p>
                        </div>
                      </div>
                    </div>
                  </section>

                  {(selectedAppt.status === "CANCELLED" || selectedAppt.status === "COMPLETED" || selectedAppt.completedAt) && (
                    <>
                      <Separator />
                      <section className="space-y-3">
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Outcome</h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {selectedAppt.status === "CANCELLED" && (
                            <div className="rounded-xl border border-border bg-card px-3 py-2.5">
                              <p className="text-[11px] text-muted-foreground">Cancelled by</p>
                              <p className="text-sm font-medium text-foreground">
                                {selectedAppt.cancelledBy ? (
                                  selectedAppt.cancelledBy
                                ) : (
                                  <span className="text-muted-foreground font-normal italic">—</span>
                                )}
                              </p>
                            </div>
                          )}
                          <div className="rounded-xl border border-border bg-card px-3 py-2.5">
                            <p className="text-[11px] text-muted-foreground">Completed at</p>
                            <p className="text-sm font-medium text-foreground">
                              {selectedAppt.completedAt
                                ? `${formatDate(selectedAppt.completedAt)} · ${formatTime(selectedAppt.completedAt)}`
                                : <span className="text-muted-foreground font-normal italic">—</span>}
                            </p>
                          </div>
                        </div>
                      </section>
                    </>
                  )}

                  <Separator />

                  <section className="space-y-2">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                      <StickyNote className="h-3.5 w-3.5" />
                      Internal notes
                    </h3>
                    <div className="rounded-xl border border-dashed border-border bg-muted/20 px-3 py-3 min-h-12">
                      {selectedAppt.notes?.trim() ? (
                        <p className="text-sm text-foreground whitespace-pre-wrap wrap-break-word">{selectedAppt.notes}</p>
                      ) : (
                        <p className="text-sm text-muted-foreground italic">No notes yet. Use &quot;Edit notes&quot; to add context for your team.</p>
                      )}
                    </div>
                  </section>

                  <section className="space-y-2">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                      <Link2 className="h-3.5 w-3.5" />
                      Meeting link
                    </h3>
                    {selectedAppt.status === "UPCOMING" && selectedAppt.meetingLink ? (
                      <a
                        href={selectedAppt.meetingLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 rounded-xl border border-primary/30 bg-primary/5 px-3 py-2.5 text-sm font-medium text-primary hover:bg-primary/10 transition-colors"
                      >
                        <Link2 className="h-4 w-4 shrink-0" />
                        Open join link
                      </a>
                    ) : (
                      <p className="text-sm text-muted-foreground rounded-xl border border-border bg-muted/10 px-3 py-2.5">
                        {selectedAppt.status !== "UPCOMING"
                          ? "Join link is hidden for cancelled, completed, or no-show appointments."
                          : selectedAppt.meetingLink
                            ? "Link unavailable."
                            : "No meeting link on file yet."}
                      </p>
                    )}
                  </section>
                </div>

                <div className="border-t border-border bg-muted/20 px-6 py-4">
                  <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <Button variant="outline" className="w-full sm:w-auto" onClick={() => setSelectedAppt(null)}>
                      Close
                    </Button>
                    <div className="flex flex-wrap gap-2 justify-end">
                      {selectedAppt.status === "UPCOMING" && (
                        <>
                          <Button
                            size="sm"
                            variant="secondary"
                            disabled={actionBusyId === selectedAppt.id}
                            className="gap-1.5"
                            onClick={() => openRescheduleDialog(selectedAppt.id, selectedAppt.scheduledAt)}
                          >
                            <CalendarDays className="h-3.5 w-3.5" />
                            Reschedule
                          </Button>
                          <Button
                            size="sm"
                            variant="secondary"
                            disabled={actionBusyId === selectedAppt.id}
                            className="gap-1.5"
                            onClick={() => void doComplete(selectedAppt.id)}
                          >
                            {actionBusyId === selectedAppt.id && actionBusyType === "complete" ? (
                              <>
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                Completing…
                              </>
                            ) : (
                              <>
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Mark complete
                              </>
                            )}
                          </Button>
                          <Button
                            size="sm"
                            variant="secondary"
                            disabled={actionBusyId === selectedAppt.id}
                            className="gap-1.5"
                            onClick={() => void doNoShow(selectedAppt.id)}
                          >
                            {actionBusyId === selectedAppt.id && actionBusyType === "no_show" ? (
                              <>
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                Updating…
                              </>
                            ) : (
                              <>
                                <XCircle className="h-3.5 w-3.5" />
                                No-show
                              </>
                            )}
                          </Button>
                          <Button
                            variant="destructive"
                            size="sm"
                            className="gap-1.5"
                            disabled={actionBusyId === selectedAppt.id}
                            onClick={() => openCancelDialog(selectedAppt.id)}
                          >
                            {actionBusyId === selectedAppt.id && actionBusyType === "cancel" ? (
                              <>
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                Cancelling…
                              </>
                            ) : (
                              <>
                                <Ban className="h-3.5 w-3.5" />
                                Cancel appointment
                              </>
                            )}
                          </Button>
                        </>
                      )}
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-1.5"
                        disabled={actionBusyId === selectedAppt.id}
                        onClick={() => openNotesDialog(selectedAppt.id, selectedAppt.notes)}
                      >
                        <StickyNote className="h-3.5 w-3.5" />
                        {actionBusyId === selectedAppt.id && actionBusyType === "notes" ? "Saving…" : "Edit notes"}
                      </Button>
                    </div>
                  </div>
                  {selectedAppt.status !== "UPCOMING" && (
                    <p className="mt-3 text-xs text-muted-foreground">
                      This appointment is read-only. Only notes can be updated.
                    </p>
                  )}
                </div>
              </>
            ) : null}
          </DialogContent>
        </Dialog>
      )}

      <Dialog open={cancelDialog.open} onOpenChange={(open) => setCancelDialog((s) => ({ ...s, open }))}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Cancel Appointment</DialogTitle></DialogHeader>
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">Optional reason will be appended to appointment notes.</p>
            <Textarea
              value={cancelDialog.reason}
              onChange={(e) => setCancelDialog((s) => ({ ...s, reason: e.target.value }))}
              placeholder="Cancellation reason"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCancelDialog({ open: false, id: null, reason: "" })}>Close</Button>
            <Button
              variant="destructive"
              disabled={!cancelDialog.id || actionBusyId === cancelDialog.id}
              onClick={async () => {
                if (!cancelDialog.id) return
                await doCancel(cancelDialog.id, cancelDialog.reason.trim() || undefined)
                setCancelDialog({ open: false, id: null, reason: "" })
              }}
            >
              {actionBusyId === cancelDialog.id && actionBusyType === "cancel" ? "Cancelling..." : "Confirm Cancel"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={rescheduleDialog.open} onOpenChange={(open) => setRescheduleDialog((s) => ({ ...s, open }))}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Reschedule Appointment</DialogTitle></DialogHeader>
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">Provide ISO datetime with timezone (e.g. 2026-03-27T12:00:00+05:30).</p>
            <Input
              value={rescheduleDialog.newSlotStart}
              onChange={(e) => setRescheduleDialog((s) => ({ ...s, newSlotStart: e.target.value }))}
              placeholder="2026-03-27T12:00:00+05:30"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRescheduleDialog({ open: false, id: null, newSlotStart: "" })}>Close</Button>
            <Button
              disabled={!rescheduleDialog.id || !rescheduleDialog.newSlotStart.trim() || actionBusyId === rescheduleDialog.id}
              onClick={async () => {
                if (!rescheduleDialog.id) return
                await doReschedule(rescheduleDialog.id, rescheduleDialog.newSlotStart.trim())
                setRescheduleDialog({ open: false, id: null, newSlotStart: "" })
              }}
            >
              {actionBusyId === rescheduleDialog.id && actionBusyType === "reschedule" ? "Rescheduling..." : "Confirm Reschedule"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={notesDialog.open} onOpenChange={(open) => setNotesDialog((s) => ({ ...s, open }))}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Update Notes</DialogTitle></DialogHeader>
          <Textarea
            value={notesDialog.notes}
            onChange={(e) => setNotesDialog((s) => ({ ...s, notes: e.target.value }))}
            placeholder="Add internal notes"
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setNotesDialog({ open: false, id: null, notes: "" })}>Close</Button>
            <Button
              disabled={!notesDialog.id || actionBusyId === notesDialog.id}
              onClick={async () => {
                if (!notesDialog.id) return
                await doNotes(notesDialog.id, notesDialog.notes)
                setNotesDialog({ open: false, id: null, notes: "" })
              }}
            >
              {actionBusyId === notesDialog.id && actionBusyType === "notes" ? "Saving..." : "Save Notes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  )
}
