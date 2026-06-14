"use client"

import Image from "next/image"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import {
  LayoutDashboard,
  GraduationCap,
  BookOpen,
  Tags,
  Globe,
  Users,
  CalendarDays,
  TicketCheck,
  Settings,
  ChevronRight,
  LogOut,
  X,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { useAuth } from "@/lib/auth/auth-context"
import { adminModulesApi } from "@/lib/api/modules"

type BadgeKey = "upcomingAppointments" | "openTickets"

const navItems: Array<{
  href: string
  label: string
  icon: typeof LayoutDashboard
  badgeKey?: BadgeKey
}> = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/universities", label: "Universities", icon: GraduationCap },
  { href: "/courses", label: "Courses", icon: BookOpen },
  { href: "/categories", label: "Categories", icon: Tags },
  { href: "/countries", label: "Countries", icon: Globe },
  { href: "/users", label: "Users", icon: Users },
  { href: "/appointments", label: "Appointments", icon: CalendarDays, badgeKey: "upcomingAppointments" },
  { href: "/support", label: "Support Tickets", icon: TicketCheck, badgeKey: "openTickets" },
  // { href: "/settings", label: "Settings", icon: Settings },
]

function formatBadge(n: number): string {
  if (n > 99) return "99+"
  return String(n)
}

interface SidebarProps {
  mobileOpen?: boolean
  onClose?: () => void
  currentPath?: string
}

export function Sidebar({ mobileOpen = false, onClose, currentPath = "/" }: SidebarProps) {
  const router = useRouter()
  const { user, logout, isAuthenticated } = useAuth()
  const [counts, setCounts] = useState<Record<BadgeKey, number>>({
    upcomingAppointments: 0,
    openTickets: 0,
  })

  useEffect(() => {
    if (!isAuthenticated) return
    let cancelled = false

    const load = async () => {
      try {
        const data = await adminModulesApi.getDashboard()
        if (cancelled) return
        setCounts({
          upcomingAppointments: data.summary.upcomingAppointments,
          openTickets: data.summary.openTickets,
        })
      } catch {
        // Sidebar badges are non-critical — silently ignore failures.
      }
    }

    void load()

    // Refresh when the tab regains focus, every 60s in the background,
    // and immediately when a page dispatches `admin:counts-refresh` after a mutation.
    const onRefresh = () => void load()
    const onFocus = () => void load()
    const onVisibility = () => {
      if (document.visibilityState === "visible") void load()
    }
    const interval = window.setInterval(() => void load(), 60_000)

    window.addEventListener("admin:counts-refresh", onRefresh)
    window.addEventListener("focus", onFocus)
    document.addEventListener("visibilitychange", onVisibility)

    return () => {
      cancelled = true
      window.clearInterval(interval)
      window.removeEventListener("admin:counts-refresh", onRefresh)
      window.removeEventListener("focus", onFocus)
      document.removeEventListener("visibilitychange", onVisibility)
    }
  }, [isAuthenticated, currentPath])

  const handleLogout = async () => {
    await logout()
    router.replace("/login")
  }

  const content = (
    <aside className="h-full w-64 flex flex-col bg-sidebar text-sidebar-foreground border-r border-sidebar-border">
      {/* Logo */}
      <div className="flex items-center justify-between px-5 py-5 border-b border-sidebar-border">
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-sidebar-primary shrink-0">
            <Image
              src="/Favicon-01.svg"
              alt="AbroadRunway logo"
              width={20}
              height={20}
              className="w-5 h-5"
              priority
            />
          </div>
          <div>
            <span className="font-bold text-[15px] text-sidebar-foreground tracking-tight">AbroadRunway</span>
            <p className="text-[10px] text-sidebar-foreground/50 uppercase tracking-widest">Admin Panel</p>
          </div>
        </div>
        {/* Close button — mobile only */}
        <button
          onClick={onClose}
          className="lg:hidden p-1.5 rounded-md text-sidebar-foreground/60 hover:text-sidebar-foreground hover:bg-sidebar-accent transition-colors"
          aria-label="Close menu"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5">
        <p className="text-[10px] font-semibold uppercase tracking-widest text-sidebar-foreground/40 px-3 mb-3">Main Menu</p>
        {navItems.map(({ href, label, icon: Icon, badgeKey }) => {
          const isActive = href === "/" ? currentPath === "/" : currentPath.startsWith(href)
          const badgeCount = badgeKey ? counts[badgeKey] : 0
          const showBadge = badgeCount > 0
          return (
            <Link
              key={href}
              href={href}
              onClick={onClose}
              className={cn(
                "flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-all group",
                isActive
                  ? "bg-sidebar-accent text-sidebar-primary"
                  : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
              )}
            >
              <Icon className={cn("w-4 h-4 shrink-0", isActive ? "text-sidebar-primary" : "group-hover:text-sidebar-accent-foreground")} />
              <span className="flex-1">{label}</span>
              {showBadge && (
                <span
                  className={cn(
                    "min-w-5 h-5 px-1.5 inline-flex items-center justify-center rounded-full text-[10px] font-semibold tabular-nums",
                    isActive
                      ? "bg-sidebar-primary text-sidebar-primary-foreground"
                      : "bg-sidebar-primary/15 text-sidebar-primary"
                  )}
                  aria-label={`${badgeCount} ${label.toLowerCase()}`}
                >
                  {formatBadge(badgeCount)}
                </span>
              )}
              {isActive && !showBadge && (
                <ChevronRight className="w-3.5 h-3.5 text-sidebar-primary opacity-70" />
              )}
            </Link>
          )
        })}
      </nav>

      {/* Footer */}
      <div className="px-4 py-4 border-t border-sidebar-border space-y-3">
        <div className="flex items-center gap-3 px-2">
          <div className="w-8 h-8 rounded-full bg-sidebar-primary flex items-center justify-center text-xs font-bold text-sidebar-primary-foreground shrink-0">
            SA
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-sidebar-foreground truncate">Super Admin</p>
            <p className="text-xs text-sidebar-foreground/50 truncate">{user?.phone || user?.email || "admin"}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="flex items-center gap-2.5 px-3 py-2 rounded-md text-xs font-medium text-sidebar-foreground/50 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground transition-all"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign out
        </button>
      </div>
    </aside>
  )

  return (
    <>
      {/* Desktop — always visible */}
      <div className="hidden lg:flex fixed left-0 top-0 h-full w-64 z-40">
        {content}
      </div>

      {/* Mobile — drawer overlay */}
      {mobileOpen && (
        <>
          <div
            className="lg:hidden fixed inset-0 z-40 bg-black/50 backdrop-blur-sm"
            onClick={onClose}
            aria-hidden="true"
          />
          <div className="lg:hidden fixed left-0 top-0 h-full z-50 w-64 shadow-2xl">
            {content}
          </div>
        </>
      )}
    </>
  )
}
