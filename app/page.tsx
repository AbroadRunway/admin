"use client"

import { useCallback, useEffect, useState } from "react"
import { AdminLayout } from "@/components/admin/admin-layout"
import { FloatingFeedback } from "@/components/admin/floating-feedback"
import { StatCard } from "@/components/admin/stat-card"
import {
  Users, GraduationCap, BookOpen, CalendarDays, TicketCheck,
  TrendingUp, TrendingDown, Loader2,
} from "lucide-react"
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Legend,
} from "recharts"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { adminModulesApi } from "@/lib/api/modules"
import { ApiError } from "@/lib/api/client"
import { useAuth } from "@/lib/auth/auth-context"
import type { AdminDashboardData } from "@/lib/types/admin-api"
import { cn } from "@/lib/utils"

function formatCount(n: number): string {
  return new Intl.NumberFormat("en-US").format(n)
}

function formatYoY(percent: number | null): string | null {
  if (percent === null) return null
  const rounded = Math.round(percent * 10) / 10
  const sign = rounded > 0 ? "+" : ""
  return `${sign}${rounded}% YoY`
}

export default function DashboardPage() {
  const { user } = useAuth()
  const [data, setData] = useState<AdminDashboardData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  const load = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const d = await adminModulesApi.getDashboard()
      setData(d)
    } catch (e) {
      setData(null)
      setError(e instanceof ApiError ? e.message : "Failed to load dashboard")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const displayName = user?.name?.trim() || "Admin"
  const summary = data?.summary
  const changes = data?.changes
  const userChart = data?.charts.userRegistrationsByMonth ?? []
  const apptChart = data?.charts.appointmentsByMonth ?? []
  const yoy = data?.charts.userRegistrationYearOverYearPercent ?? null
  const yoyLabel = formatYoY(yoy)
  const yoyPositive = yoy !== null && yoy >= 0

  return (
    <AdminLayout breadcrumbs={[{ label: "Dashboard" }]}>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Dashboard</h1>
            <p className="text-sm text-muted-foreground mt-1">
              Welcome back, {displayName}. Here&apos;s what&apos;s happening.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void load()}
            disabled={loading}
            className="text-sm text-primary hover:underline disabled:opacity-50 self-start sm:self-auto"
          >
            Refresh
          </button>
        </div>

        <FloatingFeedback error={error} onDismissError={() => setError("")} />

        {/* Stat cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-3 sm:gap-4">
          {loading && !summary ? (
            <div className="col-span-full flex items-center justify-center py-12 text-muted-foreground gap-2">
              <Loader2 className="w-5 h-5 animate-spin" />
              Loading dashboard…
            </div>
          ) : (
            <>
              <StatCard
                title="Total Users"
                value={formatCount(summary?.totalUsers ?? 0)}
                change={changes?.totalUsersPercent ?? null}
                icon={Users}
                iconColor="text-primary"
                iconBg="bg-primary/10"
              />
              <StatCard
                title="Universities"
                value={formatCount(summary?.totalUniversities ?? 0)}
                change={changes?.totalUniversitiesPercent ?? null}
                icon={GraduationCap}
                iconColor="text-accent"
                iconBg="bg-accent/10"
              />
              <StatCard
                title="Total Courses"
                value={formatCount(summary?.totalCourses ?? 0)}
                change={changes?.totalCoursesPercent ?? null}
                icon={BookOpen}
                iconColor="text-success"
                iconBg="bg-success/10"
              />
              <StatCard
                title="Upcoming Appointments"
                value={formatCount(summary?.upcomingAppointments ?? 0)}
                change={changes?.upcomingAppointmentsPercent ?? null}
                icon={CalendarDays}
                iconColor="text-warning-foreground"
                iconBg="bg-warning/10"
              />
              <StatCard
                title="Open Tickets"
                value={formatCount(summary?.openTickets ?? 0)}
                change={changes?.openTicketsPercent ?? null}
                icon={TicketCheck}
                iconColor="text-destructive"
                iconBg="bg-destructive/10"
              />
            </>
          )}
        </div>

        {/* Charts row */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 sm:gap-4">
          <Card className="lg:col-span-2">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <CardTitle className="text-base font-semibold">New User Registrations</CardTitle>
                  <CardDescription className="text-xs mt-0.5">Last 12 calendar months</CardDescription>
                </div>
                {yoyLabel ? (
                  <div
                    className={cn(
                      "flex items-center gap-1.5 text-xs px-2 py-1 rounded-full",
                      yoyPositive ? "text-success bg-success/10" : "text-destructive bg-destructive/10"
                    )}
                  >
                    {yoyPositive ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
                    {yoyLabel}
                  </div>
                ) : (
                  <div className="text-xs text-muted-foreground bg-muted/50 px-2 py-1 rounded-full">
                    YoY — no prior data
                  </div>
                )}
              </div>
            </CardHeader>
            <CardContent>
              {loading && userChart.length === 0 ? (
                <div className="h-[220px] grid place-items-center text-muted-foreground">
                  <Loader2 className="w-6 h-6 animate-spin" />
                </div>
              ) : (
                <ResponsiveContainer width="100%" height={220}>
                  <AreaChart data={userChart}>
                    <defs>
                      <linearGradient id="userGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="var(--color-chart-1)" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="var(--color-chart-1)" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
                    <XAxis dataKey="month" tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }} axisLine={false} tickLine={false} allowDecimals={false} />
                    <Tooltip
                      contentStyle={{
                        background: "var(--color-card)",
                        border: "1px solid var(--color-border)",
                        borderRadius: "8px",
                        fontSize: 12,
                      }}
                    />
                    <Area type="monotone" dataKey="users" stroke="var(--color-chart-1)" strokeWidth={2} fill="url(#userGradient)" />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-semibold">Appointments</CardTitle>
              <CardDescription className="text-xs mt-0.5">Last 7 months by scheduled date</CardDescription>
            </CardHeader>
            <CardContent>
              {loading && apptChart.length === 0 ? (
                <div className="h-[220px] grid place-items-center text-muted-foreground">
                  <Loader2 className="w-6 h-6 animate-spin" />
                </div>
              ) : (
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={apptChart} barSize={8}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
                    <XAxis dataKey="month" tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }} axisLine={false} tickLine={false} allowDecimals={false} />
                    <Tooltip
                      contentStyle={{
                        background: "var(--color-card)",
                        border: "1px solid var(--color-border)",
                        borderRadius: "8px",
                        fontSize: 12,
                      }}
                    />
                    <Legend iconSize={8} wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="scheduled" fill="var(--color-chart-1)" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="completed" fill="var(--color-chart-3)" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="cancelled" fill="var(--color-chart-5)" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </AdminLayout>
  )
}
