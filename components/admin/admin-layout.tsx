"use client"

import { useEffect, useState } from "react"
import { usePathname, useRouter } from "next/navigation"
import { Sidebar } from "@/components/admin/sidebar"
import { TopHeader } from "@/components/admin/top-header"
import { useAuth } from "@/lib/auth/auth-context"

interface AdminLayoutProps {
  children: React.ReactNode
  breadcrumbs?: { label: string; href?: string }[]
}

export function AdminLayout({ children, breadcrumbs = [] }: AdminLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const router = useRouter()
  const pathname = usePathname()
  const { isReady, isAuthenticated, user } = useAuth()

  useEffect(() => {
    if (!isReady) return
    if (!isAuthenticated) {
      router.replace("/login")
      return
    }
    if (user?.role !== "ADMIN") {
      router.replace("/login")
    }
  }, [isReady, isAuthenticated, router, user?.role])

  if (!isReady || !isAuthenticated || user?.role !== "ADMIN") {
    return (
      <div className="min-h-screen grid place-items-center bg-background">
        <div className="text-sm text-muted-foreground">Checking session...</div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background flex">
      <Sidebar mobileOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} currentPath={pathname} />
      {/* Content: offset by sidebar width on large screens only */}
      <div className="flex-1 flex flex-col lg:ml-64 min-w-0">
        <TopHeader breadcrumbs={breadcrumbs} onMenuClick={() => setSidebarOpen(true)} />
        <main className="flex-1 p-4 sm:p-6 overflow-auto">
          {children}
        </main>
      </div>
    </div>
  )
}
