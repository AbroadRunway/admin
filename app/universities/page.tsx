"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { AdminLayout } from "@/components/admin/admin-layout"
import { FloatingFeedback } from "@/components/admin/floating-feedback"
import { StatusBadge } from "@/components/admin/status-badge"
import {
  Search, Plus, Download, ArrowUpDown, MoreHorizontal,
  Pencil, Trash2, ExternalLink, Globe, Award, MapPin, BookOpen,
  Filter, ChevronDown, AlertTriangle, X, ImagePlus, Eye,
  Building2, Calendar, Star,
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
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { SearchableSelect } from "@/components/ui/searchable-select"
import { adminModulesApi } from "@/lib/api/modules"
import { ApiError } from "@/lib/api/client"
import { downloadCsv, todayStamp, type CsvColumn } from "@/lib/utils/csv-export"

const RANKING_TYPES = ["QS Ranking", "US News", "THE Ranking", "National Ranking"] as const
type RankingType = (typeof RANKING_TYPES)[number]

const RANKING_COLORS: Record<RankingType, string> = {
  "QS Ranking": "bg-primary/10 text-primary border-primary/20",
  "US News": "bg-accent/10 text-accent border-accent/20",
  "THE Ranking": "bg-success/10 text-success border-success/20",
  "National Ranking": "bg-warning/10 text-warning-foreground border-warning/20",
}

interface University {
  id: string
  name: string
  country: string
  countryCode: string
  state: string | null
  stateCode: string | null
  city: string | null
  rankingType: RankingType | null
  rankNo: number | null
  courses: number
  status: "active" | "inactive"
  created: string
  logo: string
  website: string
  description: string
  coverImages: string[]
  thumbnailUrl: string | null
}

interface AddFormState {
  name: string
  country: string
  state: string
  city: string
  rankingType: RankingType | ""
  rankNo: string
  website: string
  description: string
  status: boolean
  /** Public URL after S3 presigned upload */
  logo: string
  coverImages: string[]
  /** Must be one of coverImages URLs when set */
  thumbnailUrl: string | null
}

const emptyForm: AddFormState = {
  name: "",
  country: "",
  state: "",
  city: "",
  rankingType: "",
  rankNo: "",
  website: "",
  description: "",
  status: true,
  logo: "",
  coverImages: [],
  thumbnailUrl: null,
}

export default function UniversitiesPage() {
  const [universities, setUniversities] = useState<University[]>([])
  const [search, setSearch] = useState("")
  const [countryFilter, setCountryFilter] = useState("All Countries")
  const [statusFilter, setStatusFilter] = useState("all")
  const [sortBy, setSortBy] = useState<"rankingValue" | "fee_asc" | "fee_desc">("rankingValue")
  const [page, setPage] = useState(1)
  const [addOpen, setAddOpen] = useState(false)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [editTarget, setEditTarget] = useState<University | null>(null)
  const [detailTarget, setDetailTarget] = useState<University | null>(null)
  const [form, setForm] = useState<AddFormState>(emptyForm)
  const [editForm, setEditForm] = useState<AddFormState>(emptyForm)
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 })
  const [isSaving, setIsSaving] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const [isUploadingEditCover, setIsUploadingEditCover] = useState(false)
  const [isUploadingLogo, setIsUploadingLogo] = useState(false)
  const [error, setError] = useState("")
  const [isExporting, setIsExporting] = useState(false)
  const coverInputRef = useRef<HTMLInputElement>(null)
  const editCoverInputRef = useRef<HTMLInputElement>(null)
  const logoInputRef = useRef<HTMLInputElement>(null)
  const editLogoInputRef = useRef<HTMLInputElement>(null)

  const [locationCountries, setLocationCountries] = useState<Array<{ name: string; iso2: string }>>([])
  const [locationStates, setLocationStates] = useState<Array<{ name: string; iso2: string }>>([])
  const [locationCities, setLocationCities] = useState<Array<{ name: string }>>([])
  const [editLocationStates, setEditLocationStates] = useState<Array<{ name: string; iso2: string }>>([])
  const [editLocationCities, setEditLocationCities] = useState<Array<{ name: string }>>([])

  const filterCountries = useMemo(
    () => ["All Countries", ...locationCountries.map((c) => c.name).sort()],
    [locationCountries]
  )

  const countryCodeByName = useMemo(
    () => Object.fromEntries(locationCountries.map((c) => [c.name, c.iso2])),
    [locationCountries]
  )
  const stateCodeByName = useMemo(
    () => Object.fromEntries(locationStates.map((s) => [s.name, s.iso2])),
    [locationStates]
  )
  const editStateCodeByName = useMemo(
    () => Object.fromEntries(editLocationStates.map((s) => [s.name, s.iso2])),
    [editLocationStates]
  )

  const setFormField = <K extends keyof AddFormState>(key: K, value: AddFormState[K]) => {
    setForm((prev) => {
      const next = { ...prev, [key]: value }
      if (key === "country") { next.state = ""; next.city = "" }
      if (key === "state") { next.city = "" }
      return next
    })
  }

  const setEditFormField = <K extends keyof AddFormState>(key: K, value: AddFormState[K]) => {
    setEditForm((prev) => {
      const next = { ...prev, [key]: value }
      if (key === "country") { next.state = ""; next.city = "" }
      if (key === "state") { next.city = "" }
      return next
    })
  }

  const handleLogoSelect = async (e: React.ChangeEvent<HTMLInputElement>, which: "add" | "edit") => {
    const file = e.target.files?.[0]
    if (!file) return
    setIsUploadingLogo(true)
    setError("")
    try {
      const signed = await adminModulesApi.generateUploadUrl(file.type, "universities")
      const putRes = await fetch(signed.uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": file.type },
        body: file,
      })
      if (!putRes.ok) throw new Error("Upload failed")
      if (which === "add") {
        setFormField("logo", signed.publicUrl)
      } else {
        setEditFormField("logo", signed.publicUrl)
      }
    } catch(error) {
      setError("Failed to upload logo")
    } finally {
      setIsUploadingLogo(false)
      e.target.value = ""
    }
  }

  const handleCoverImageSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || [])
    if (files.length === 0) return
    setIsUploading(true)
    try {
      const uploadedUrls = await Promise.all(
        files.slice(0, 6).map(async (file) => {
          const signed = await adminModulesApi.generateUploadUrl(file.type, "universities")
          const putRes = await fetch(signed.uploadUrl, {
            method: "PUT",
            headers: { "Content-Type": file.type },
            body: file,
          })
          if (!putRes.ok) throw new Error("Upload failed")
          return signed.publicUrl
        })
      )
      setForm((prev) => ({ ...prev, coverImages: [...prev.coverImages, ...uploadedUrls].slice(0, 6) }))
    } catch(error:any) {
      setError("Failed to upload one or more images"+error)
    } finally {
      setIsUploading(false)
      e.target.value = ""
    }
  }

  const removeCoverImage = (idx: number) => {
    setForm((prev) => {
      const removed = prev.coverImages[idx]
      const next = prev.coverImages.filter((_, i) => i !== idx)
      const thumb = prev.thumbnailUrl === removed ? null : prev.thumbnailUrl
      return { ...prev, coverImages: next, thumbnailUrl: thumb }
    })
  }

  const toggleAddThumbnail = (url: string) => {
    setForm((prev) => ({
      ...prev,
      thumbnailUrl: prev.thumbnailUrl === url ? null : url,
    }))
  }

  const removeEditCoverImage = (idx: number) => {
    setEditForm((prev) => {
      const removed = prev.coverImages[idx]
      const next = prev.coverImages.filter((_, i) => i !== idx)
      const thumb = prev.thumbnailUrl === removed ? null : prev.thumbnailUrl
      return { ...prev, coverImages: next, thumbnailUrl: thumb }
    })
  }

  const toggleEditThumbnail = (url: string) => {
    setEditForm((prev) => ({
      ...prev,
      thumbnailUrl: prev.thumbnailUrl === url ? null : url,
    }))
  }

  const handleEditCoverImageSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || [])
    if (files.length === 0) return
    setIsUploadingEditCover(true)
    try {
      const uploadedUrls = await Promise.all(
        files.slice(0, 6).map(async (file) => {
          const signed = await adminModulesApi.generateUploadUrl(file.type, "universities")
          const putRes = await fetch(signed.uploadUrl, {
            method: "PUT",
            headers: { "Content-Type": file.type },
            body: file,
          })
          if (!putRes.ok) throw new Error("Upload failed")
          return signed.publicUrl
        })
      )
      setEditForm((prev) => ({
        ...prev,
        coverImages: [...prev.coverImages, ...uploadedUrls].slice(0, 6),
      }))
    } catch {
      setError("Failed to upload one or more images")
    } finally {
      setIsUploadingEditCover(false)
      e.target.value = ""
    }
  }

  useEffect(() => {
    const loadCountries = async () => {
      try {
        const countries = await adminModulesApi.listOnboardingCountries()
        setLocationCountries(countries)
      } catch {
        setError("Failed to load countries. Add active country guides under Countries, or try again.")
      }
    }
    void loadCountries()
  }, [])

  useEffect(() => {
    const countryName = form.country
    const countryCode = countryCodeByName[countryName]
    if (!countryCode) {
      setLocationStates([])
      setLocationCities([])
      return
    }
    const run = async () => {
      try {
        const states = await adminModulesApi.listLocationStates(countryCode)
        setLocationStates(states)
        setForm((prev) => {
          if (prev.country !== countryName) return prev
          if (states.length > 0) return prev
          if (prev.state === prev.country) return prev
          return { ...prev, state: prev.country, city: "" }
        })
      } catch {
        setLocationStates([])
      }
    }
    void run()
  }, [form.country, countryCodeByName])

  useEffect(() => {
    let cancelled = false
    const run = async () => {
      const countryCode = countryCodeByName[form.country]
      if (!countryCode) {
        if (!cancelled) setLocationCities([])
        return
      }
      if (locationStates.length === 0) {
        try {
          const cities = await adminModulesApi.listLocationCitiesByCountry(countryCode)
          if (!cancelled) setLocationCities(cities)
        } catch {
          if (!cancelled) setLocationCities([])
        }
        return
      }
      const stateCode = stateCodeByName[form.state]
      if (!stateCode) {
        try {
          const cities = await adminModulesApi.listLocationCitiesByCountry(countryCode)
          if (!cancelled) setLocationCities(cities)
        } catch {
          if (!cancelled) setLocationCities([])
        }
        return
      }
      try {
        const cities = await adminModulesApi.listLocationCities(countryCode, stateCode)
        if (!cancelled) setLocationCities(cities)
      } catch {
        if (!cancelled) setLocationCities([])
      }
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [form.country, form.state, countryCodeByName, stateCodeByName, locationStates])

  useEffect(() => {
    const countryName = editForm.country
    const countryCode = countryCodeByName[countryName]
    if (!countryCode) {
      setEditLocationStates([])
      setEditLocationCities([])
      return
    }
    const run = async () => {
      try {
        const states = await adminModulesApi.listLocationStates(countryCode)
        setEditLocationStates(states)
        setEditForm((prev) => {
          if (prev.country !== countryName) return prev
          if (states.length > 0) return prev
          if (prev.state === prev.country) return prev
          return { ...prev, state: prev.country, city: "" }
        })
      } catch {
        setEditLocationStates([])
      }
    }
    void run()
  }, [editForm.country, countryCodeByName])

  useEffect(() => {
    let cancelled = false
    const run = async () => {
      const countryCode = countryCodeByName[editForm.country]
      if (!countryCode) {
        if (!cancelled) setEditLocationCities([])
        return
      }
      if (editLocationStates.length === 0) {
        try {
          const cities = await adminModulesApi.listLocationCitiesByCountry(countryCode)
          if (!cancelled) setEditLocationCities(cities)
        } catch {
          if (!cancelled) setEditLocationCities([])
        }
        return
      }
      const stateCode = editStateCodeByName[editForm.state]
      if (!stateCode) {
        try {
          const cities = await adminModulesApi.listLocationCitiesByCountry(countryCode)
          if (!cancelled) setEditLocationCities(cities)
        } catch {
          if (!cancelled) setEditLocationCities([])
        }
        return
      }
      try {
        const cities = await adminModulesApi.listLocationCities(countryCode, stateCode)
        if (!cancelled) setEditLocationCities(cities)
      } catch {
        if (!cancelled) setEditLocationCities([])
      }
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [editForm.country, editForm.state, countryCodeByName, editStateCodeByName, editLocationStates])

  useEffect(() => {
    const run = async () => {
      setIsLoading(true)
      setError("")
      try {
        const query = new URLSearchParams()
        query.set("page", String(page))
        query.set("limit", "8")
        if (search.trim()) query.set("search", search.trim())
        const countryCode = countryCodeByName[countryFilter]
        if (countryFilter !== "All Countries" && countryCode) query.set("countryCode", countryCode)
        if (statusFilter === "active") query.set("isActive", "true")
        if (statusFilter === "inactive") query.set("isActive", "false")
        query.set("sortBy", sortBy)
        const res = await adminModulesApi.listUniversities(query.toString())
        setUniversities(res.items)
        setPagination({ total: res.pagination.total, totalPages: res.pagination.totalPages || 1 })
      } catch (err) {
        setError(err instanceof ApiError ? err.message : "Failed to load universities")
      } finally {
        setIsLoading(false)
      }
    }
    void run()
  }, [search, countryFilter, sortBy, page, statusFilter, countryCodeByName])

  const paginated = universities
  const totalPages = Math.max(1, pagination.totalPages)

  const openAdd = () => { setForm(emptyForm); setAddOpen(true) }

  const handleExport = async () => {
    if (isExporting) return
    setIsExporting(true)
    setError("")
    try {
      // Pull every university matching current filters (no pagination), then build CSV.
      const query = new URLSearchParams()
      query.set("page", "1")
      query.set("limit", "1000")
      if (search.trim()) query.set("search", search.trim())
      const countryCode = countryCodeByName[countryFilter]
      if (countryFilter !== "All Countries" && countryCode) query.set("countryCode", countryCode)
      if (statusFilter === "active") query.set("isActive", "true")
      if (statusFilter === "inactive") query.set("isActive", "false")
      query.set("sortBy", sortBy)

      const collected: University[] = []
      let nextPage = 1
      for (let i = 0; i < 20; i++) {
        query.set("page", String(nextPage))
        const res = await adminModulesApi.listUniversities(query.toString())
        collected.push(...res.items)
        if (collected.length >= res.pagination.total || res.items.length === 0) break
        nextPage += 1
      }

      if (collected.length === 0) {
        setError("Nothing to export — current filters return no universities.")
        return
      }

      const columns: CsvColumn<University>[] = [
        { header: "Name", value: (u) => u.name },
        { header: "Country", value: (u) => u.country },
        { header: "Country Code", value: (u) => u.countryCode },
        { header: "State", value: (u) => u.state },
        { header: "City", value: (u) => u.city },
        { header: "Ranking Type", value: (u) => u.rankingType },
        { header: "Rank", value: (u) => u.rankNo },
        { header: "Courses", value: (u) => u.courses },
        { header: "Status", value: (u) => u.status },
        { header: "Website", value: (u) => u.website },
        { header: "Created", value: (u) => u.created },
      ]
      downloadCsv(`universities-${todayStamp()}.csv`, collected, columns)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to export universities")
    } finally {
      setIsExporting(false)
    }
  }

  const openEdit = async (uni: University) => {
    try {
      const full = await adminModulesApi.getUniversityById(uni.id)
      setEditTarget(full)
      setEditForm({
        name: full.name,
        country: full.country,
        state: full.state || "",
        city: full.city || "",
        rankingType: full.rankingType || "",
        rankNo: full.rankNo ? String(full.rankNo) : "",
        website: full.website || "",
        description: full.description || "",
        status: full.status === "active",
        logo: full.logo || "",
        coverImages: full.coverImages || [],
        thumbnailUrl: full.thumbnailUrl ?? null,
      })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load university details")
    }
  }

  const openDetail = async (uni: University) => {
    try {
      const full = await adminModulesApi.getUniversityById(uni.id)
      setDetailTarget(full)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load university details")
    }
  }

  const rankingToApi: Record<RankingType, "QS_RANKING" | "US_NEWS" | "THE_RANKING" | "NATIONAL_RANKING"> = {
    "QS Ranking": "QS_RANKING",
    "US News": "US_NEWS",
    "THE Ranking": "THE_RANKING",
    "National Ranking": "NATIONAL_RANKING",
  }

  const handleAdd = async () => {
    try {
      const countryCode = countryCodeByName[form.country]
      if (!countryCode) {
        setError("Please select a valid country from the dropdown")
        return
      }
      let stateCode: string
      let stateName: string
      if (locationStates.length === 0 || !form.state) {
        stateCode = countryCode
        stateName = form.country
      } else {
        const sc = stateCodeByName[form.state]
        if (!sc) {
          setError("Please select a valid state from the dropdown")
          return
        }
        stateCode = sc
        stateName = form.state
      }
      const payload: {
        name: string; country: string; countryCode: string; state: string; stateCode: string; city: string;
        isActive: boolean; websiteUrl?: string; description?: string; logoUrl?: string; coverImages?: string[];
        thumbnailUrl?: string | null;
        rankingType?: "QS_RANKING" | "US_NEWS" | "THE_RANKING" | "NATIONAL_RANKING"; rankingValue?: number;
      } = {
        name: form.name.trim(),
        country: form.country,
        countryCode,
        state: stateName,
        stateCode,
        city: form.city,
        isActive: form.status,
      }
      if (form.website.trim()) payload.websiteUrl = form.website.trim()
      if (form.description.trim()) payload.description = form.description.trim()
      if (form.logo.trim()) payload.logoUrl = form.logo.trim()
      if (form.coverImages.length > 0) payload.coverImages = form.coverImages
      if (form.thumbnailUrl) payload.thumbnailUrl = form.thumbnailUrl
      if (form.rankingType && form.rankNo) {
        payload.rankingType = rankingToApi[form.rankingType]
        payload.rankingValue = Number(form.rankNo)
      }

      const created = await adminModulesApi.createUniversity(payload)
      setUniversities((prev) => [created, ...prev])
      setAddOpen(false)
      setForm(emptyForm)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to create university")
    }
  }

  const handleDelete = async () => {
    if (deleteId === null) return
    try {
      await adminModulesApi.deleteUniversity(deleteId)
      setUniversities((prev) => prev.filter((u) => u.id !== deleteId))
      setDeleteId(null)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to delete university")
    }
  }

  const handleEditSave = async () => {
    if (!editTarget) return
    setIsSaving(true)
    try {
      const countryCode = countryCodeByName[editForm.country]
      if (!countryCode) {
        setError("Please select a valid country from the dropdown")
        return
      }
      let stateCode: string
      let stateName: string
      if (editLocationStates.length === 0 || !editForm.state) {
        stateCode = countryCode
        stateName = editForm.country
      } else {
        const sc = editStateCodeByName[editForm.state]
        if (!sc) {
          setError("Please select a valid state from the dropdown")
          return
        }
        stateCode = sc
        stateName = editForm.state
      }
      const payload: Partial<{
        name: string; country: string; countryCode: string; state: string; stateCode: string; city: string;
        rankingType: "QS_RANKING" | "US_NEWS" | "THE_RANKING" | "NATIONAL_RANKING" | null;
        rankingValue: number | null; websiteUrl: string; description: string; logoUrl: string | null;
        coverImages: string[]; isActive: boolean; thumbnailUrl: string | null;
      }> = {
        name: editForm.name.trim(),
        country: editForm.country,
        countryCode,
        state: stateName,
        stateCode,
        city: editForm.city,
        websiteUrl: editForm.website.trim(),
        description: editForm.description.trim(),
        logoUrl: editForm.logo.trim() ? editForm.logo.trim() : null,
        coverImages: editForm.coverImages,
        thumbnailUrl: editForm.coverImages.length === 0 ? null : editForm.thumbnailUrl,
        isActive: editForm.status,
      }
      if (editForm.rankingType && editForm.rankNo) {
        payload.rankingType = rankingToApi[editForm.rankingType]
        payload.rankingValue = Number(editForm.rankNo)
      } else {
        payload.rankingType = null
        payload.rankingValue = null
      }

      const updated = await adminModulesApi.updateUniversity(editTarget.id, payload)
      setUniversities((prev) => prev.map((u) => (u.id === updated.id ? updated : u)))
      setEditTarget(null)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to update university")
    } finally {
      setIsSaving(false)
    }
  }

  const toggleStatus = async (id: string) => {
    const target = universities.find((u) => u.id === id)
    if (!target) return
    const next = target.status === "active" ? false : true
    try {
      const updated = await adminModulesApi.updateUniversity(id, { isActive: next })
      setUniversities((prev) => prev.map((u) => (u.id === id ? updated : u)))
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to update status")
    }
  }

  return (
    <AdminLayout breadcrumbs={[{ label: "Dashboard", href: "/" }, { label: "Universities" }]}>
      <FloatingFeedback error={error} onDismissError={() => setError("")} />

      <div className="space-y-5">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Universities</h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              {universities.filter((u) => u.status === "active").length} active on this page &middot; {pagination.total} total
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
            <Button size="sm" className="gap-1.5" onClick={openAdd}>
              <Plus className="w-4 h-4" /> Add University
            </Button>
          </div>
        </div>

        {/* Filters Bar */}
        <div className="flex flex-wrap gap-2 sm:gap-2.5 items-center p-3 bg-card border border-border rounded-xl">
          <div className="relative flex-1 min-w-[160px] max-w-xs">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search by name or city..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1) }}
              className="pl-9 h-9"
            />
          </div>
          <Select value={countryFilter} onValueChange={(v) => { setCountryFilter(v); setPage(1) }}>
            <SelectTrigger className="w-36 sm:w-44 h-9 gap-1">
              <Globe className="w-3.5 h-3.5 text-muted-foreground" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {filterCountries.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setPage(1) }}>
            <SelectTrigger className="w-32 sm:w-36 h-9">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="inactive">Inactive</SelectItem>
            </SelectContent>
          </Select>
          <Select value={sortBy} onValueChange={(v) => setSortBy(v as typeof sortBy)}>
            <SelectTrigger className="w-32 sm:w-44 h-9">
              <ArrowUpDown className="w-3.5 h-3.5 text-muted-foreground mr-1" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="rankingValue">Sort: Rank</SelectItem>
              <SelectItem value="fee_asc">Sort: Fee (Low → High)</SelectItem>
              <SelectItem value="fee_desc">Sort: Fee (High → Low)</SelectItem>
            </SelectContent>
          </Select>
          <div className="ml-auto text-xs text-muted-foreground">
            {pagination.total} result{pagination.total !== 1 ? "s" : ""}
          </div>
        </div>
        {/* Table */}
        <div className="bg-card border border-border rounded-xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/30">
                  <th className="text-left px-5 py-3.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider">University</th>
                  <th className="text-left px-4 py-3.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Location</th>
                  <th className="text-left px-4 py-3.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Ranking</th>
                  <th className="text-left px-4 py-3.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Courses</th>
                  <th className="text-left px-4 py-3.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Status</th>
                  <th className="text-left px-4 py-3.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Added</th>
                  <th className="text-right px-5 py-3.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {isLoading ? (
                  <tr>
                    <td colSpan={7} className="text-center py-16 text-muted-foreground">Loading universities...</td>
                  </tr>
                ) : paginated.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="text-center py-16">
                      <div className="flex flex-col items-center gap-2 text-muted-foreground">
                        <Search className="w-8 h-8 opacity-30" />
                        <p className="text-sm">No universities found</p>
                        <p className="text-xs opacity-70">Try adjusting your search or filters</p>
                      </div>
                    </td>
                  </tr>
                ) : paginated.map((uni) => (
                  <tr
                    key={uni.id}
                    className="hover:bg-muted/20 transition-colors cursor-pointer group"
                    onClick={() => void openDetail(uni)}
                  >
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <Avatar className="w-9 h-9 rounded-lg shrink-0">
                          <AvatarImage src={uni.thumbnailUrl || uni.coverImages[0] || uni.logo} alt={uni.name} />
                          <AvatarFallback className="rounded-lg bg-primary/10 text-primary text-xs font-bold">
                            {uni.name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <p className="font-semibold text-foreground truncate max-w-[200px]">{uni.name}</p>
                          {uni.website && (
                            <a
                              href={uni.website}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="text-xs text-muted-foreground hover:text-primary transition-colors flex items-center gap-1"
                            >
                              <ExternalLink className="w-3 h-3" />
                              {uni.website.replace("https://", "")}
                            </a>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex items-start gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-muted-foreground mt-0.5 shrink-0" />
                        <div className="min-w-0">
                          <p className="text-foreground text-sm truncate">{uni.city || "-"}</p>
                          <p className="text-xs text-muted-foreground truncate">{uni.state || "-"}, {uni.country}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      {uni.rankingType && uni.rankNo ? (
                        <div className="space-y-1.5">
                          <Badge variant="outline" className={`text-[10px] font-semibold px-2 py-0.5 ${RANKING_COLORS[uni.rankingType]}`}>
                            {uni.rankingType}
                          </Badge>
                          <div className="flex items-center gap-1">
                            <Award className="w-3.5 h-3.5 text-muted-foreground" />
                            <span className="font-bold text-foreground">#{uni.rankNo}</span>
                          </div>
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground/50 italic">Not ranked</span>
                      )}
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-1.5">
                        <BookOpen className="w-3.5 h-3.5 text-muted-foreground" />
                        <span className="text-foreground font-medium">{uni.courses.toLocaleString()}</span>
                      </div>
                    </td>
                    <td className="px-4 py-4"><StatusBadge status={uni.status} /></td>
                    <td className="px-4 py-4 text-muted-foreground text-xs">
                      {new Date(uni.created).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}
                    </td>
                    <td className="px-5 py-4 text-right" onClick={(e) => e.stopPropagation()}>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="w-8 h-8 opacity-0 group-hover:opacity-100 transition-opacity">
                            <MoreHorizontal className="w-4 h-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-44">
                          <DropdownMenuItem className="gap-2 text-xs" onClick={() => void openDetail(uni)}>
                            <Eye className="w-3.5 h-3.5" /> View Details
                          </DropdownMenuItem>
                          <DropdownMenuItem className="gap-2 text-xs" onClick={() => void openEdit(uni)}>
                            <Pencil className="w-3.5 h-3.5" /> Edit
                          </DropdownMenuItem>
                          <DropdownMenuItem className="gap-2 text-xs" onClick={() => toggleStatus(uni.id)}>
                            <Filter className="w-3.5 h-3.5" />
                            {uni.status === "active" ? "Deactivate" : "Activate"}
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            className="gap-2 text-xs text-destructive focus:text-destructive focus:bg-destructive/10"
                            onClick={() => setDeleteId(uni.id)}
                          >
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
            <div className="flex items-center justify-between px-5 py-3.5 border-t border-border bg-muted/10">
              <p className="text-xs text-muted-foreground">
                Showing {Math.min((page - 1) * 8 + 1, pagination.total)}–{Math.min(page * 8, pagination.total)} of {pagination.total}
              </p>
              <div className="flex items-center gap-1">
                <Button variant="outline" size="sm" className="h-7 px-3 text-xs" disabled={page === 1} onClick={() => setPage((p) => p - 1)}>
                  Prev
                </Button>
                {Array.from({ length: totalPages }, (_, i) => (
                  <Button
                    key={i}
                    variant={page === i + 1 ? "default" : "outline"}
                    size="sm"
                    className="w-7 h-7 p-0 text-xs"
                    onClick={() => setPage(i + 1)}
                  >
                    {i + 1}
                  </Button>
                ))}
                <Button variant="outline" size="sm" className="h-7 px-3 text-xs" disabled={page === totalPages} onClick={() => setPage((p) => p + 1)}>
                  Next
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* =================== UNIVERSITY DETAIL MODAL =================== */}
      {detailTarget && (
        <Dialog open={!!detailTarget} onOpenChange={() => setDetailTarget(null)}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto p-0">
            {/* Cover image banner */}
            <div className="relative h-40 bg-gradient-to-br from-primary/20 via-primary/10 to-accent/10 overflow-hidden rounded-t-xl shrink-0">
              {(detailTarget.thumbnailUrl || detailTarget.coverImages[0]) ? (
                <img src={detailTarget.thumbnailUrl || detailTarget.coverImages[0]} alt="Cover" className="w-full h-full object-cover" />
              ) : (
                <div className="absolute inset-0 flex items-center justify-center">
                  <Building2 className="w-16 h-16 text-primary/20" />
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
              {/* Logo overlay */}
              <div className="absolute bottom-4 left-6 flex items-end gap-4">
                <Avatar className="w-16 h-16 rounded-xl border-2 border-white shadow-lg">
                  <AvatarImage src={detailTarget.logo} />
                  <AvatarFallback className="rounded-xl bg-primary text-primary-foreground text-lg font-bold">
                    {detailTarget.name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div className="pb-1">
                  <h2 className="text-white font-bold text-lg leading-tight drop-shadow">{detailTarget.name}</h2>
                  <p className="text-white/80 text-sm flex items-center gap-1">
                    <MapPin className="w-3 h-3" />
                    {detailTarget.city || "-"}, {detailTarget.country}
                  </p>
                </div>
              </div>
              <div className="absolute top-4 right-4">
                <StatusBadge status={detailTarget.status} />
              </div>
            </div>

            <div className="px-6 pt-5 pb-6">
              <Tabs defaultValue="overview">
                <TabsList className="mb-5 w-full sm:w-auto">
                  <TabsTrigger value="overview" className="gap-1.5 shrink-0"><Building2 className="w-3.5 h-3.5" />Overview</TabsTrigger>
                  <TabsTrigger value="media" className="gap-1.5 shrink-0"><ImagePlus className="w-3.5 h-3.5" />Cover Images</TabsTrigger>
                </TabsList>

                <TabsContent value="overview" className="space-y-5 mt-0">
                  {/* Stats row */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    <div className="bg-muted/40 rounded-xl p-3 border border-border">
                      <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Ranking</p>
                      {detailTarget.rankingType && detailTarget.rankNo ? (
                        <div className="space-y-1">
                          <Badge variant="outline" className={`text-[10px] font-semibold px-1.5 py-0.5 ${RANKING_COLORS[detailTarget.rankingType]}`}>
                            {detailTarget.rankingType}
                          </Badge>
                          <p className="font-bold text-foreground text-lg">#{detailTarget.rankNo}</p>
                        </div>
                      ) : (
                        <p className="text-sm text-muted-foreground italic">Not ranked</p>
                      )}
                    </div>
                    <div className="bg-muted/40 rounded-xl p-3 border border-border">
                      <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Courses</p>
                      <p className="font-bold text-foreground text-lg">{detailTarget.courses.toLocaleString()}</p>
                    </div>
                    <div className="bg-muted/40 rounded-xl p-3 border border-border col-span-2 sm:col-span-1">
                      <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Date Added</p>
                      <p className="font-semibold text-foreground text-sm flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-muted-foreground" />
                        {new Date(detailTarget.created).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}
                      </p>
                    </div>
                  </div>

                  {/* Description */}
                  {detailTarget.description && (
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">About</p>
                      <p className="text-sm text-foreground leading-relaxed">{detailTarget.description}</p>
                    </div>
                  )}

                  {/* Location */}
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Location</p>
                    <div className="flex items-center gap-2 bg-muted/40 rounded-xl p-3 border border-border">
                      <MapPin className="w-4 h-4 text-primary shrink-0" />
                      <span className="text-sm text-foreground">
                        {detailTarget.city || "-"}, {detailTarget.state || "-"}, {detailTarget.country}
                      </span>
                    </div>
                  </div>

                  {/* Website */}
                  {detailTarget.website && (
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Website</p>
                      <a href={detailTarget.website} target="_blank" rel="noopener noreferrer"
                        className="flex items-center gap-2 text-sm text-primary hover:underline">
                        <Globe className="w-4 h-4" />
                        {detailTarget.website}
                      </a>
                    </div>
                  )}
                </TabsContent>

                <TabsContent value="media" className="mt-0">
                  {detailTarget.coverImages.length === 0 ? (
                    <div className="flex flex-col items-center gap-3 py-12 text-muted-foreground">
                      <ImagePlus className="w-10 h-10 opacity-30" />
                      <p className="text-sm">No cover images uploaded</p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {detailTarget.coverImages.map((img, i) => (
                        <div key={img} className="relative aspect-video rounded-lg overflow-hidden border border-border">
                          <img src={img} alt={`Cover ${i + 1}`} className="w-full h-full object-cover" />
                          {detailTarget.thumbnailUrl === img ? (
                            <div className="absolute bottom-1.5 left-1.5 flex items-center gap-1 rounded-md bg-amber-500/95 px-1.5 py-0.5 text-[10px] font-semibold text-white shadow">
                              <Star className="h-3 w-3 fill-current" />
                              Thumbnail
                            </div>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  )}
                </TabsContent>
              </Tabs>

              <div className="flex justify-end gap-2 pt-4 border-t border-border mt-5">
                <Button variant="outline" onClick={() => setDetailTarget(null)}>Close</Button>
                <Button className="gap-1.5" onClick={() => { setDetailTarget(null); void openEdit(detailTarget) }}>
                  <Pencil className="w-4 h-4" /> Edit University
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}

      {/* =================== ADD UNIVERSITY MODAL =================== */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-2xl max-h-[92vh] overflow-y-auto p-0">
          <DialogHeader className="px-6 pt-6 pb-0">
            <DialogTitle className="text-lg font-bold">Add University</DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground">
              Fill in the university details below. Fields marked with * are required.
            </DialogDescription>
          </DialogHeader>

          <div className="px-6 py-5 space-y-6">
            {/* Basic Info */}
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Basic Information</p>
              <Separator />
            </div>

            <div className="grid gap-4">
              <div className="grid gap-1.5">
                <Label htmlFor="uni-name" className="text-sm font-medium">
                  University Name <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="uni-name"
                  placeholder="e.g. Harvard University"
                  value={form.name}
                  onChange={(e) => setFormField("name", e.target.value)}
                  className="h-10"
                />
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="uni-website" className="text-sm font-medium">Website URL</Label>
                <Input
                  id="uni-website"
                  placeholder="https://university.edu"
                  value={form.website}
                  onChange={(e) => setFormField("website", e.target.value)}
                  className="h-10"
                />
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="uni-desc" className="text-sm font-medium">Description</Label>
                <Textarea
                  id="uni-desc"
                  placeholder="Brief description of the university..."
                  value={form.description}
                  onChange={(e) => setFormField("description", e.target.value)}
                  className="resize-none"
                  rows={3}
                />
              </div>
            </div>

            {/* Ranking */}
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Ranking (Optional)</p>
              <Separator />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="grid gap-1.5">
                <Label className="text-sm font-medium">Ranking Type</Label>
                <Select
                  value={form.rankingType}
                  onValueChange={(v) => setFormField("rankingType", v as RankingType)}
                >
                  <SelectTrigger className="h-10">
                    <Award className="w-3.5 h-3.5 text-muted-foreground mr-1" />
                    <SelectValue placeholder="Select ranking type" />
                  </SelectTrigger>
                  <SelectContent>
                    {RANKING_TYPES.map((rt) => (
                      <SelectItem key={rt} value={rt}>
                        <div className="flex items-center gap-2">
                          <span className={`w-2 h-2 rounded-full ${rt === "QS Ranking" ? "bg-primary" : rt === "US News" ? "bg-accent" : rt === "THE Ranking" ? "bg-success" : "bg-warning"}`} />
                          {rt}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-[11px] text-muted-foreground">Leave blank if not ranked</p>
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="uni-rank" className="text-sm font-medium">Rank Number</Label>
                <Input
                  id="uni-rank"
                  type="number"
                  min={1}
                  placeholder="e.g. 50"
                  value={form.rankNo}
                  onChange={(e) => setFormField("rankNo", e.target.value)}
                  disabled={!form.rankingType}
                  className="h-10 disabled:opacity-50"
                />
                {!form.rankingType && (
                  <p className="text-[11px] text-muted-foreground">Select a ranking type first</p>
                )}
              </div>
            </div>

            {/* Location — cascading */}
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Location</p>
              <Separator />
            </div>

            <div className="grid gap-4">
              <div className="grid gap-1.5">
                <Label className="text-sm font-medium">Country <span className="text-destructive">*</span></Label>
                <SearchableSelect
                  value={form.country}
                  onChange={(v) => setFormField("country", v)}
                  options={locationCountries.map((c) => ({ label: c.name, value: c.name }))}
                  placeholder="Select country"
                  searchPlaceholder="Search country..."
                  emptyText="No country found."
                  icon={<Globe className="h-3.5 w-3.5" />}
                />
              </div>

              <div className="grid gap-1.5">
                <Label className="text-sm font-medium">State / Province <span className="text-destructive">*</span></Label>
                <SearchableSelect
                  value={
                    locationStates.length === 0 && form.country
                      ? (form.state || form.country)
                      : form.state
                  }
                  onChange={(v) => setFormField("state", v)}
                  options={
                    locationStates.length === 0 && form.country
                      ? [{ label: form.country, value: form.country }]
                      : locationStates.map((s) => ({ label: s.name, value: s.name }))
                  }
                  placeholder={
                    !form.country
                      ? "Select country first"
                      : locationStates.length === 0
                        ? "No provinces - country level"
                        : "Select state"
                  }
                  searchPlaceholder="Search state/province..."
                  emptyText="No state found."
                  disabled={!form.country || locationStates.length === 0}
                  icon={<MapPin className="h-3.5 w-3.5" />}
                />
                {!form.country && (
                  <p className="text-[11px] text-muted-foreground flex items-center gap-1">
                    <ChevronDown className="w-3 h-3" />Choose a country to load states
                  </p>
                )}
                {form.country && locationStates.length === 0 && (
                  <p className="text-[11px] text-muted-foreground">
                    This country has no province list in the dataset. Choose a city below; state is stored as the country.
                  </p>
                )}
              </div>

              <div className="grid gap-1.5">
                <Label className="text-sm font-medium">City <span className="text-destructive">*</span></Label>
                <SearchableSelect
                  value={form.city}
                  onChange={(v) => setFormField("city", v)}
                  options={locationCities.map((c) => ({ label: c.name, value: c.name }))}
                  placeholder={!form.country ? "Select country first" : "Select city"}
                  searchPlaceholder="Search city..."
                  emptyText="No city found."
                  disabled={
                    !form.country
                    || locationCities.length === 0
                  }
                  icon={<MapPin className="h-3.5 w-3.5" />}
                />
                {form.country && locationStates.length > 0 && !form.state && (
                  <p className="text-[11px] text-muted-foreground">
                    State is optional. You can select city directly, or choose state to narrow city list.
                  </p>
                )}
              </div>

              {form.country && form.city && (locationStates.length === 0 || form.state) && (
                <div className="flex items-center gap-2 text-xs text-muted-foreground bg-muted/40 border border-border rounded-lg px-3 py-2.5">
                  <MapPin className="w-3.5 h-3.5 text-primary shrink-0" />
                  <span><span className="font-medium text-foreground">{form.city}</span>, {form.state}, {form.country}</span>
                </div>
              )}
            </div>

            {/* Logo */}
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Logo</p>
              <Separator />
            </div>

            <div className="space-y-2">
              <input
                ref={logoInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => void handleLogoSelect(e, "add")}
              />
              {form.logo ? (
                <div className="relative inline-flex items-start gap-3 rounded-xl border border-border p-3 bg-muted/20">
                  <img src={form.logo} alt="Logo preview" className="h-16 w-16 rounded-lg object-contain border border-border bg-background" />
                  <div className="flex flex-col gap-2">
                    <Button type="button" variant="outline" size="sm" onClick={() => logoInputRef.current?.click()} disabled={isUploadingLogo}>
                      Replace logo
                    </Button>
                    <Button type="button" variant="ghost" size="sm" className="text-destructive" onClick={() => setFormField("logo", "")}>
                      Remove
                    </Button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => logoInputRef.current?.click()}
                  disabled={isUploadingLogo}
                  className="w-full border-2 border-dashed border-border rounded-xl p-8 text-center cursor-pointer hover:bg-muted/30 transition-colors group disabled:opacity-50"
                >
                  <div className="flex flex-col items-center gap-2">
                    <div className="w-10 h-10 rounded-lg bg-muted flex items-center justify-center group-hover:bg-primary/10 transition-colors">
                      <Plus className="w-5 h-5 text-muted-foreground group-hover:text-primary transition-colors" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-foreground">
                        {isUploadingLogo ? "Uploading…" : "Click to upload logo"}
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5">JPEG, PNG, WebP </p>
                    </div>
                  </div>
                </button>
              )}
            </div>

            {/* Cover Images */}
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Cover Images</p>
              <Separator />
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm text-muted-foreground">
                  Upload up to 6 cover images. Use the star on an image to set the listing thumbnail.
                </p>
                <span className="text-xs text-muted-foreground shrink-0">{form.coverImages.length}/6</span>
              </div>
              {isUploading && <p className="text-xs text-muted-foreground">Uploading images...</p>}

              {/* Preview grid */}
              {form.coverImages.length > 0 && (
                <div className="grid grid-cols-3 gap-2">
                  {form.coverImages.map((img, i) => (
                    <div key={img} className="relative aspect-video rounded-lg overflow-hidden border border-border group">
                      <img src={img} alt={`Cover ${i + 1}`} className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => toggleAddThumbnail(img)}
                        className={`absolute bottom-1.5 left-1.5 rounded-md p-1 shadow-sm transition-colors ${
                          form.thumbnailUrl === img
                            ? "bg-amber-500/90 text-white"
                            : "bg-black/50 text-white/90 hover:bg-black/70"
                        }`}
                        title={form.thumbnailUrl === img ? "Thumbnail (click to clear)" : "Set as thumbnail"}
                      >
                        <Star className={`h-4 w-4 ${form.thumbnailUrl === img ? "fill-current" : ""}`} />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeCoverImage(i)}
                        className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/60 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-destructive"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {form.coverImages.length < 6 && (
                <>
                  <input
                    ref={coverInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={handleCoverImageSelect}
                  />
                  <button
                    type="button"
                    onClick={() => coverInputRef.current?.click()}
                    className="w-full border-2 border-dashed border-border rounded-xl p-5 text-center cursor-pointer hover:bg-muted/30 transition-colors group"
                  >
                    <div className="flex flex-col items-center gap-2">
                      <div className="w-9 h-9 rounded-lg bg-muted flex items-center justify-center group-hover:bg-primary/10 transition-colors">
                        <ImagePlus className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-foreground">Click to upload cover images</p>
                        <p className="text-xs text-muted-foreground mt-0.5">PNG, JPG up to 5MB each &middot; Max 6 images</p>
                      </div>
                    </div>
                  </button>
                </>
              )}
            </div>

            {/* Status */}
            <div className="flex items-center justify-between p-4 bg-muted/30 rounded-xl border border-border">
              <div className="space-y-0.5">
                <Label className="text-sm font-medium">Active Status</Label>
                <p className="text-xs text-muted-foreground">University will be visible on the platform</p>
              </div>
              <Switch checked={form.status} onCheckedChange={(v) => setFormField("status", v)} />
            </div>
          </div>

          <DialogFooter className="px-6 py-4 border-t border-border bg-muted/10">
            <Button variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button
              onClick={handleAdd}
              disabled={
                isUploading
                || isUploadingLogo
                || !form.name
                || !form.country
                || !form.city
              }
              className="gap-1.5"
            >
              <Plus className="w-4 h-4" /> Add University
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* =================== DELETE CONFIRMATION =================== */}
      <Dialog open={deleteId !== null} onOpenChange={() => setDeleteId(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-destructive/10 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5 text-destructive" />
              </div>
              <div>
                <DialogTitle>Delete University</DialogTitle>
                <DialogDescription className="text-sm text-muted-foreground mt-0.5">This action cannot be undone.</DialogDescription>
              </div>
            </div>
          </DialogHeader>
          <p className="text-sm text-muted-foreground px-1 pb-2">
            Are you sure you want to permanently delete{" "}
            <span className="font-semibold text-foreground">{universities.find((u) => u.id === deleteId)?.name}</span>? All associated data will be removed.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteId(null)}>Cancel</Button>
            <Button variant="destructive" onClick={handleDelete} className="gap-1.5">
              <Trash2 className="w-4 h-4" /> Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* =================== EDIT UNIVERSITY =================== */}
      <Dialog open={editTarget !== null} onOpenChange={() => setEditTarget(null)}>
        <DialogContent className="max-w-2xl max-h-[92vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit University</DialogTitle>
            <DialogDescription>Editing: {editTarget?.name}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid gap-1.5">
              <Label>University Name</Label>
              <Input value={editForm.name} onChange={(e) => setEditFormField("name", e.target.value)} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label>Country</Label>
                <SearchableSelect
                  value={editForm.country}
                  onChange={(v) => setEditFormField("country", v)}
                  options={locationCountries.map((c) => ({ label: c.name, value: c.name }))}
                  placeholder="Select country"
                  searchPlaceholder="Search country..."
                  emptyText="No country found."
                  icon={<Globe className="h-3.5 w-3.5" />}
                />
              </div>
              <div className="grid gap-1.5">
                <Label>State</Label>
                <SearchableSelect
                  value={
                    editLocationStates.length === 0 && editForm.country
                      ? (editForm.state || editForm.country)
                      : editForm.state
                  }
                  onChange={(v) => setEditFormField("state", v)}
                  options={
                    editLocationStates.length === 0 && editForm.country
                      ? [{ label: editForm.country, value: editForm.country }]
                      : editLocationStates.map((s) => ({ label: s.name, value: s.name }))
                  }
                  placeholder={
                    !editForm.country
                      ? "Select country first"
                      : editLocationStates.length === 0
                        ? "No provinces - country level"
                        : "Select state"
                  }
                  searchPlaceholder="Search state/province..."
                  emptyText="No state found."
                  disabled={!editForm.country || editLocationStates.length === 0}
                  icon={<MapPin className="h-3.5 w-3.5" />}
                />
                {editForm.country && editLocationStates.length === 0 && (
                  <p className="text-[11px] text-muted-foreground">
                    No province list for this country; state saves as the country name.
                  </p>
                )}
              </div>
            </div>
            <div className="grid gap-1.5">
              <Label>City</Label>
              <SearchableSelect
                value={editForm.city}
                onChange={(v) => setEditFormField("city", v)}
                options={editLocationCities.map((c) => ({ label: c.name, value: c.name }))}
                placeholder={!editForm.country ? "Select country first" : "Select city"}
                searchPlaceholder="Search city..."
                emptyText="No city found."
                disabled={
                  !editForm.country
                  || editLocationCities.length === 0
                }
                icon={<MapPin className="h-3.5 w-3.5" />}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label>Ranking Type</Label>
                <Select value={editForm.rankingType} onValueChange={(v) => setEditFormField("rankingType", v as RankingType)}>
                  <SelectTrigger><SelectValue placeholder="None" /></SelectTrigger>
                  <SelectContent>
                    {RANKING_TYPES.map((rt) => <SelectItem key={rt} value={rt}>{rt}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1.5">
                <Label>Rank Number</Label>
                <Input type="number" value={editForm.rankNo} onChange={(e) => setEditFormField("rankNo", e.target.value)} />
              </div>
            </div>
            <div className="grid gap-1.5">
              <Label>Website</Label>
              <Input value={editForm.website} onChange={(e) => setEditFormField("website", e.target.value)} />
            </div>
            <div className="grid gap-1.5">
              <Label>Description</Label>
              <Textarea rows={3} value={editForm.description} onChange={(e) => setEditFormField("description", e.target.value)} />
            </div>
            <div className="grid gap-2">
              <Label>Logo</Label>
              <input
                ref={editLogoInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => void handleLogoSelect(e, "edit")}
              />
              {editForm.logo ? (
                <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border p-2">
                  <img src={editForm.logo} alt="" className="h-14 w-14 rounded-md object-contain border bg-muted/30" />
                  <Button type="button" variant="outline" size="sm" onClick={() => editLogoInputRef.current?.click()} disabled={isUploadingLogo}>
                    Replace
                  </Button>
                  <Button type="button" variant="ghost" size="sm" className="text-destructive" onClick={() => setEditFormField("logo", "")}>
                    Remove
                  </Button>
                </div>
              ) : (
                <Button type="button" variant="outline" size="sm" className="w-fit" onClick={() => editLogoInputRef.current?.click()} disabled={isUploadingLogo}>
                  {isUploadingLogo ? "Uploading…" : "Upload logo"}
                </Button>
              )}
            </div>

            <div className="space-y-2">
              <Label>Cover images</Label>
              <p className="text-xs text-muted-foreground">
                Up to 6 images. Star one to use as the listing thumbnail.
              </p>
              {isUploadingEditCover && <p className="text-xs text-muted-foreground">Uploading…</p>}
              {editForm.coverImages.length > 0 && (
                <div className="grid grid-cols-3 gap-2">
                  {editForm.coverImages.map((img, i) => (
                    <div key={img} className="relative aspect-video rounded-lg overflow-hidden border border-border group">
                      <img src={img} alt="" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => toggleEditThumbnail(img)}
                        className={`absolute bottom-1.5 left-1.5 rounded-md p-1 shadow-sm transition-colors ${
                          editForm.thumbnailUrl === img
                            ? "bg-amber-500/90 text-white"
                            : "bg-black/50 text-white/90 hover:bg-black/70"
                        }`}
                        title={editForm.thumbnailUrl === img ? "Thumbnail (click to clear)" : "Set as thumbnail"}
                      >
                        <Star className={`h-4 w-4 ${editForm.thumbnailUrl === img ? "fill-current" : ""}`} />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeEditCoverImage(i)}
                        className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/60 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-destructive"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              {editForm.coverImages.length < 6 && (
                <>
                  <input
                    ref={editCoverInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={handleEditCoverImageSelect}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="gap-1.5"
                    disabled={isUploadingEditCover}
                    onClick={() => editCoverInputRef.current?.click()}
                  >
                    <ImagePlus className="h-4 w-4" />
                    Add cover images
                  </Button>
                </>
              )}
            </div>

            <div className="flex items-center justify-between rounded-lg border border-border px-3 py-2">
              <Label>Active Status</Label>
              <Switch checked={editForm.status} onCheckedChange={(v) => setEditFormField("status", v)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditTarget(null)}>Close</Button>
            <Button
              onClick={handleEditSave}
              disabled={
                isSaving
                || isUploadingLogo
                || isUploadingEditCover
                || !editForm.name
                || !editForm.country
                || !editForm.city
              }
            >
              {isSaving ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  )
}
