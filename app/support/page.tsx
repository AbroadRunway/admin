"use client"

import { useCallback, useEffect, useState } from "react"
import { AdminLayout } from "@/components/admin/admin-layout"
import { FloatingFeedback } from "@/components/admin/floating-feedback"
import { StatusBadge } from "@/components/admin/status-badge"
import {
  Search, MoreHorizontal, Paperclip, Loader2,
  AlertCircle, Clock, CheckCircle2, XCircle, ExternalLink,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from "@/components/ui/dialog"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { adminModulesApi } from "@/lib/api/modules"
import { ApiError } from "@/lib/api/client"
import type {
  AdminSupportTicketDetail,
  AdminSupportTicketListItem,
  SupportTicketCategory,
  SupportTicketStatus,
} from "@/lib/types/admin-api"
import { toast } from "@/components/ui/use-toast"

const STATUS_OPTIONS = ["All", "OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"] as const

const CATEGORY_OPTIONS: { value: "All" | SupportTicketCategory; label: string }[] = [
  { value: "All", label: "All categories" },
  { value: "TECHNICAL_ISSUE", label: "Technical Issue" },
  { value: "ADMISSION_QUERY", label: "Admission Query" },
  { value: "DOCUMENT_HELP", label: "Document Help" },
  { value: "PAYMENT_ISSUE", label: "Payment Issue" },
  { value: "GENERAL_INQUIRY", label: "General Inquiry" },
  { value: "OTHER", label: "Other" },
]

function initialsFromDisplay(name: string): string {
  const t = name.trim()
  if (!t) return "?"
  const parts = t.split(/\s+/).filter(Boolean)
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase()
  if (t.length >= 2) return t.slice(0, 2).toUpperCase()
  return t[0].toUpperCase()
}

function statusLabel(s: string): string {
  if (s === "All") return "All statuses"
  return s.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
}

const statCards = [
  { status: "OPEN" as const, label: "Open", icon: AlertCircle, color: "text-destructive", bg: "bg-destructive/10" },
  { status: "IN_PROGRESS" as const, label: "In Progress", icon: Clock, color: "text-warning-foreground", bg: "bg-warning/10" },
  { status: "RESOLVED" as const, label: "Resolved", icon: CheckCircle2, color: "text-success", bg: "bg-success/10" },
  { status: "CLOSED" as const, label: "Closed", icon: XCircle, color: "text-muted-foreground", bg: "bg-muted" },
]

export default function SupportPage() {
  const [items, setItems] = useState<AdminSupportTicketListItem[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const perPage = 10
  const [search, setSearch] = useState("")
  const [categoryFilter, setCategoryFilter] = useState<"All" | SupportTicketCategory>("All")
  const [statusFilter, setStatusFilter] = useState<(typeof STATUS_OPTIONS)[number]>("All")
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState("")

  const [counts, setCounts] = useState({ OPEN: 0, IN_PROGRESS: 0, RESOLVED: 0, CLOSED: 0 })

  const [selectedId, setSelectedId] = useState<string | null>(null)
  /** Row label in the current filtered list (1-based across pages), shown instead of UUID */
  const [selectedDisplayNumber, setSelectedDisplayNumber] = useState<number | null>(null)
  const [detail, setDetail] = useState<AdminSupportTicketDetail | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [statusBusy, setStatusBusy] = useState(false)

  const buildParams = useCallback(() => {
    const params = new URLSearchParams()
    params.set("page", String(page))
    params.set("limit", String(perPage))
    if (statusFilter !== "All") params.set("status", statusFilter)
    if (categoryFilter !== "All") params.set("category", categoryFilter)
    if (search.trim()) params.set("search", search.trim())
    return params.toString()
  }, [page, perPage, statusFilter, categoryFilter, search])

  const loadStats = useCallback(async () => {
    try {
      const [open, prog, resolved, closed] = await Promise.all([
        adminModulesApi.listSupportTickets("status=OPEN&page=1&limit=1"),
        adminModulesApi.listSupportTickets("status=IN_PROGRESS&page=1&limit=1"),
        adminModulesApi.listSupportTickets("status=RESOLVED&page=1&limit=1"),
        adminModulesApi.listSupportTickets("status=CLOSED&page=1&limit=1"),
      ])
      setCounts({
        OPEN: open.pagination.total,
        IN_PROGRESS: prog.pagination.total,
        RESOLVED: resolved.pagination.total,
        CLOSED: closed.pagination.total,
      })
    } catch {
      setCounts({ OPEN: 0, IN_PROGRESS: 0, RESOLVED: 0, CLOSED: 0 })
    }
  }, [])

  const load = useCallback(async () => {
    setIsLoading(true)
    setError("")
    try {
      const res = await adminModulesApi.listSupportTickets(buildParams())
      setItems(res.items)
      setTotal(res.pagination.total)
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Failed to load tickets")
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
    void loadStats()
  }, [loadStats])

  const openDetail = async (id: string, displayNumber: number) => {
    setSelectedId(id)
    setSelectedDisplayNumber(displayNumber)
    setDetail(null)
    setDetailLoading(true)
    try {
      const d = await adminModulesApi.getSupportTicketById(id)
      setDetail(d)
    } catch (e) {
      toast({
        title: "Could not load ticket",
        description: e instanceof ApiError ? e.message : "Unknown error",
        variant: "destructive",
      })
      setSelectedId(null)
      setSelectedDisplayNumber(null)
    } finally {
      setDetailLoading(false)
    }
  }

  const patchStatus = async (id: string, status: SupportTicketStatus) => {
    setStatusBusy(true)
    try {
      const updated = await adminModulesApi.updateSupportTicketStatus(id, status)
      if (selectedId === id) setDetail(updated)
      toast({ title: "Status updated" })
      void load()
      void loadStats()
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("admin:counts-refresh"))
      }
    } catch (e) {
      toast({
        title: "Update failed",
        description: e instanceof ApiError ? e.message : "Unknown error",
        variant: "destructive",
      })
    } finally {
      setStatusBusy(false)
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / perPage))
  const showingFrom = total === 0 ? 0 : (page - 1) * perPage + 1
  const showingTo = Math.min(page * perPage, total)

  return (
    <AdminLayout breadcrumbs={[{ label: "Dashboard", href: "/" }, { label: "Support Tickets" }]}>
      <div className="space-y-5">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Support Tickets</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {isLoading ? "Loading…" : `${total} ticket${total === 1 ? "" : "s"} total`}
          </p>
        </div>

        <FloatingFeedback error={error} onDismissError={() => setError("")} />

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {statCards.map(({ status, label, icon: Icon, color, bg }) => (
            <button
              key={status}
              type="button"
              onClick={() => {
                setStatusFilter((f) => (f === status ? "All" : status))
                setPage(1)
              }}
              className={`bg-card border rounded-xl p-4 flex items-center gap-3 text-left hover:shadow-md transition-all ${
                statusFilter === status ? "border-primary ring-1 ring-primary" : "border-border"
              }`}
            >
              <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${bg}`}>
                <Icon className={`w-5 h-5 ${color}`} />
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground">{counts[status]}</p>
                <p className="text-xs text-muted-foreground">{label}</p>
              </div>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2 sm:gap-3">
          <div className="relative w-full sm:flex-1 sm:min-w-48">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search subject or description…"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
              className="pl-9 h-9"
            />
          </div>
          <Select
            value={categoryFilter}
            onValueChange={(v) => {
              setCategoryFilter(v as "All" | SupportTicketCategory)
              setPage(1)
            }}
          >
            <SelectTrigger className="w-[200px] h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {CATEGORY_OPTIONS.map((c) => (
                <SelectItem key={c.value} value={c.value}>
                  {c.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={statusFilter}
            onValueChange={(v) => {
              setStatusFilter(v as (typeof STATUS_OPTIONS)[number])
              setPage(1)
            }}
          >
            <SelectTrigger className="w-40 h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STATUS_OPTIONS.map((s) => (
                <SelectItem key={s} value={s}>
                  {statusLabel(s)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/40">
                  {["#", "Subject", "Student", "Category", "Status", "Created", "Updated", ""].map((h) => (
                    <th
                      key={h}
                      className="text-left px-5 py-3.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider whitespace-nowrap"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {isLoading && items.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="text-center py-16 text-muted-foreground">
                      <Loader2 className="w-6 h-6 animate-spin inline-block" />
                    </td>
                  </tr>
                ) : items.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="text-center py-16 text-muted-foreground">
                      No tickets found
                    </td>
                  </tr>
                ) : (
                  items.map((ticket, index) => {
                    const rowNumber = (page - 1) * perPage + index + 1
                    return (
                    <tr
                      key={ticket.id}
                      className="hover:bg-muted/20 transition-colors cursor-pointer"
                      title="View details"
                      onClick={() => void openDetail(ticket.id, rowNumber)}
                    >
                      <td className="px-5 py-4 w-12">
                        <span className="text-sm font-medium text-muted-foreground tabular-nums">{rowNumber}</span>
                      </td>
                      <td className="px-5 py-4 font-medium text-foreground max-w-[220px] truncate">{ticket.subject}</td>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2">
                          <Avatar className="w-6 h-6">
                            <AvatarFallback className="bg-primary/10 text-primary text-[10px] font-bold">
                              {initialsFromDisplay(ticket.studentDisplay)}
                            </AvatarFallback>
                          </Avatar>
                          <span className="text-muted-foreground whitespace-nowrap max-w-[140px] truncate">
                            {ticket.studentDisplay}
                          </span>
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <span className="px-2 py-0.5 text-xs font-medium bg-secondary text-secondary-foreground rounded-full">
                          {ticket.categoryLabel}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <StatusBadge status={ticket.statusBadgeKey} />
                      </td>
                      <td className="px-5 py-4 text-muted-foreground whitespace-nowrap">
                        {ticket.createdAt
                          ? new Date(ticket.createdAt).toLocaleDateString("en-GB", {
                              day: "2-digit",
                              month: "short",
                              year: "numeric",
                            })
                          : "—"}
                      </td>
                      <td className="px-5 py-4 text-muted-foreground whitespace-nowrap">
                        {ticket.updatedAt
                          ? new Date(ticket.updatedAt).toLocaleDateString("en-GB", {
                              day: "2-digit",
                              month: "short",
                              year: "numeric",
                            })
                          : "—"}
                      </td>
                      <td className="px-5 py-4 text-right" onClick={(e) => e.stopPropagation()}>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="w-8 h-8">
                              <MoreHorizontal className="w-4 h-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => void openDetail(ticket.id, rowNumber)}>View details</DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => void patchStatus(ticket.id, "IN_PROGRESS")}
                              disabled={ticket.status === "IN_PROGRESS"}
                            >
                              Mark in progress
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => void patchStatus(ticket.id, "RESOLVED")}
                              disabled={ticket.status === "RESOLVED"}
                            >
                              Mark resolved
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => void patchStatus(ticket.id, "CLOSED")}
                              disabled={ticket.status === "CLOSED"}
                            >
                              Close ticket
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between px-5 py-3.5 border-t border-border">
            <p className="text-sm text-muted-foreground">
              Showing {showingFrom}–{showingTo} of {total}
            </p>
            <div className="flex items-center gap-1">
              <Button variant="outline" size="sm" disabled={page === 1 || isLoading} onClick={() => setPage((p) => p - 1)}>
                Prev
              </Button>
              <span className="text-sm text-muted-foreground px-2">
                Page {page} / {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages || isLoading}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        </div>
      </div>

      <Dialog
        open={!!selectedId}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedId(null)
            setSelectedDisplayNumber(null)
            setDetail(null)
          }
        }}
      >
        <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col gap-0 p-0">
          {detailLoading && (
            <div className="flex items-center justify-center py-24 text-muted-foreground">
              <Loader2 className="w-8 h-8 animate-spin" />
            </div>
          )}
          {!detailLoading && detail && (
            <>
              <DialogHeader className="px-6 pt-6 pb-4 border-b border-border">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      {selectedDisplayNumber != null && (
                        <span className="text-xs font-semibold text-muted-foreground tabular-nums">#{selectedDisplayNumber}</span>
                      )}
                      <StatusBadge status={detail.statusBadgeKey} />
                      <span className="px-2 py-0.5 text-xs font-medium bg-secondary text-secondary-foreground rounded-full">
                        {detail.categoryLabel}
                      </span>
                    </div>
                    <DialogTitle className="text-base font-semibold text-left">{detail.subject}</DialogTitle>
                    <p className="text-xs text-muted-foreground mt-0.5">Submitted by {detail.studentDisplay}</p>
                  </div>
                  <Select
                    value={detail.status}
                    disabled={statusBusy}
                    onValueChange={(v) => void patchStatus(detail.id, v as SupportTicketStatus)}
                  >
                    <SelectTrigger className="w-full sm:w-44 h-8 text-xs shrink-0">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {(["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"] as const).map((s) => (
                        <SelectItem key={s} value={s} className="text-xs">
                          {statusLabel(s)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </DialogHeader>

              <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4 min-h-[120px] max-h-[360px]">
                <div>
                  <p className="text-xs font-medium text-muted-foreground mb-1">Description</p>
                  <p className="text-sm text-foreground whitespace-pre-wrap">{detail.description}</p>
                </div>
              </div>

              <div className="px-6 py-3 border-t border-border">
                <p className="text-xs font-medium text-muted-foreground mb-2 flex items-center gap-1.5">
                  <Paperclip className="w-3.5 h-3.5" />
                  Attachments
                </p>
                {detail.attachmentUrls.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No attachments</p>
                ) : (
                  <ul className="space-y-1.5">
                    {detail.attachmentUrls.map((url) => (
                      <li key={url}>
                        <a
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-sm text-primary inline-flex items-center gap-1 hover:underline"
                        >
                          {url.split("/").pop() || "File"}
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </AdminLayout>
  )
}
