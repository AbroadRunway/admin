"use client"

import { useCallback, useEffect, useMemo, useState, type Dispatch, type SetStateAction } from "react"
import { AdminLayout } from "@/components/admin/admin-layout"
import { FloatingFeedback } from "@/components/admin/floating-feedback"
import { StatusBadge } from "@/components/admin/status-badge"
import {
  Search, Plus, Download, MoreHorizontal, Pencil, Trash2,
  CheckCircle2, XCircle, DollarSign, Eye, BookOpen, Clock, GraduationCap,
  Calendar, Building2, BadgeCheck, ExternalLink,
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
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import { Slider } from "@/components/ui/slider"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { adminModulesApi } from "@/lib/api/modules"
import { ApiError } from "@/lib/api/client"
import type { CourseListItem } from "@/lib/types/admin-api"
import { downloadCsv, todayStamp, type CsvColumn } from "@/lib/utils/csv-export"
import { toast } from "@/components/ui/use-toast"

const INTAKE_SEASONS = ["Fall", "Spring", "Summer", "Winter"] as const
type IntakeSeason = (typeof INTAKE_SEASONS)[number]

const INTAKE_COLORS: Record<IntakeSeason, string> = {
  Fall: "bg-warning/15 text-warning-foreground border-warning/30",
  Spring: "bg-success/15 text-success border-success/30",
  Summer: "bg-accent/15 text-accent border-accent/30",
  Winter: "bg-primary/15 text-primary border-primary/30",
}

const UI_TO_API_INTAKE: Record<IntakeSeason, string> = {
  Fall: "FALL",
  Spring: "SPRING",
  Summer: "SUMMER",
  Winter: "WINTER",
}

const DEGREE_API = ["BACHELORS", "MASTERS", "PHD", "DIPLOMA"] as const
type DegreeApi = (typeof DEGREE_API)[number]

const DEGREE_LABEL: Record<string, string> = {
  BACHELORS: "Bachelors",
  MASTERS: "Masters",
  PHD: "PhD",
  DIPLOMA: "Diploma",
}

/** Radix Select forbids `value=""` without a matching item — use sentinel for "unset" */
const SELECT_NONE = "__none__"

function formatDegree(code: string): string {
  return DEGREE_LABEL[code] || code
}

function scholarshipToggleLabel(available: boolean) {
  return available ? (
    <span className="flex items-center gap-1 text-success text-xs font-medium">
      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden />
      Yes
    </span>
  ) : (
    <span className="flex items-center gap-1 text-muted-foreground text-xs font-medium">
      <XCircle className="w-3.5 h-3.5" aria-hidden />
      No
    </span>
  )
}

interface CourseFormState {
  universityId: string
  name: string
  category: string
  degreeLevel: DegreeApi | ""
  durationMonths: string
  fee: string
  applicationFee: string
  firstYearFee: string
  intake: IntakeSeason[]
  scholarshipAvailable: boolean
  feeWaiver: boolean
  description: string
  status: boolean
}

const emptyForm: CourseFormState = {
  universityId: "",
  name: "",
  category: "",
  degreeLevel: "",
  durationMonths: "12",
  fee: "",
  applicationFee: "",
  firstYearFee: "",
  intake: [],
  scholarshipAvailable: false,
  feeWaiver: false,
  description: "",
  status: true,
}

function buildCreatePayload(form: CourseFormState) {
  const duration = parseInt(form.durationMonths, 10)
  const tuition = Number(form.fee)
  const app = form.applicationFee.trim() ? Number(form.applicationFee) : null
  const firstYear = form.firstYearFee.trim() ? Number(form.firstYearFee) : null
  const intakePeriods = form.intake.map((s) => UI_TO_API_INTAKE[s])

  const payload: Record<string, unknown> = {
    universityId: form.universityId,
    name: form.name.trim(),
    category: form.category.trim(),
    degreeLevel: form.degreeLevel,
    durationMonths: duration,
    tuitionFeeUsd: tuition,
    intakePeriods,
    scholarshipAvailable: form.scholarshipAvailable,
    waiver: form.feeWaiver ? "Application fee waiver available" : null,
    description: form.description.trim() || null,
    isActive: form.status,
  }
  if (app !== null && !Number.isNaN(app) && app > 0) {
    payload.applicationFeeUsd = app
  } else {
    payload.applicationFeeUsd = null
  }
  if (firstYear !== null && !Number.isNaN(firstYear) && firstYear > 0) {
    payload.firstYearFeeUsd = firstYear
  } else {
    payload.firstYearFeeUsd = null
  }
  return payload
}

function buildUpdatePayload(form: CourseFormState) {
  const p = buildCreatePayload(form)
  delete p.universityId
  return p
}

export default function CoursesPage() {
  const [courseList, setCourseList] = useState<CourseListItem[]>([])
  const [universityOptions, setUniversityOptions] = useState<Array<{ id: string; name: string }>>([])
  const [categoryOptions, setCategoryOptions] = useState<string[]>([])
  const [search, setSearch] = useState("")
  const [degree, setDegree] = useState<string>("All")
  const [universityId, setUniversityId] = useState<string>("All")
  const [feeRange, setFeeRange] = useState([0, 120000])
  const [page, setPage] = useState(1)
  const [sortBy, setSortBy] = useState<"createdAt" | "name" | "fee_asc" | "fee_desc" | "rankingValue">("createdAt")
  const [addOpen, setAddOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [detailTarget, setDetailTarget] = useState<CourseListItem | null>(null)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [addForm, setAddForm] = useState<CourseFormState>(emptyForm)
  const [editForm, setEditForm] = useState<CourseFormState>(emptyForm)
  const [editId, setEditId] = useState<string | null>(null)
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 })
  const [isLoading, setIsLoading] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [isExporting, setIsExporting] = useState(false)
  const [error, setError] = useState("")

  const perPage = 6

  const loadUniversitiesAndCategories = useCallback(async () => {
    try {
      const [uniRes, catRes] = await Promise.all([
        adminModulesApi.listUniversities(
          "page=1&limit=500&isActive=true"
        ),
        adminModulesApi.listCategories("page=1&limit=100&isActive=true"),
      ])
      setUniversityOptions(uniRes.items.map((u) => ({ id: u.id, name: u.name })))
      setCategoryOptions(catRes.items.map((c) => c.name))
    } catch {
      setError("Failed to load universities or categories")
    }
  }, [])

  useEffect(() => {
    void loadUniversitiesAndCategories()
  }, [loadUniversitiesAndCategories])

  useEffect(() => {
    const run = async () => {
      setIsLoading(true)
      setError("")
      try {
        const q = new URLSearchParams()
        q.set("page", String(page))
        q.set("limit", String(perPage))
        if (search.trim()) q.set("search", search.trim())
        if (degree !== "All") q.set("degreeLevel", degree)
        if (universityId !== "All") q.set("universityId", universityId)
        q.set("minFee", String(feeRange[0]))
        q.set("maxFee", String(feeRange[1]))
        q.set("sortBy", sortBy)
        // Backend only honors sortOrder for name/createdAt sorts.
        if (sortBy === "createdAt") q.set("sortOrder", "desc")
        else if (sortBy === "name") q.set("sortOrder", "asc")
        const res = await adminModulesApi.listCourses(q.toString())
        setCourseList(res.items)
        setPagination({ total: res.pagination.total, totalPages: res.pagination.totalPages || 1 })
      } catch (err) {
        setError(err instanceof ApiError ? err.message : "Failed to load courses")
      } finally {
        setIsLoading(false)
      }
    }
    void run()
  }, [search, degree, universityId, feeRange, sortBy, page])

  const totalPages = Math.max(1, pagination.totalPages)

  const handleExport = async () => {
    if (isExporting) return
    setIsExporting(true)
    setError("")
    try {
      const q = new URLSearchParams()
      q.set("limit", "1000")
      if (search.trim()) q.set("search", search.trim())
      if (degree !== "All") q.set("degreeLevel", degree)
      if (universityId !== "All") q.set("universityId", universityId)
      q.set("minFee", String(feeRange[0]))
      q.set("maxFee", String(feeRange[1]))
      q.set("sortBy", sortBy)
      if (sortBy === "createdAt") q.set("sortOrder", "desc")
      else if (sortBy === "name") q.set("sortOrder", "asc")

      const collected: CourseListItem[] = []
      let nextPage = 1
      for (let i = 0; i < 20; i++) {
        q.set("page", String(nextPage))
        const res = await adminModulesApi.listCourses(q.toString())
        collected.push(...res.items)
        if (collected.length >= res.pagination.total || res.items.length === 0) break
        nextPage += 1
      }

      if (collected.length === 0) {
        setError("Nothing to export — current filters return no courses.")
        return
      }

      const columns: CsvColumn<CourseListItem>[] = [
        { header: "Name", value: (c) => c.name },
        { header: "University", value: (c) => c.university },
        { header: "Category", value: (c) => c.category },
        { header: "Degree", value: (c) => formatDegree(c.degree) },
        { header: "Duration", value: (c) => c.duration },
        { header: "Tuition Fee (USD)", value: (c) => c.fee },
        { header: "Application Fee (USD)", value: (c) => c.applicationFee },
        { header: "First Year Fee (USD)", value: (c) => c.firstYearFee },
        { header: "Intake", value: (c) => c.intake },
        { header: "Scholarship Available", value: (c) => (c.scholarshipAvailable ? "Yes" : "No") },
        { header: "Fee Waiver", value: (c) => (c.feeWaiver ? "Yes" : "No") },
        { header: "Status", value: (c) => c.status },
        { header: "Created", value: (c) => c.created },
      ]
      downloadCsv(`courses-${todayStamp()}.csv`, collected, columns)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to export courses")
    } finally {
      setIsExporting(false)
    }
  }

  const openDetail = async (c: CourseListItem) => {
    try {
      const full = await adminModulesApi.getCourseById(c.id)
      setDetailTarget(full)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load course")
    }
  }

  const openEdit = async (c: CourseListItem) => {
    try {
      const full = await adminModulesApi.getCourseById(c.id)
      setEditId(full.id)
      const durMatch = full.duration.match(/(\d+)/)
      setEditForm({
        universityId: full.universityId,
        name: full.name,
        category: full.category,
        degreeLevel: (full.degree as DegreeApi) || "",
        durationMonths: durMatch ? durMatch[1] : "12",
        fee: String(full.fee),
        applicationFee: full.applicationFee > 0 ? String(full.applicationFee) : "",
        firstYearFee:
          full.firstYearFee != null && full.firstYearFee > 0 ? String(full.firstYearFee) : "",
        intake: full.intake.length ? full.intake : [],
        scholarshipAvailable: full.scholarshipAvailable,
        feeWaiver: full.feeWaiver,
        description: full.description || "",
        status: full.status === "active",
      })
      setEditOpen(true)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load course")
    }
  }

  const handleAdd = async () => {
    const tuition = Number(addForm.fee)
    if (!addForm.universityId || !addForm.name.trim() || !addForm.category || !addForm.degreeLevel) {
      setError("Fill university, name, category, and degree level")
      return
    }
    if (!Number.isFinite(tuition) || tuition <= 0) {
      setError("Tuition fee must be greater than 0 (API constraint)")
      return
    }
    if (addForm.intake.length === 0) {
      setError("Select at least one intake period")
      return
    }
    const dm = parseInt(addForm.durationMonths, 10)
    if (!Number.isFinite(dm) || dm < 1 || dm > 120) {
      setError("Duration must be 1–120 months")
      return
    }
    setIsSaving(true)
    try {
      const payload = buildCreatePayload({
        ...addForm,
        degreeLevel: addForm.degreeLevel as DegreeApi,
      })
      const created = await adminModulesApi.createCourse(payload)
      setCourseList((prev) => [created, ...prev])
      setAddOpen(false)
      setAddForm(emptyForm)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to create course")
    } finally {
      setIsSaving(false)
    }
  }

  const handleEditSave = async () => {
    if (!editId) return
    const tuition = Number(editForm.fee)
    if (!editForm.name.trim() || !editForm.category || !editForm.degreeLevel) {
      setError("Fill name, category, and degree level")
      return
    }
    if (!Number.isFinite(tuition) || tuition <= 0) {
      setError("Tuition fee must be greater than 0")
      return
    }
    if (editForm.intake.length === 0) {
      setError("Select at least one intake period")
      return
    }
    const dm = parseInt(editForm.durationMonths, 10)
    if (!Number.isFinite(dm) || dm < 1 || dm > 120) {
      setError("Duration must be 1–120 months")
      return
    }
    setIsSaving(true)
    try {
      const payload = buildUpdatePayload({
        ...editForm,
        degreeLevel: editForm.degreeLevel as DegreeApi,
      })
      const updated = await adminModulesApi.updateCourse(editId, payload)
      setCourseList((prev) => prev.map((x) => (x.id === updated.id ? updated : x)))
      setEditOpen(false)
      setEditId(null)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to update course")
    } finally {
      setIsSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!deleteId) return
    const target = courseList.find((c) => c.id === deleteId)
    try {
      await adminModulesApi.deleteCourse(deleteId)
      setCourseList((prev) => prev.filter((c) => c.id !== deleteId))
      setDeleteId(null)
      toast({
        title: "Course deleted",
        description: target ? `“${target.name}” has been removed.` : undefined,
      })
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "Failed to delete course"
      setError(message)
      toast({
        title: "Delete failed",
        description: message,
        variant: "destructive",
      })
    }
  }

  const toggleStatus = async (id: string) => {
    const c = courseList.find((x) => x.id === id)
    if (!c) return
    const next = c.status === "active" ? false : true
    try {
      const updated = await adminModulesApi.updateCourse(id, { isActive: next })
      setCourseList((prev) => prev.map((x) => (x.id === id ? updated : x)))
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to update status")
    }
  }

  const toggleIntake = (season: IntakeSeason, setForm: Dispatch<SetStateAction<CourseFormState>>) => {
    setForm((prev) => ({
      ...prev,
      intake: prev.intake.includes(season)
        ? prev.intake.filter((s) => s !== season)
        : [...prev.intake, season],
    }))
  }

  /** Edit: category may exist on course but not in current active category list */
  const editCategoryOptions = useMemo(() => {
    const c = editForm.category
    if (c && !categoryOptions.includes(c)) return [c, ...categoryOptions]
    return categoryOptions
  }, [categoryOptions, editForm.category])

  return (
    <AdminLayout breadcrumbs={[{ label: "Dashboard", href: "/" }, { label: "Courses" }]}>
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Courses</h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              {pagination.total} course{pagination.total !== 1 ? "s" : ""} total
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
                setAddForm(emptyForm)
                setAddOpen(true)
              }}
            >
              <Plus className="w-4 h-4" />Add Course
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 sm:gap-3 items-end">
          <div className="relative w-full sm:flex-1 sm:min-w-48">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search courses..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1) }}
              className="pl-9 h-9"
            />
          </div>
          <Select value={degree} onValueChange={(v) => { setDegree(v); setPage(1) }}>
            <SelectTrigger className="w-36 sm:w-40 h-9"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="All">All Degrees</SelectItem>
              {DEGREE_API.map((d) => (
                <SelectItem key={d} value={d}>{DEGREE_LABEL[d]}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={universityId} onValueChange={(v) => { setUniversityId(v); setPage(1) }}>
            <SelectTrigger className="flex-1 sm:w-52 h-9 min-w-0"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="All">All Universities</SelectItem>
              {universityOptions.map((u) => (
                <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={sortBy} onValueChange={(v) => { setSortBy(v as typeof sortBy); setPage(1) }}>
            <SelectTrigger className="w-44 h-9"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="createdAt">Sort: Newest</SelectItem>
              <SelectItem value="name">Sort: Name</SelectItem>
              <SelectItem value="fee_asc">Sort: Fee (Low → High)</SelectItem>
              <SelectItem value="fee_desc">Sort: Fee (High → Low)</SelectItem>
              <SelectItem value="rankingValue">Sort: Uni Rank</SelectItem>
            </SelectContent>
          </Select>
          <div className="flex items-center gap-3 bg-card border border-border rounded-lg px-3 py-2 w-full sm:w-auto sm:min-w-[220px]">
            <DollarSign className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
            <div className="flex-1">
              <p className="text-xs text-muted-foreground mb-1">
                Fee: ${feeRange[0].toLocaleString()} – ${feeRange[1].toLocaleString()}
              </p>
              <Slider min={0} max={200000} step={1000} value={feeRange} onValueChange={(v) => { setFeeRange(v); setPage(1) }} className="w-full" />
            </div>
          </div>
        </div>

        <FloatingFeedback error={error} onDismissError={() => setError("")} />

        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/40">
                  {["Course Name", "University", "Degree", "Duration", "Tuition Fee", "1st Year", "Intake", "Scholarship", "Status", ""].map((h) => (
                    <th key={h} className="text-left px-5 py-3.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {isLoading ? (
                  <tr><td colSpan={10} className="text-center py-16 text-muted-foreground">Loading courses...</td></tr>
                ) : courseList.length === 0 ? (
                  <tr><td colSpan={10} className="text-center py-16 text-muted-foreground">No courses found</td></tr>
                ) : (
                  courseList.map((course) => {
                    return (
                      <tr
                        key={course.id}
                        className="hover:bg-muted/20 transition-colors cursor-pointer group"
                        onClick={() => void openDetail(course)}
                      >
                        <td className="px-5 py-4 font-medium text-foreground whitespace-nowrap">{course.name}</td>
                        <td className="px-5 py-4 text-muted-foreground whitespace-nowrap">{course.university}</td>
                        <td className="px-5 py-4">
                          <span className="px-2 py-0.5 text-xs font-medium bg-primary/10 text-primary rounded-full">
                            {formatDegree(course.degree)}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-muted-foreground whitespace-nowrap">{course.duration}</td>
                        <td className="px-5 py-4 font-semibold text-foreground whitespace-nowrap">
                          {course.fee === 0 ? <span className="text-success">Free / Funded</span> : `$${course.fee.toLocaleString()}`}
                        </td>
                        <td className="px-5 py-4 text-muted-foreground whitespace-nowrap text-xs">
                          {course.firstYearFee != null && course.firstYearFee > 0
                            ? `$${course.firstYearFee.toLocaleString()}`
                            : "—"}
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex flex-wrap gap-1">
                            {course.intake.map((s) => (
                              <Badge key={s} variant="outline" className={`text-[10px] font-medium px-1.5 py-0 ${INTAKE_COLORS[s]}`}>{s}</Badge>
                            ))}
                          </div>
                        </td>
                        <td className="px-5 py-4">{scholarshipToggleLabel(course.scholarshipAvailable)}</td>
                        <td className="px-5 py-4"><StatusBadge status={course.status} /></td>
                        <td className="px-5 py-4 text-right" onClick={(e) => e.stopPropagation()}>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" className="w-8 h-8 opacity-0 group-hover:opacity-100 transition-opacity"><MoreHorizontal className="w-4 h-4" /></Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-44">
                              <DropdownMenuItem className="gap-2 text-xs" onClick={() => void openDetail(course)}><Eye className="w-3.5 h-3.5" />View Details</DropdownMenuItem>
                              <DropdownMenuItem className="gap-2 text-xs" onClick={() => void openEdit(course)}><Pencil className="w-3.5 h-3.5" />Edit</DropdownMenuItem>
                              <DropdownMenuItem className="gap-2 text-xs" onClick={() => void toggleStatus(course.id)}>
                                {course.status === "active" ? "Deactivate" : "Activate"}
                              </DropdownMenuItem>
                              <DropdownMenuItem className="gap-2 text-xs text-destructive focus:text-destructive" onClick={() => setDeleteId(course.id)}>
                                <Trash2 className="w-3.5 h-3.5" />Delete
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
          {totalPages > 1 && (
            <div className="flex items-center justify-between px-5 py-3.5 border-t border-border">
              <p className="text-sm text-muted-foreground">
                Page {page} of {totalPages} ({pagination.total} total)
              </p>
              <div className="flex items-center gap-1">
                <Button variant="outline" size="sm" disabled={page === 1} onClick={() => setPage((p) => p - 1)}>Prev</Button>
                <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>Next</Button>
              </div>
            </div>
          )}
        </div>
      </div>

      {detailTarget && (
        <Dialog open={!!detailTarget} onOpenChange={() => setDetailTarget(null)}>
          <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto p-0">
            <div className="relative bg-linear-to-br from-primary/15 to-accent/10 px-6 pt-6 pb-5 border-b border-border">
              <div className="flex items-start gap-3">
                <div className="w-12 h-12 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0">
                  <BookOpen className="w-6 h-6 text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <span className="px-2 py-0.5 text-xs font-semibold bg-primary/10 text-primary rounded-full">{formatDegree(detailTarget.degree)}</span>
                    <StatusBadge status={detailTarget.status} />
                  </div>
                  <h2 className="font-bold text-foreground text-base leading-tight">{detailTarget.name}</h2>
                  <p className="text-sm text-muted-foreground flex items-center gap-1 mt-0.5">
                    <Building2 className="w-3.5 h-3.5" />
                    {detailTarget.university}
                  </p>
                  {detailTarget.universityWebsite ? (
                    <a
                      href={detailTarget.universityWebsite}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-primary hover:underline mt-1"
                    >
                      <ExternalLink className="w-3 h-3" />
                      {detailTarget.universityWebsite.replace("https://", "").replace("http://", "")}
                    </a>
                  ) : null}
                  <p className="text-xs text-muted-foreground mt-1">Category: {detailTarget.category}</p>
                </div>
              </div>
            </div>

            <div className="px-6 py-5 space-y-5">
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                <div className="bg-muted/40 rounded-xl p-3 border border-border text-center">
                  <DollarSign className="w-4 h-4 text-muted-foreground mx-auto mb-1" />
                  <p className="text-xs text-muted-foreground">Tuition</p>
                  <p className="font-bold text-foreground text-sm mt-0.5">
                    {detailTarget.fee === 0 ? <span className="text-success text-xs">Funded</span> : `$${detailTarget.fee.toLocaleString()}`}
                  </p>
                </div>
                <div className="bg-muted/40 rounded-xl p-3 border border-border text-center">
                  <DollarSign className="w-4 h-4 text-muted-foreground mx-auto mb-1" />
                  <p className="text-xs text-muted-foreground">1st year</p>
                  <p className="font-bold text-foreground text-sm mt-0.5">
                    {detailTarget.firstYearFee != null && detailTarget.firstYearFee > 0
                      ? `$${detailTarget.firstYearFee.toLocaleString()}`
                      : <span className="text-muted-foreground font-normal text-xs">—</span>}
                  </p>
                </div>
                <div className="bg-muted/40 rounded-xl p-3 border border-border text-center">
                  <DollarSign className="w-4 h-4 text-muted-foreground mx-auto mb-1" />
                  <p className="text-xs text-muted-foreground">App. Fee</p>
                  <p className="font-bold text-foreground text-sm mt-0.5">
                    {detailTarget.applicationFee === 0 ? <span className="text-success text-xs">Free</span> : `$${detailTarget.applicationFee}`}
                  </p>
                </div>
                <div className="bg-muted/40 rounded-xl p-3 border border-border text-center">
                  <Clock className="w-4 h-4 text-muted-foreground mx-auto mb-1" />
                  <p className="text-xs text-muted-foreground">Duration</p>
                  <p className="font-bold text-foreground text-sm mt-0.5">{detailTarget.duration}</p>
                </div>
                <div className="bg-muted/40 rounded-xl p-3 border border-border text-center">
                  <GraduationCap className="w-4 h-4 text-muted-foreground mx-auto mb-1" />
                  <p className="text-xs text-muted-foreground">Scholarship</p>
                  <p className="font-bold text-foreground text-sm mt-0.5">
                    {detailTarget.scholarshipAvailable ? "Yes" : "No"}
                  </p>
                </div>
              </div>

              {detailTarget.intake.length > 0 && (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Intake Periods</p>
                  <div className="flex flex-wrap gap-2">
                    {detailTarget.intake.map((s) => (
                      <Badge key={s} variant="outline" className={`gap-1.5 px-3 py-1 text-xs font-medium ${INTAKE_COLORS[s]}`}>
                        <Calendar className="w-3 h-3" />
                        {s}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {(detailTarget.description || "").trim() && (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Description</p>
                  <p className="text-sm text-foreground leading-relaxed whitespace-pre-wrap">{detailTarget.description}</p>
                </div>
              )}

              <div className="flex flex-wrap gap-3">
                {detailTarget.feeWaiver && (
                  <div className="flex items-center gap-2 text-xs font-medium text-success bg-success/10 border border-success/20 rounded-lg px-3 py-2">
                    <BadgeCheck className="w-3.5 h-3.5" />
                    Application Fee Waiver Available
                  </div>
                )}
              </div>
            </div>

            <div className="flex justify-end gap-2 px-6 py-4 border-t border-border bg-muted/10">
              <Button variant="outline" onClick={() => setDetailTarget(null)}>Close</Button>
              <Button className="gap-1.5" onClick={() => { setDetailTarget(null); void openEdit(detailTarget) }}>
                <Pencil className="w-4 h-4" /> Edit Course
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto p-0">
          <DialogHeader className="px-6 pt-6 pb-0">
            <DialogTitle className="text-lg font-bold">Add Course</DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground">
              Please fill out the course details below. All required fields must be completed
            </DialogDescription>
          </DialogHeader>

          <div className="px-6 py-5 space-y-5">
            <div className="space-y-1"><p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Basic Information</p><Separator /></div>

            <div className="grid gap-1.5">
              <Label>Course Name <span className="text-destructive">*</span></Label>
              <Input value={addForm.name} onChange={(e) => setAddForm((p) => ({ ...p, name: e.target.value }))} className="h-10" />
            </div>

            <div className="grid gap-1.5">
              <Label>University <span className="text-destructive">*</span></Label>
              <Select
                value={addForm.universityId || SELECT_NONE}
                onValueChange={(v) => setAddForm((p) => ({ ...p, universityId: v === SELECT_NONE ? "" : v }))}
              >
                <SelectTrigger className="h-10"><SelectValue placeholder="Select university" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={SELECT_NONE}>Select university</SelectItem>
                  {universityOptions.map((u) => (
                    <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-1.5">
              <Label>Category <span className="text-destructive">*</span></Label>
              <Select
                value={addForm.category || SELECT_NONE}
                onValueChange={(v) => setAddForm((p) => ({ ...p, category: v === SELECT_NONE ? "" : v }))}
              >
                <SelectTrigger className="h-10"><SelectValue placeholder="Select category" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={SELECT_NONE}>Select category</SelectItem>
                  {categoryOptions.map((c) => (
                    <SelectItem key={c} value={c}>{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label>Degree Level</Label>
                <Select
                  value={addForm.degreeLevel || SELECT_NONE}
                  onValueChange={(v) =>
                    setAddForm((p) => ({ ...p, degreeLevel: v === SELECT_NONE ? "" : (v as DegreeApi) }))
                  }
                >
                  <SelectTrigger className="h-10"><SelectValue placeholder="Select level" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value={SELECT_NONE}>Select level</SelectItem>
                    {DEGREE_API.map((d) => (
                      <SelectItem key={d} value={d}>{DEGREE_LABEL[d]}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1.5">
                <Label>Duration (months)</Label>
                <Input
                  type="number"
                  min={1}
                  max={120}
                  value={addForm.durationMonths}
                  onChange={(e) => setAddForm((p) => ({ ...p, durationMonths: e.target.value }))}
                  className="h-10"
                />
              </div>
            </div>

            <div className="space-y-1"><p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Fees</p><Separator /></div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label>Tuition (USD) <span className="text-destructive">*</span></Label>
                <Input type="number" min={1} step={1} value={addForm.fee} onChange={(e) => setAddForm((p) => ({ ...p, fee: e.target.value }))} className="h-10" />
              </div>
              <div className="grid gap-1.5">
                <Label>Application Fee (USD)</Label>
                <Input type="number" min={0} value={addForm.applicationFee} onChange={(e) => setAddForm((p) => ({ ...p, applicationFee: e.target.value }))} className="h-10" />
                <p className="text-[11px] text-muted-foreground">Leave empty or 0 for no application fee</p>
              </div>
              <div className="grid gap-1.5 sm:col-span-2">
                <Label>First-year fee (USD)</Label>
                <Input
                  type="number"
                  min={0}
                  step={1}
                  value={addForm.firstYearFee}
                  onChange={(e) => setAddForm((p) => ({ ...p, firstYearFee: e.target.value }))}
                  className="h-10"
                />
                <p className="text-[11px] text-muted-foreground">Optional — estimated total first-year cost (tuition, fees, living, etc.)</p>
              </div>
            </div>

            <div className="space-y-1"><p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Intake Periods</p><Separator /></div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {INTAKE_SEASONS.map((season) => {
                const selected = addForm.intake.includes(season)
                return (
                  <button
                    key={season}
                    type="button"
                    onClick={() => toggleIntake(season, setAddForm)}
                    className={`relative flex flex-col items-center gap-2 p-3 rounded-xl border-2 transition-all cursor-pointer ${
                      selected
                        ? `border-primary bg-primary/10 ${INTAKE_COLORS[season]}`
                        : "border-border bg-card hover:bg-muted/40 text-muted-foreground"
                    }`}
                  >
                    {selected && (
                      <div className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-primary flex items-center justify-center">
                        <CheckCircle2 className="w-3 h-3 text-primary-foreground" />
                      </div>
                    )}
                    <Calendar className={`w-5 h-5 ${selected ? "text-current" : "text-muted-foreground"}`} />
                    <span className="text-xs font-semibold">{season}</span>
                  </button>
                )
              })}
            </div>

            <div className="space-y-1"><p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Scholarship & Benefits</p><Separator /></div>

            <div className="flex items-center justify-between p-3 bg-muted/30 rounded-xl border border-border">
              <div>
                <Label className="cursor-pointer">Scholarship available</Label>
                <p className="text-xs text-muted-foreground">Offered for this course</p>
              </div>
              <Switch
                checked={addForm.scholarshipAvailable}
                onCheckedChange={(v) => setAddForm((p) => ({ ...p, scholarshipAvailable: v }))}
              />
            </div>

            <div className="flex items-center justify-between p-3 bg-muted/30 rounded-xl border border-border">
              <Label className="cursor-pointer">Application Fee Waiver Available</Label>
              <Switch checked={addForm.feeWaiver} onCheckedChange={(v) => setAddForm((p) => ({ ...p, feeWaiver: v }))} />
            </div>

            <div className="space-y-1"><p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Details</p><Separator /></div>

            <div className="grid gap-1.5">
              <Label>Course Description</Label>
              <Textarea value={addForm.description} onChange={(e) => setAddForm((p) => ({ ...p, description: e.target.value }))} className="resize-none" rows={3} />
            </div>

            <div className="flex items-center justify-between p-3 bg-muted/30 rounded-xl border border-border">
              <div>
                <Label>Active Status</Label>
                <p className="text-xs text-muted-foreground">Visible on the platform</p>
              </div>
              <Switch checked={addForm.status} onCheckedChange={(v) => setAddForm((p) => ({ ...p, status: v }))} />
            </div>
          </div>

          <DialogFooter className="px-6 py-4 border-t border-border bg-muted/10">
            <Button variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button onClick={() => void handleAdd()} disabled={isSaving} className="gap-1.5">
              <Plus className="w-4 h-4" /> {isSaving ? "Saving..." : "Add Course"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={editOpen} onOpenChange={(o) => { if (!o) { setEditOpen(false); setEditId(null) } }}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto p-0">
          <DialogHeader className="px-6 pt-6 pb-0">
            <DialogTitle>Edit Course</DialogTitle>
            <DialogDescription>University cannot be changed after creation.</DialogDescription>
          </DialogHeader>
          <div className="px-6 py-5 space-y-4">
            <div className="grid gap-1.5">
              <Label>Name</Label>
              <Input value={editForm.name} onChange={(e) => setEditForm((p) => ({ ...p, name: e.target.value }))} />
            </div>
            <div className="grid gap-1.5">
              <Label>Category</Label>
              <Select
                value={editForm.category || SELECT_NONE}
                onValueChange={(v) => setEditForm((p) => ({ ...p, category: v === SELECT_NONE ? "" : v }))}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={SELECT_NONE}>Select category</SelectItem>
                  {editCategoryOptions.map((c) => (
                    <SelectItem key={c} value={c}>{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label>Degree</Label>
                <Select
                  value={editForm.degreeLevel || SELECT_NONE}
                  onValueChange={(v) =>
                    setEditForm((p) => ({ ...p, degreeLevel: v === SELECT_NONE ? "" : (v as DegreeApi) }))
                  }
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value={SELECT_NONE}>Select level</SelectItem>
                    {editForm.degreeLevel &&
                      !(DEGREE_API as readonly string[]).includes(editForm.degreeLevel) && (
                        <SelectItem value={editForm.degreeLevel}>{editForm.degreeLevel} (saved)</SelectItem>
                      )}
                    {DEGREE_API.map((d) => (
                      <SelectItem key={d} value={d}>{DEGREE_LABEL[d]}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1.5">
                <Label>Duration (months)</Label>
                <Input type="number" min={1} max={120} value={editForm.durationMonths} onChange={(e) => setEditForm((p) => ({ ...p, durationMonths: e.target.value }))} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label>Tuition (USD)</Label>
                <Input type="number" value={editForm.fee} onChange={(e) => setEditForm((p) => ({ ...p, fee: e.target.value }))} />
              </div>
              <div className="grid gap-1.5">
                <Label>Application Fee</Label>
                <Input type="number" value={editForm.applicationFee} onChange={(e) => setEditForm((p) => ({ ...p, applicationFee: e.target.value }))} />
              </div>
              <div className="grid gap-1.5 col-span-2">
                <Label>First-year fee (USD)</Label>
                <Input
                  type="number"
                  min={0}
                  value={editForm.firstYearFee}
                  onChange={(e) => setEditForm((p) => ({ ...p, firstYearFee: e.target.value }))}
                />
                <p className="text-[11px] text-muted-foreground">Optional — leave empty to clear</p>
              </div>
            </div>
            <div className="flex items-center justify-between border rounded-lg px-3 py-2">
              <div>
                <Label>Scholarship available</Label>
                <p className="text-xs text-muted-foreground">Offered for this course</p>
              </div>
              <Switch
                checked={editForm.scholarshipAvailable}
                onCheckedChange={(v) => setEditForm((p) => ({ ...p, scholarshipAvailable: v }))}
              />
            </div>
            <div className="flex items-center justify-between border rounded-lg px-3 py-2">
              <Label>Active</Label>
              <Switch checked={editForm.status} onCheckedChange={(v) => setEditForm((p) => ({ ...p, status: v }))} />
            </div>
            <div className="grid grid-cols-4 gap-2">
              {INTAKE_SEASONS.map((season) => {
                const selected = editForm.intake.includes(season)
                return (
                  <button
                    key={season}
                    type="button"
                    onClick={() => toggleIntake(season, setEditForm)}
                    className={`text-xs p-2 rounded-lg border ${selected ? "border-primary bg-primary/10" : "border-border"}`}
                  >
                    {season}
                  </button>
                )
              })}
            </div>
            <div className="grid gap-1.5">
              <Label>Description</Label>
              <Textarea rows={3} value={editForm.description} onChange={(e) => setEditForm((p) => ({ ...p, description: e.target.value }))} />
            </div>
            <div className="flex items-center justify-between border rounded-lg px-3 py-2">
              <Label>Fee waiver</Label>
              <Switch checked={editForm.feeWaiver} onCheckedChange={(v) => setEditForm((p) => ({ ...p, feeWaiver: v }))} />
            </div>
          </div>
          <DialogFooter className="px-6 py-4">
            <Button variant="outline" onClick={() => setEditOpen(false)}>Cancel</Button>
            <Button onClick={() => void handleEditSave()} disabled={isSaving}>{isSaving ? "Saving..." : "Save"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={deleteId !== null} onOpenChange={() => setDeleteId(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Delete Course</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground py-2">Are you sure? This cannot be undone.</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteId(null)}>Cancel</Button>
            <Button variant="destructive" onClick={() => void handleDelete()}>Delete</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  )
}
