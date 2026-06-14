"use client"

import { Search, Sun, Moon, ChevronRight, Menu } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

interface TopHeaderProps {
  breadcrumbs: { label: string; href?: string }[]
  onMenuClick: () => void
}

export function TopHeader({ breadcrumbs = [], onMenuClick }: TopHeaderProps) {
  const [dark, setDark] = useState(false)

  const toggleTheme = () => {
    setDark((d) => {
      document.documentElement.classList.toggle("dark", !d)
      return !d
    })
  }

  return (
    <header className="sticky top-0 z-30 flex items-center gap-3 px-4 sm:px-6 h-14 sm:h-16 border-b border-border bg-card/80 backdrop-blur-sm">
      {/* Hamburger — mobile only */}
      <Button
        variant="ghost"
        size="icon"
        className="lg:hidden w-9 h-9 flex-shrink-0"
        onClick={onMenuClick}
        aria-label="Open menu"
      >
        <Menu className="w-5 h-5" />
      </Button>

      {/* Breadcrumbs */}
      <nav className="flex items-center gap-1 text-sm text-muted-foreground flex-1 min-w-0">
        {breadcrumbs.map((crumb, i) => (
          <span key={i} className="flex items-center gap-1 min-w-0">
            {i > 0 && <ChevronRight className="w-3.5 h-3.5 text-muted-foreground/50 flex-shrink-0" />}
            <span className={cn(
              "hover:text-foreground transition-colors truncate",
              i === breadcrumbs.length - 1 ? "text-foreground font-semibold" : ""
            )}>
              {crumb.label}
            </span>
          </span>
        ))}
      </nav>

      {/* Search — hidden on small screens */}
      {/* <div className="relative hidden md:flex w-56 lg:w-64">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input placeholder="Search..." className="pl-9 h-9 text-sm bg-secondary border-0 focus-visible:ring-1" />
      </div> */}

      {/* Actions */}
      <div className="flex items-center gap-1 sm:gap-2 flex-shrink-0">
        <Button variant="ghost" size="icon" className="w-9 h-9" onClick={toggleTheme} aria-label="Toggle theme">
          {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </Button>
        <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center text-xs font-bold text-primary-foreground ml-1 flex-shrink-0">
          SA
        </div>
      </div>
    </header>
  )
}
