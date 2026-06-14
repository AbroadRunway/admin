"use client"

import { useState } from "react"
import { AdminLayout } from "@/components/admin/admin-layout"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { User, Bell, Shield, Palette, Globe2, Mail } from "lucide-react"

export default function SettingsPage() {
  const [emailNotifs, setEmailNotifs] = useState(true)
  const [newUserNotifs, setNewUserNotifs] = useState(true)
  const [ticketNotifs, setTicketNotifs] = useState(true)
  const [appointmentNotifs, setAppointmentNotifs] = useState(true)
  const [twoFactor, setTwoFactor] = useState(false)

  return (
    <AdminLayout breadcrumbs={[{ label: "Dashboard", href: "/" }, { label: "Settings" }]}>
      <div className="max-w-3xl space-y-5">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Settings</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Manage your account and platform preferences</p>
        </div>

        <Tabs defaultValue="profile">
          <TabsList className="mb-4 w-full sm:w-auto flex overflow-x-auto">
            <TabsTrigger value="profile" className="gap-1.5 flex-shrink-0"><User className="w-3.5 h-3.5" />Profile</TabsTrigger>
            <TabsTrigger value="notifications" className="gap-1.5 flex-shrink-0"><Bell className="w-3.5 h-3.5" />Notifications</TabsTrigger>
            <TabsTrigger value="security" className="gap-1.5 flex-shrink-0"><Shield className="w-3.5 h-3.5" />Security</TabsTrigger>
            <TabsTrigger value="platform" className="gap-1.5 flex-shrink-0"><Globe2 className="w-3.5 h-3.5" />Platform</TabsTrigger>
          </TabsList>

          {/* Profile Tab */}
          <TabsContent value="profile">
            <div className="bg-card border border-border rounded-xl p-6 space-y-6">
              {/* Avatar */}
              <div className="flex items-center gap-5">
                <Avatar className="w-16 h-16">
                  <AvatarFallback className="bg-primary/10 text-primary text-xl font-bold">SA</AvatarFallback>
                </Avatar>
                <div>
                  <Button variant="outline" size="sm">Change Photo</Button>
                  <p className="text-xs text-muted-foreground mt-1.5">JPG, GIF or PNG. Max size of 2MB.</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="grid gap-1.5">
                  <Label>First Name</Label>
                  <Input defaultValue="Super" />
                </div>
                <div className="grid gap-1.5">
                  <Label>Last Name</Label>
                  <Input defaultValue="Admin" />
                </div>
              </div>
              <div className="grid gap-1.5">
                <Label>Email Address</Label>
                <Input defaultValue="admin@abroadrunway.com" type="email" />
              </div>
              <div className="grid gap-1.5">
                <Label>Phone Number</Label>
                <Input defaultValue="+1 555 000 0000" type="tel" />
              </div>
              <div className="grid gap-1.5">
                <Label>Bio</Label>
                <Textarea placeholder="Brief bio about yourself..." className="resize-none" rows={3} />
              </div>
              <div className="flex justify-end">
                <Button>Save Changes</Button>
              </div>
            </div>
          </TabsContent>

          {/* Notifications Tab */}
          <TabsContent value="notifications">
            <div className="bg-card border border-border rounded-xl p-6 space-y-5">
              <div>
                <h2 className="font-semibold text-foreground flex items-center gap-2"><Mail className="w-4 h-4 text-muted-foreground" />Email Notifications</h2>
                <p className="text-sm text-muted-foreground mt-0.5">Configure which events trigger email alerts</p>
              </div>
              <div className="space-y-4 divide-y divide-border">
                {[
                  { label: "Email Notifications", description: "Receive all admin notifications via email", value: emailNotifs, setter: setEmailNotifs },
                  { label: "New User Registrations", description: "Alert when a new user signs up", value: newUserNotifs, setter: setNewUserNotifs },
                  { label: "Support Ticket Updates", description: "Alert for new or updated support tickets", value: ticketNotifs, setter: setTicketNotifs },
                  { label: "Appointment Reminders", description: "Reminders before scheduled appointments", value: appointmentNotifs, setter: setAppointmentNotifs },
                ].map(({ label, description, value, setter }) => (
                  <div key={label} className="flex items-center justify-between py-4 first:pt-0">
                    <div>
                      <p className="text-sm font-medium text-foreground">{label}</p>
                      <p className="text-xs text-muted-foreground">{description}</p>
                    </div>
                    <Switch checked={value} onCheckedChange={setter} />
                  </div>
                ))}
              </div>
            </div>
          </TabsContent>

          {/* Security Tab */}
          <TabsContent value="security">
            <div className="space-y-4">
              <div className="bg-card border border-border rounded-xl p-6 space-y-4">
                <h2 className="font-semibold text-foreground">Change Password</h2>
                <div className="grid gap-1.5">
                  <Label>Current Password</Label>
                  <Input type="password" placeholder="••••••••" />
                </div>
                <div className="grid gap-1.5">
                  <Label>New Password</Label>
                  <Input type="password" placeholder="••••••••" />
                </div>
                <div className="grid gap-1.5">
                  <Label>Confirm New Password</Label>
                  <Input type="password" placeholder="••••••••" />
                </div>
                <div className="flex justify-end">
                  <Button>Update Password</Button>
                </div>
              </div>

              <div className="bg-card border border-border rounded-xl p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-foreground">Two-Factor Authentication</p>
                    <p className="text-xs text-muted-foreground mt-0.5">Add an extra layer of security to your account</p>
                  </div>
                  <Switch checked={twoFactor} onCheckedChange={setTwoFactor} />
                </div>
                {twoFactor && (
                  <div className="mt-4 p-3 bg-primary/5 border border-primary/20 rounded-lg">
                    <p className="text-sm text-foreground">Scan the QR code below with your authenticator app to set up 2FA.</p>
                    <div className="mt-3 w-24 h-24 bg-muted rounded-md flex items-center justify-center">
                      <span className="text-xs text-muted-foreground">QR Code</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </TabsContent>

          {/* Platform Tab */}
          <TabsContent value="platform">
            <div className="bg-card border border-border rounded-xl p-6 space-y-5">
              <h2 className="font-semibold text-foreground">Platform Settings</h2>
              <div className="grid gap-1.5">
                <Label>Platform Name</Label>
                <Input defaultValue="AbroadRunway" />
              </div>
              <div className="grid gap-1.5">
                <Label>Support Email</Label>
                <Input defaultValue="support@abroadrunway.com" type="email" />
              </div>
              <div className="grid gap-1.5">
                <Label>Default Currency</Label>
                <Select defaultValue="usd">
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="usd">USD – US Dollar</SelectItem>
                    <SelectItem value="eur">EUR – Euro</SelectItem>
                    <SelectItem value="gbp">GBP – British Pound</SelectItem>
                    <SelectItem value="aud">AUD – Australian Dollar</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1.5">
                <Label>Default Timezone</Label>
                <Select defaultValue="utc">
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="utc">UTC +0:00</SelectItem>
                    <SelectItem value="est">EST -5:00</SelectItem>
                    <SelectItem value="gmt">GMT +0:00</SelectItem>
                    <SelectItem value="ist">IST +5:30</SelectItem>
                    <SelectItem value="aest">AEST +10:00</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-border">
                <div>
                  <p className="text-sm font-medium text-foreground">Maintenance Mode</p>
                  <p className="text-xs text-muted-foreground">Temporarily disable the platform for users</p>
                </div>
                <Switch />
              </div>
              <div className="flex justify-end">
                <Button>Save Platform Settings</Button>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </AdminLayout>
  )
}
