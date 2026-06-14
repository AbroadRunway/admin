"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { PlaneTakeoff, ArrowRight, GraduationCap, Globe, Users } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { authApi } from "@/lib/api/auth"
import { ApiError } from "@/lib/api/client"
import { useAuth } from "@/lib/auth/auth-context"

const stats = [
  { icon: GraduationCap, label: "Universities", value: "318+" },
  { icon: Globe, label: "Countries", value: "45+" },
  { icon: Users, label: "Students Helped", value: "4,800+" },
]

export default function LoginPage() {
  const router = useRouter()
  const { isReady, isAuthenticated, user, setSession } = useAuth()
  const [phone, setPhone] = useState("")
  const [otp, setOtp] = useState("")
  const [otpRequested, setOtpRequested] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    if (!isReady) return
    if (isAuthenticated && user?.role === "ADMIN") {
      router.replace("/")
    }
  }, [isAuthenticated, isReady, router, user?.role])

  const normalizePhone = (value: string) => value.trim().replace(/\s+/g, "")

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    setLoading(true)

    try {
      const otpFromResponse = await authApi.sendOtp(normalizePhone(phone))
      setOtpRequested(true)
      if (typeof otpFromResponse === "string" && otpFromResponse.length > 0) {
        setOtp(otpFromResponse)
      }
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "Failed to send OTP"
      setError(message)
    } finally {
      setLoading(false)
    }
  }

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    setLoading(true)

    try {
      const result = await authApi.verifyOtp(normalizePhone(phone), otp)
      if (result.user.role !== "ADMIN") {
        setError("You do not have admin access.")
        return
      }

      setSession(result.accessToken, result.refreshToken, result.user)
      router.replace("/")
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "OTP verification failed"
      setError(message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex font-sans">
      {/* Left panel — brand */}
      <div className="hidden lg:flex lg:w-[52%] relative flex-col justify-between p-12 overflow-hidden bg-sidebar">
        {/* Subtle grid pattern */}
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-[0.04]"
          style={{
            backgroundImage: `linear-gradient(var(--color-sidebar-foreground) 1px, transparent 1px),
              linear-gradient(90deg, var(--color-sidebar-foreground) 1px, transparent 1px)`,
            backgroundSize: "48px 48px",
          }}
        />
        {/* Teal glow blob */}
        <div
          aria-hidden="true"
          className="absolute -bottom-40 -right-40 w-[480px] h-[480px] rounded-full opacity-10"
          style={{ background: "radial-gradient(circle, oklch(0.6 0.18 200), transparent 70%)" }}
        />

        {/* Logo */}
        <div className="relative flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-sidebar-primary flex items-center justify-center">
            <PlaneTakeoff className="w-5 h-5 text-sidebar-primary-foreground" />
          </div>
          <div>
            <span className="font-bold text-lg text-sidebar-foreground tracking-tight">AbroadRunway</span>
            <p className="text-[10px] uppercase tracking-widest text-sidebar-foreground/40 -mt-0.5">Admin Portal</p>
          </div>
        </div>

        {/* Hero copy */}
        <div className="relative space-y-6">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 bg-sidebar-accent text-sidebar-primary text-xs font-semibold px-3 py-1.5 rounded-full border border-sidebar-border">
              <span className="w-1.5 h-1.5 rounded-full bg-sidebar-primary animate-pulse" />
              Trusted by consultants worldwide
            </div>
            <h1 className="text-4xl font-bold text-sidebar-foreground leading-tight text-balance">
              Manage your study abroad pipeline — all in one place.
            </h1>
            <p className="text-sidebar-foreground/60 text-base leading-relaxed max-w-sm">
              Universities, courses, students, appointments and support — streamlined for your team.
            </p>
          </div>

          {/* Stats row */}
          <div className="grid grid-cols-3 gap-4 pt-2">
            {stats.map(({ icon: Icon, label, value }) => (
              <div key={label} className="bg-sidebar-accent border border-sidebar-border rounded-xl p-4 space-y-2">
                <Icon className="w-5 h-5 text-sidebar-primary" />
                <p className="text-xl font-bold text-sidebar-foreground">{value}</p>
                <p className="text-xs text-sidebar-foreground/50">{label}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Footer note */}
        <p className="relative text-xs text-sidebar-foreground/30">
          &copy; {new Date().getFullYear()} AbroadRunway. All rights reserved.
        </p>
      </div>

      {/* Right panel — form */}
      <div className="flex-1 flex flex-col items-center justify-center px-6 py-12 bg-background">
        {/* Mobile logo */}
        <div className="lg:hidden flex items-center gap-2.5 mb-10">
          <div className="w-9 h-9 rounded-xl bg-primary flex items-center justify-center">
            <PlaneTakeoff className="w-4.5 h-4.5 text-primary-foreground" />
          </div>
          <span className="font-bold text-foreground text-lg tracking-tight">AbroadRunway</span>
        </div>

        <div className="w-full max-w-sm space-y-8">
          {/* Heading */}
          <div className="space-y-1.5">
            <h2 className="text-2xl font-bold text-foreground">Welcome back</h2>
            <p className="text-sm text-muted-foreground">Sign in to access the admin panel</p>
          </div>

          {/* Form */}
          <form onSubmit={otpRequested ? handleVerifyOtp : handleSendOtp} className="space-y-5">
            <div className="space-y-1.5">
              <Label htmlFor="phone" className="text-sm font-medium text-foreground">
                Phone number
              </Label>
              <Input
                id="phone"
                type="tel"
                placeholder="9876543210"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
                autoComplete="tel"
                className="h-11 bg-card border-border focus-visible:ring-primary/40"
              />
            </div>

            {otpRequested && (
              <div className="space-y-1.5">
                <Label htmlFor="otp" className="text-sm font-medium text-foreground">
                  OTP
                </Label>
                <Input
                  id="otp"
                  type="text"
                  placeholder="6-digit code"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  required
                  autoComplete="one-time-code"
                  className="h-11 bg-card border-border focus-visible:ring-primary/40"
                />
              </div>
            )}

            {/* Error */}
            {error && (
              <div className="rounded-lg bg-destructive/10 border border-destructive/20 px-3 py-2.5 text-xs text-destructive leading-relaxed">
                {error}
              </div>
            )}

            <div className="rounded-lg bg-muted border border-border px-3 py-2.5 text-xs text-muted-foreground leading-relaxed">
              Only <span className="font-semibold">ADMIN</span> can sign in here.
            </div>

            <Button
              type="submit"
              disabled={loading}
              className="w-full h-11 gap-2 font-semibold text-sm"
            >
              {loading ? (
                <span className="flex items-center gap-2">
                  <span className="w-4 h-4 border-2 border-primary-foreground/40 border-t-primary-foreground rounded-full animate-spin" />
                  {otpRequested ? "Verifying..." : "Sending OTP..."}
                </span>
              ) : (
                <>
                  {otpRequested ? "Verify OTP" : "Send OTP"}
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </Button>

            {otpRequested && (
              <Button
                type="button"
                variant="ghost"
                className="w-full h-10"
                onClick={() => {
                  setOtpRequested(false)
                  setOtp("")
                  setError("")
                }}
              >
                Edit phone number
              </Button>
            )}
          </form>

          <p className="text-center text-xs text-muted-foreground">
            Protected area. Unauthorized access is prohibited.
          </p>
        </div>
      </div>
    </div>
  )
}
