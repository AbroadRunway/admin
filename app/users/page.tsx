"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { AdminLayout } from "@/components/admin/admin-layout"
import { StatusBadge } from "@/components/admin/status-badge"
import {
  Search, Download, MoreHorizontal, Eye, Ban, UserCheck, Phone, Mail, MapPin,
  GraduationCap, Calendar, BookOpen, Loader2,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription,
} from "@/components/ui/dialog"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { adminModulesApi } from "@/lib/api/modules"
import { ApiError } from "@/lib/api/client"
import type { AdminUserDetail, AdminUserListItem } from "@/lib/types/admin-api"
import { toast } from "@/components/ui/use-toast"

const INTAKE_LABEL: Record<string, string> = {
  SPRING: "Spring",
  SUMMER: "Summer",
  FALL: "Fall",
  WINTER: "Winter",
  NOT_DECIDED_YET: "Not decided yet",
}

const intakeSeasonColor: Record<string, string> = {
  Spring: "bg-warning/15 text-warning-foreground border-warning/30",
  Summer: "bg-accent/15 text-accent border-accent/30",
  Fall: "bg-primary/15 text-primary border-primary/30",
  Winter: "bg-success/15 text-success border-success/30",
  "Not decided yet": "bg-muted/40 text-muted-foreground border-border",
}

function formatBudget(min: number | null, max: number | null): string {
  if (min == null && max == null) return "—"
  const fmt = (n: number) =>
    new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n)
  if (min != null && max != null) return `${fmt(min)} – ${fmt(max)}`
  if (min != null) return `${fmt(min)}+`
  return `Up to ${fmt(max!)}`
}

function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—"
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return "—"
  return d.toLocaleDateString()
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return "?"
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

function buildUsersQuery(p: {
  page: number
  limit: number
  search: string
  role: "all" | "USER" | "ADMIN"
  isOnboarded: "all" | "true" | "false"
  isActive: "all" | "true" | "false"
  sortBy: "createdAt" | "name" | "lastLogin"
  sortOrder: "asc" | "desc"
}): string {
  const sp = new URLSearchParams()
  sp.set("page", String(p.page))
  sp.set("limit", String(p.limit))
  if (p.search.trim()) sp.set("search", p.search.trim())
  if (p.role === "USER" || p.role === "ADMIN") sp.set("role", p.role)
  if (p.isOnboarded === "true" || p.isOnboarded === "false") sp.set("isOnboarded", p.isOnboarded)
  if (p.isActive === "true" || p.isActive === "false") sp.set("isActive", p.isActive)
  sp.set("sortBy", p.sortBy)
  sp.set("sortOrder", p.sortOrder)
  return sp.toString()
}

export default function UsersPage() {
  const [items, setItems] = useState<AdminUserListItem[]>([])
  const [searchInput, setSearchInput] = useState("")
  const [debouncedSearch, setDebouncedSearch] = useState("")
  const [roleFilter, setRoleFilter] = useState<"all" | "USER" | "ADMIN">("all")
  const [onboardingFilter, setOnboardingFilter] = useState<"all" | "true" | "false">("all")
  const [activeFilter, setActiveFilter] = useState<"all" | "true" | "false">("all")
  const [sortBy, setSortBy] = useState<"createdAt" | "name" | "lastLogin">("createdAt")
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc")
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1, limit: 20 })
  const [isLoading, setIsLoading] = useState(false)
  const [listError, setListError] = useState("")

  const [detailId, setDetailId] = useState<string | null>(null)
  const [detail, setDetail] = useState<AdminUserDetail | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState("")
  const [statusBusy, setStatusBusy] = useState(false)

  const perPage = 20
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => {
      setDebouncedSearch(searchInput)
      setPage(1)
    }, 350)
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
    }
  }, [searchInput])

  const loadList = useCallback(async () => {
    setIsLoading(true)
    setListError("")
    try {
      const qs = buildUsersQuery({
        page,
        limit: perPage,
        search: debouncedSearch,
        role: roleFilter,
        isOnboarded: onboardingFilter,
        isActive: activeFilter,
        sortBy,
        sortOrder,
      })
      const res = await adminModulesApi.listUsers(qs)
      setItems(res.items)
      setPagination({
        total: res.pagination.total,
        totalPages: res.pagination.totalPages,
        limit: res.pagination.limit,
      })
    } catch (e) {
      const msg = e instanceof ApiError ? e.message : "Failed to load users"
      setListError(msg)
      setItems([])
    } finally {
      setIsLoading(false)
    }
  }, [page, debouncedSearch, roleFilter, onboardingFilter, activeFilter, sortBy, sortOrder])

  useEffect(() => {
    void loadList()
  }, [loadList])

  const openDetail = (id: string) => {
    setDetailId(id)
    setDetail(null)
    setDetailError("")
  }

  useEffect(() => {
    if (!detailId) return
    let cancelled = false
    ;(async () => {
      setDetailLoading(true)
      setDetailError("")
      try {
        const u = await adminModulesApi.getUserById(detailId)
        if (!cancelled) setDetail(u)
      } catch (e) {
        if (!cancelled) {
          setDetailError(e instanceof ApiError ? e.message : "Failed to load user")
          setDetail(null)
        }
      } finally {
        if (!cancelled) setDetailLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [detailId])

  const closeDetail = () => {
    setDetailId(null)
    setDetail(null)
    setDetailError("")
  }

  const applyStatus = async (id: string, isActive: boolean) => {
    setStatusBusy(true)
    setListError("")
    try {
      await adminModulesApi.patchUserStatus(id, isActive)
      setItems((prev) => prev.map((u) => (u.id === id ? { ...u, isActive } : u)))
      setDetail((d) => (d && d.id === id ? { ...d, isActive } : d))
      if (isActive) {
        toast({
          title: "User reactivated",
          description: "They can sign in and use the app again.",
        })
      } else {
        toast({
          title: "User suspended",
          description: "Their account is disabled until you reactivate it.",
          variant: "destructive",
        })
      }
    } catch (e) {
      setListError(e instanceof ApiError ? e.message : "Could not update status")
    } finally {
      setStatusBusy(false)
    }
  }

  const showingFrom = pagination.total === 0 ? 0 : (page - 1) * pagination.limit + 1
  const showingTo = Math.min(page * pagination.limit, pagination.total)

  return (
    <AdminLayout breadcrumbs={[{ label: "Dashboard", href: "/" }, { label: "Users" }]}>
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Users</h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              {pagination.total} registered user{pagination.total === 1 ? "" : "s"}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" className="gap-1.5" disabled title="Export is not available yet">
              <Download className="w-4 h-4" />
              Export CSV
            </Button>
          </div>
        </div>

        {listError && (
          <p className="text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-lg px-3 py-2">
            {listError}
          </p>
        )}

        <div className="flex flex-wrap gap-2 sm:gap-3">
          <div className="relative w-full sm:flex-1 sm:min-w-48">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search name, email, phone..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="pl-9 h-9"
            />
          </div>
          <Select
            value={roleFilter}
            onValueChange={(v) => {
              setRoleFilter(v as "all" | "USER" | "ADMIN")
              setPage(1)
            }}
          >
            <SelectTrigger className="w-36 h-9">
              <SelectValue placeholder="Role" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All roles</SelectItem>
              <SelectItem value="USER">User</SelectItem>
              <SelectItem value="ADMIN">Admin</SelectItem>
            </SelectContent>
          </Select>
          <Select
            value={onboardingFilter}
            onValueChange={(v) => {
              setOnboardingFilter(v as "all" | "true" | "false")
              setPage(1)
            }}
          >
            <SelectTrigger className="w-44 h-9">
              <SelectValue placeholder="Onboarding" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All onboarding</SelectItem>
              <SelectItem value="true">Onboarded</SelectItem>
              <SelectItem value="false">Not onboarded</SelectItem>
            </SelectContent>
          </Select>
          <Select
            value={activeFilter}
            onValueChange={(v) => {
              setActiveFilter(v as "all" | "true" | "false")
              setPage(1)
            }}
          >
            <SelectTrigger className="w-40 h-9">
              <SelectValue placeholder="Account" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All accounts</SelectItem>
              <SelectItem value="true">Active</SelectItem>
              <SelectItem value="false">Suspended</SelectItem>
            </SelectContent>
          </Select>
          <Select
            value={sortBy}
            onValueChange={(v) => {
              setSortBy(v as "createdAt" | "name" | "lastLogin")
              setPage(1)
            }}
          >
            <SelectTrigger className="w-44 h-9">
              <SelectValue placeholder="Sort by" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="createdAt">Sort: Created</SelectItem>
              <SelectItem value="name">Sort: Name</SelectItem>
              <SelectItem value="lastLogin">Sort: Last login</SelectItem>
            </SelectContent>
          </Select>
          <Select
            value={sortOrder}
            onValueChange={(v) => {
              setSortOrder(v as "asc" | "desc")
              setPage(1)
            }}
          >
            <SelectTrigger className="w-32 h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="desc">Descending</SelectItem>
              <SelectItem value="asc">Ascending</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="overflow-x-auto min-h-[200px]">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/40">
                  {["Name", "Email / Phone", "City", "Role", "Onboarding", "Status", "Last login", "Actions"].map(
                    (h) => (
                      <th
                        key={h}
                        className="text-left px-5 py-3.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider whitespace-nowrap"
                      >
                        {h}
                      </th>
                    )
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {isLoading && items.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="text-center py-16 text-muted-foreground">
                      <Loader2 className="w-6 h-6 animate-spin inline mr-2 align-middle" />
                      Loading…
                    </td>
                  </tr>
                ) : items.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="text-center py-16 text-muted-foreground">
                      No users found
                    </td>
                  </tr>
                ) : (
                  items.map((user) => (
                    <tr
                      key={user.id}
                      className="hover:bg-muted/20 transition-colors cursor-pointer group"
                      onClick={() => openDetail(user.id)}
                    >
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <Avatar className="w-8 h-8">
                            {user.profilePicture ? (
                              <AvatarImage src={user.profilePicture} alt="" />
                            ) : null}
                            <AvatarFallback className="bg-primary/10 text-primary text-xs font-bold">
                              {initials(user.name || "?")}
                            </AvatarFallback>
                          </Avatar>
                          <span className="font-medium text-foreground whitespace-nowrap">{user.name || "—"}</span>
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex flex-col gap-0.5">
                          <span className="flex items-center gap-1 text-muted-foreground">
                            <Mail className="w-3 h-3 shrink-0" />
                            {user.email || "—"}
                          </span>
                          <span className="flex items-center gap-1 text-muted-foreground text-xs">
                            <Phone className="w-3 h-3 shrink-0" />
                            {user.phone || "—"}
                          </span>
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <span className="flex items-center gap-1 text-muted-foreground">
                          <MapPin className="w-3 h-3 shrink-0" />
                          {user.city || "—"}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <Badge variant="secondary" className="text-[10px] font-medium">
                          {user.role}
                        </Badge>
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                            user.isOnboarded ? "bg-success/15 text-success" : "bg-muted text-muted-foreground"
                          }`}
                        >
                          {user.isOnboarded ? "Onboarded" : "Not onboarded"}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <StatusBadge status={user.isActive ? "active" : "inactive"} />
                      </td>
                      <td className="px-5 py-4 text-muted-foreground whitespace-nowrap">
                        {formatDate(user.lastLogin)}
                      </td>
                      <td className="px-5 py-4 text-right" onClick={(e) => e.stopPropagation()}>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="w-8 h-8 opacity-0 group-hover:opacity-100 transition-opacity"
                            >
                              <MoreHorizontal className="w-4 h-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem className="gap-2" onClick={() => openDetail(user.id)}>
                              <Eye className="w-3.5 h-3.5" />
                              View profile
                            </DropdownMenuItem>
                            {user.isActive ? (
                              <DropdownMenuItem
                                className="gap-2 text-destructive focus:text-destructive"
                                onClick={() => void applyStatus(user.id, false)}
                                disabled={statusBusy}
                              >
                                <Ban className="w-3.5 h-3.5" />
                                Suspend
                              </DropdownMenuItem>
                            ) : (
                              <DropdownMenuItem
                                className="gap-2"
                                onClick={() => void applyStatus(user.id, true)}
                                disabled={statusBusy}
                              >
                                <UserCheck className="w-3.5 h-3.5" />
                                Activate
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between px-5 py-3.5 border-t border-border">
            <p className="text-sm text-muted-foreground">
              Showing {showingFrom}–{showingTo} of {pagination.total}
            </p>
            <div className="flex items-center gap-1">
              <Button variant="outline" size="sm" disabled={page <= 1 || isLoading} onClick={() => setPage((p) => p - 1)}>
                Prev
              </Button>
              <span className="text-sm text-muted-foreground px-2">
                Page {page} / {Math.max(1, pagination.totalPages)}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= pagination.totalPages || isLoading || pagination.totalPages === 0}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        </div>
      </div>

      <Dialog open={!!detailId} onOpenChange={(o) => !o && closeDetail()}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto p-0">
          <DialogHeader className="sr-only">
            <DialogTitle>User profile</DialogTitle>
            <DialogDescription>User details and preferences</DialogDescription>
          </DialogHeader>
          {detailLoading && (
            <div className="flex items-center justify-center py-24 text-muted-foreground">
              <Loader2 className="w-8 h-8 animate-spin" />
            </div>
          )}
          {detailError && !detailLoading && (
            <div className="p-6 text-destructive text-sm">{detailError}</div>
          )}
          {detail && !detailLoading && (
            <>
              <div className="relative bg-gradient-to-br from-primary/15 to-accent/10 px-6 pt-6 pb-5 border-b border-border">
                <div className="flex items-center gap-4">
                  <Avatar className="w-16 h-16 border-2 border-border shadow">
                    {detail.profilePicture ? <AvatarImage src={detail.profilePicture} alt="" /> : null}
                    <AvatarFallback className="bg-primary/10 text-primary text-xl font-bold">
                      {initials(detail.name || "?")}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-bold text-foreground text-lg">{detail.name || "—"}</h3>
                    <p className="text-sm text-muted-foreground">{detail.email || "—"}</p>
                    <p className="text-sm text-muted-foreground">{detail.phone || "—"}</p>
                    <div className="flex flex-wrap gap-2 mt-1">
                      <Badge variant="secondary" className="text-[10px]">{detail.role}</Badge>
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium ${
                          detail.isOnboarded ? "bg-success/15 text-success" : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {detail.isOnboarded ? "Onboarded" : "Not onboarded"}
                      </span>
                    </div>
                  </div>
                  <StatusBadge status={detail.isActive ? "active" : "inactive"} />
                </div>
              </div>

              <div className="px-6 py-5 space-y-5">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">Account</p>
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div className="bg-muted/40 rounded-xl p-3 border border-border">
                      <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">City</p>
                      <p className="font-medium text-foreground flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-muted-foreground" />
                        {detail.city || "—"}
                      </p>
                    </div>
                    <div className="bg-muted/40 rounded-xl p-3 border border-border">
                      <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Registered</p>
                      <p className="font-medium text-foreground">{formatDate(detail.createdAt)}</p>
                    </div>
                    <div className="bg-muted/40 rounded-xl p-3 border border-border">
                      <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Last login</p>
                      <p className="font-medium text-foreground">{formatDate(detail.lastLogin)}</p>
                    </div>
                    <div className="bg-muted/40 rounded-xl p-3 border border-border">
                      <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Budget</p>
                      <p className="font-medium text-foreground">
                        {detail.preferences
                          ? formatBudget(detail.preferences.budgetMin, detail.preferences.budgetMax)
                          : "—"}
                      </p>
                    </div>
                  </div>
                </div>

                <Separator />

                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">
                    Academic preferences
                  </p>
                  <div className="space-y-3">
                    <div className="flex items-center gap-3 bg-muted/40 rounded-xl p-3 border border-border">
                      <GraduationCap className="w-4 h-4 text-primary shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-xs text-muted-foreground">Highest qualification</p>
                        <p className="font-medium text-foreground text-sm">
                          {detail.preferences?.highestQualification || "—"}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 bg-muted/40 rounded-xl p-3 border border-border">
                      <BookOpen className="w-4 h-4 text-primary shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-xs text-muted-foreground">Preferred categories</p>
                        <p className="font-medium text-foreground text-sm">
                          {detail.preferences?.preferredCategories?.length
                            ? detail.preferences.preferredCategories.map((c) => c.name).join(", ")
                            : "—"}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 bg-muted/40 rounded-xl p-3 border border-border">
                      <Calendar className="w-4 h-4 text-primary shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-xs text-muted-foreground">Preferred intakes</p>
                        <div className="flex flex-wrap gap-1 mt-1 items-center">
                          {(() => {
                            const ints = detail.preferences?.preferredIntakes ?? []
                            const undecided =
                              ints.length === 0 ||
                              (ints.length === 1 && ints[0] === "NOT_DECIDED_YET")
                            if (undecided) {
                              return (
                                <Badge
                                  variant="outline"
                                  className={`text-[10px] font-medium ${intakeSeasonColor["Not decided yet"]}`}
                                >
                                  Not decided yet
                                </Badge>
                              )
                            }
                            return (
                              <>
                                {ints.map((raw) => {
                                  const label = INTAKE_LABEL[raw] || raw
                                  return (
                                    <Badge
                                      key={raw}
                                      variant="outline"
                                      className={`text-[10px] font-medium ${intakeSeasonColor[label] || "bg-muted text-muted-foreground"}`}
                                    >
                                      {label}
                                    </Badge>
                                  )
                                })}
                                {detail.preferences?.intakeYear != null && (
                                  <span className="text-xs text-muted-foreground ml-1">
                                    ({detail.preferences.intakeYear})
                                  </span>
                                )}
                              </>
                            )
                          })()}
                        </div>
                      </div>
                    </div>
                    {detail.preferences?.degreePlanningFor && (
                      <div className="bg-muted/40 rounded-xl p-3 border border-border text-sm">
                        <p className="text-xs text-muted-foreground">Degree planning for</p>
                        <p className="font-medium text-foreground">{detail.preferences.degreePlanningFor}</p>
                      </div>
                    )}
                  </div>
                </div>

                {detail.preferences && detail.preferences.targetCountries.length > 0 && (
                  <div className="bg-muted/40 rounded-xl p-3 border border-border">
                    <p className="text-xs text-muted-foreground uppercase tracking-wider mb-2">Target countries</p>
                    <div className="flex flex-wrap gap-1.5">
                      {(detail.preferences.targetCountryDetails?.length
                        ? detail.preferences.targetCountryDetails
                        : detail.preferences.targetCountries.map((code) => ({ code, name: code }))
                      ).map(({ code, name }) => (
                        <span
                          key={code}
                          title={code}
                          className="px-2 py-0.5 text-xs bg-primary/10 text-primary rounded-full font-medium"
                        >
                          {name}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {detail.preferences?.loanDependent && (
                  <p className="text-xs text-muted-foreground">Loan dependent: yes</p>
                )}

                <div className="flex items-center justify-between p-3 bg-card border border-border rounded-xl">
                  <div>
                    <Label className="text-sm font-medium">Account active</Label>
                    <p className="text-xs text-muted-foreground">Suspend to block sign-in for this user</p>
                  </div>
                  <Switch
                    checked={detail.isActive}
                    disabled={statusBusy}
                    onCheckedChange={(checked) => void applyStatus(detail.id, checked)}
                  />
                </div>
              </div>

              <DialogFooter className="flex justify-end px-6 py-4 border-t border-border bg-muted/10">
                <Button variant="outline" onClick={closeDetail}>
                  Close
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </AdminLayout>
  )
}
