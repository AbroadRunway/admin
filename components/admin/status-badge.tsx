import { cn } from "@/lib/utils"

interface StatusBadgeProps {
  status: string
  className?: string
}

const statusMap: Record<string, { label: string; className: string }> = {
  active: { label: "Active", className: "bg-success/15 text-success" },
  inactive: { label: "Inactive", className: "bg-muted text-muted-foreground" },
  open: { label: "Open", className: "bg-destructive/15 text-destructive" },
  "in-progress": { label: "In Progress", className: "bg-warning/15 text-warning-foreground" },
  in_progress: { label: "In Progress", className: "bg-warning/15 text-warning-foreground" },
  resolved: { label: "Resolved", className: "bg-success/15 text-success" },
  closed: { label: "Closed", className: "bg-muted text-muted-foreground" },
  scheduled: { label: "Scheduled", className: "bg-primary/15 text-primary" },
  /** Admin appointments API uses `UPCOMING` */
  upcoming: { label: "Scheduled", className: "bg-primary/15 text-primary" },
  completed: { label: "Completed", className: "bg-success/15 text-success" },
  cancelled: { label: "Cancelled", className: "bg-destructive/15 text-destructive" },
  no_show: { label: "No Show", className: "bg-warning/15 text-warning-foreground" },
  pending: { label: "Pending", className: "bg-warning/15 text-warning-foreground" },
  full: { label: "Full", className: "bg-muted text-muted-foreground" },
  partial: { label: "Partial", className: "bg-primary/15 text-primary" },
  none: { label: "None", className: "bg-muted text-muted-foreground" },
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const config = statusMap[status.toLowerCase()] ?? { label: status, className: "bg-muted text-muted-foreground" }
  return (
    <span className={cn("inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium", config.className, className)}>
      {config.label}
    </span>
  )
}
