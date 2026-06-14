"use client"

import { useCallback, useEffect, useState } from "react"
import { AdminLayout } from "@/components/admin/admin-layout"
import { FloatingFeedback } from "@/components/admin/floating-feedback"
import { StatusBadge } from "@/components/admin/status-badge"
import {
  Search, Plus, MoreHorizontal, Pencil, Trash2, Tags, Download,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import { adminModulesApi } from "@/lib/api/modules"
import { ApiError } from "@/lib/api/client"
import type { CourseCategoryItem } from "@/lib/types/admin-api"
import { downloadCsv, todayStamp, type CsvColumn } from "@/lib/utils/csv-export"

export default function CategoriesPage() {
  const [items, setItems] = useState<CourseCategoryItem[]>([])
  const [searchInput, setSearchInput] = useState("")
  const [debouncedSearch, setDebouncedSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all")
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 })
  const [isLoading, setIsLoading] = useState(false)
  const [isExporting, setIsExporting] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")

  const [addOpen, setAddOpen] = useState(false)
  const [addName, setAddName] = useState("")
  const [addSortOrder, setAddSortOrder] = useState("")
  const [addActive, setAddActive] = useState(true)

  const [editOpen, setEditOpen] = useState(false)
  const [editId, setEditId] = useState<string | null>(null)
  const [editName, setEditName] = useState("")
  const [editSortOrder, setEditSortOrder] = useState("")
  const [editActive, setEditActive] = useState(true)

  const [deleteId, setDeleteId] = useState<string | null>(null)

  const perPage = 20

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchInput.trim())
      setPage(1)
    }, 350)
    return () => clearTimeout(t)
  }, [searchInput])

  const load = useCallback(async () => {
    setIsLoading(true)
    setError("")
    try {
      const q = new URLSearchParams()
      q.set("page", String(page))
      q.set("limit", String(perPage))
      if (debouncedSearch) q.set("search", debouncedSearch)
      if (statusFilter === "active") q.set("isActive", "true")
      if (statusFilter === "inactive") q.set("isActive", "false")
      const res = await adminModulesApi.listCategories(q.toString())
      setItems(res.items)
      setPagination({ total: res.pagination.total, totalPages: res.pagination.totalPages || 1 })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load categories")
    } finally {
      setIsLoading(false)
    }
  }, [page, debouncedSearch, statusFilter])

  useEffect(() => {
    void load()
  }, [load])

  const handleAdd = async () => {
    const name = addName.trim()
    if (!name) {
      setError("Name is required")
      return
    }
    try {
      const sortOrder = addSortOrder.trim() ? parseInt(addSortOrder, 10) : undefined
      const payload: { name: string; isActive?: boolean; sortOrder?: number } = {
        name,
        isActive: addActive,
      }
      if (Number.isFinite(sortOrder) && sortOrder! >= 0) payload.sortOrder = sortOrder

      await adminModulesApi.createCategory(payload)
      setAddOpen(false)
      setAddName("")
      setAddSortOrder("")
      setAddActive(true)
      setSuccess("Category created")
      setTimeout(() => setSuccess(""), 4000)
      void load()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to create category")
    }
  }

  const openEdit = (c: CourseCategoryItem) => {
    setEditId(c.id)
    setEditName(c.name)
    setEditSortOrder(String(c.sortOrder ?? 0))
    setEditActive(c.isActive)
    setEditOpen(true)
  }

  const handleEditSave = async () => {
    if (!editId) return
    const name = editName.trim()
    if (!name) {
      setError("Name is required")
      return
    }
    try {
      const sortOrder = parseInt(editSortOrder, 10)
      await adminModulesApi.updateCategory(editId, {
        name,
        isActive: editActive,
        sortOrder: Number.isFinite(sortOrder) && sortOrder >= 0 ? sortOrder : 0,
      })
      setEditOpen(false)
      setEditId(null)
      setSuccess("Category updated")
      setTimeout(() => setSuccess(""), 4000)
      void load()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to update category")
    }
  }

  const handleDelete = async () => {
    if (!deleteId) return
    try {
      await adminModulesApi.deleteCategory(deleteId)
      setDeleteId(null)
      setSuccess("Category deleted")
      setTimeout(() => setSuccess(""), 4000)
      void load()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to delete category")
    }
  }

  const toggleRowActive = async (c: CourseCategoryItem) => {
    try {
      const updated = await adminModulesApi.updateCategory(c.id, { isActive: !c.isActive })
      setItems((prev) => prev.map((x) => (x.id === c.id ? updated : x)))
      setSuccess(updated.isActive ? "Category activated" : "Category deactivated")
      setTimeout(() => setSuccess(""), 3000)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to update category")
    }
  }

  const totalPages = Math.max(1, pagination.totalPages)

  const handleExport = async () => {
    if (isExporting) return
    setIsExporting(true)
    setError("")
    try {
      const buildQuery = (p: number) => {
        const q = new URLSearchParams()
        q.set("page", String(p))
        q.set("limit", "100")
        if (debouncedSearch) q.set("search", debouncedSearch)
        if (statusFilter === "active") q.set("isActive", "true")
        if (statusFilter === "inactive") q.set("isActive", "false")
        return q.toString()
      }

      const collected: CourseCategoryItem[] = []
      let nextPage = 1
      for (let i = 0; i < 10; i++) {
        const res = await adminModulesApi.listCategories(buildQuery(nextPage))
        collected.push(...res.items)
        if (collected.length >= res.pagination.total || res.items.length === 0) break
        nextPage += 1
      }

      if (collected.length === 0) {
        setError("Nothing to export — current filters return no categories.")
        return
      }

      const columns: CsvColumn<CourseCategoryItem>[] = [
        { header: "Name", value: (c) => c.name },
        { header: "Sort Order", value: (c) => c.sortOrder },
        { header: "Status", value: (c) => (c.isActive ? "active" : "inactive") },
        { header: "Created", value: (c) => c.created },
      ]
      downloadCsv(`categories-${todayStamp()}.csv`, collected, columns)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to export categories")
    } finally {
      setIsExporting(false)
    }
  }

  return (
    <AdminLayout breadcrumbs={[{ label: "Dashboard", href: "/" }, { label: "Categories" }]}>
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
              <Tags className="w-7 h-7 text-primary" />
              Course categories
            </h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              {pagination.total} categor{pagination.total !== 1 ? "ies" : "y"} &middot; Used by course forms and onboarding
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5"
              onClick={() => void handleExport()}
              disabled={isExporting || isLoading}
            >
              <Download className="w-4 h-4" />
              {isExporting ? "Exporting…" : "Export"}
            </Button>
            <Button
              size="sm"
              className="gap-1.5"
              onClick={() => {
                setAddName("")
                setAddSortOrder("")
                setAddActive(true)
                setAddOpen(true)
              }}
            >
              <Plus className="w-4 h-4" />
              Add category
            </Button>
          </div>
        </div>

        <FloatingFeedback
          error={error}
          success={success}
          onDismissError={() => setError("")}
          onDismissSuccess={() => setSuccess("")}
        />

        <div className="flex flex-col sm:flex-row gap-3 sm:items-center">
          <div className="relative max-w-sm flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search by name..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="pl-9 h-9"
            />
          </div>
          <Select
            value={statusFilter}
            onValueChange={(v) => {
              setPage(1)
              setStatusFilter(v as typeof statusFilter)
            }}
          >
            <SelectTrigger className="w-full sm:w-[180px] h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="inactive">Inactive</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[640px]">
              <thead>
                <tr className="border-b border-border bg-muted/40">
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Name</th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Sort</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Status</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Created</th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {isLoading && items.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="text-center py-16 text-muted-foreground">Loading…</td>
                  </tr>
                ) : items.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="text-center py-16 text-muted-foreground">No categories found</td>
                  </tr>
                ) : (
                  items.map((c) => (
                    <tr key={c.id} className="hover:bg-muted/20 transition-colors">
                      <td className="px-4 py-3 font-medium text-foreground">{c.name}</td>
                      <td className="px-4 py-3 text-right tabular-nums text-muted-foreground">{c.sortOrder}</td>
                      <td className="px-4 py-3">
                        <StatusBadge status={c.isActive ? "active" : "inactive"} />
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
                        {c.created
                          ? new Date(c.created).toLocaleDateString("en-GB", {
                              day: "2-digit",
                              month: "short",
                              year: "numeric",
                            })
                          : "—"}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="w-8 h-8">
                              <MoreHorizontal className="w-4 h-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem className="gap-2" onClick={() => void toggleRowActive(c)}>
                              {c.isActive ? "Deactivate" : "Activate"}
                            </DropdownMenuItem>
                            <DropdownMenuItem className="gap-2" onClick={() => openEdit(c)}>
                              <Pencil className="w-3.5 h-3.5" />
                              Edit
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              className="gap-2 text-destructive focus:text-destructive"
                              onClick={() => setDeleteId(c.id)}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          {totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-border text-sm text-muted-foreground">
              <span>
                Page {page} of {totalPages}
              </span>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add category</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid gap-1.5">
              <Label>
                Name <span className="text-destructive">*</span>
              </Label>
              <Input
                placeholder="e.g. Computer Science"
                value={addName}
                onChange={(e) => setAddName(e.target.value)}
                className="h-10"
              />
            </div>
            <div className="grid gap-1.5">
              <Label>Sort order</Label>
              <Input
                type="number"
                min={0}
                placeholder="Leave empty for auto (append to end)"
                value={addSortOrder}
                onChange={(e) => setAddSortOrder(e.target.value)}
                className="h-10"
              />
              <p className="text-[11px] text-muted-foreground">Optional. Lower numbers appear first in pickers.</p>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-border px-3 py-2">
              <div>
                <Label className="text-sm">Active</Label>
                <p className="text-[11px] text-muted-foreground">Shown in course & onboarding pickers</p>
              </div>
              <Switch checked={addActive} onCheckedChange={setAddActive} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => void handleAdd()}>Create</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Edit category</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid gap-1.5">
              <Label>
                Name <span className="text-destructive">*</span>
              </Label>
              <Input value={editName} onChange={(e) => setEditName(e.target.value)} className="h-10" />
              <p className="text-[11px] text-muted-foreground">Renaming updates all courses using this category name.</p>
            </div>
            <div className="grid gap-1.5">
              <Label>Sort order</Label>
              <Input
                type="number"
                min={0}
                value={editSortOrder}
                onChange={(e) => setEditSortOrder(e.target.value)}
                className="h-10"
              />
            </div>
            <div className="flex items-center justify-between rounded-lg border border-border px-3 py-2">
              <div>
                <Label className="text-sm">Active</Label>
                <p className="text-[11px] text-muted-foreground">Inactive categories stay in DB but hide from pickers</p>
              </div>
              <Switch checked={editActive} onCheckedChange={setEditActive} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => void handleEditSave()}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={deleteId !== null} onOpenChange={() => setDeleteId(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete category</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground py-2">
            Delete only works if no <strong>active</strong> courses use this category name. Otherwise deactivate it or
            reassign courses first.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteId(null)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={() => void handleDelete()}>
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  )
}
