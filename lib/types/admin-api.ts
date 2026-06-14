export type PaginationMeta = {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
};

export type PaginatedResponse<T> = {
  items: T[];
  pagination: PaginationMeta;
};

export type UniversityRankingType = "QS Ranking" | "US News" | "THE Ranking" | "National Ranking";
export type EntityStatus = "active" | "inactive";

export type UniversityListItem = {
  id: string;
  name: string;
  country: string;
  countryCode: string;
  state: string | null;
  stateCode: string | null;
  city: string | null;
  rankingType: UniversityRankingType | null;
  rankNo: number | null;
  courses: number;
  status: EntityStatus;
  created: string;
  logo: string;
  website: string;
  description: string;
  coverImages: string[];
  /** Selected cover used as list/card thumbnail; null if unset */
  thumbnailUrl: string | null;
};

export type CourseIntake = "Fall" | "Spring" | "Summer" | "Winter";
export type ScholarshipType = "full" | "partial" | "none";

export type CourseListItem = {
  id: string;
  name: string;
  universityId: string;
  university: string;
  universityWebsite: string;
  category: string;
  degree: string;
  duration: string;
  fee: number;
  applicationFee: number;
  /** Total estimated first-year cost (USD), when set */
  firstYearFee: number | null;
  intake: CourseIntake[];
  scholarship: ScholarshipType;
  scholarshipAvailable: boolean;
  feeWaiver: boolean;
  status: EntityStatus;
  description: string;
  created: string;
};

/** Maps `CountryGuide` from API (admin list/detail) */
export type CountryListItem = {
  id: string;
  name: string;
  /** ISO country code (links universities) */
  code: string;
  flagImageUrl: string;
  heroImageUrl: string;
  status: EntityStatus;
  created: string;
  updated: string;
  sortOrder: number;
  universityCount: number;
  courseCount: number;
};

export type CountryGuideVisaStep = {
  step: number;
  title: string;
  description: string | null;
};

export type CountryGuideExpenseItem = {
  category: string;
  usdAmount: number;
};

export type CountryGuideIntakeSeason = {
  timeline: string | null;
  pros: string[];
  cons: string[];
};

export type CountryGuideIntakesDetail = {
  fall: CountryGuideIntakeSeason | null;
  winter: CountryGuideIntakeSeason | null;
  summer: CountryGuideIntakeSeason | null;
  spring: CountryGuideIntakeSeason | null;
};

export type CountryGuidePopularJob = {
  id: string;
  countryGuideJobId: string;
  title: string;
  avgSalary: number | null;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
};

export type CountryGuideJob = {
  id: string;
  countryGuideId: string;
  category: string;
  avgSalary: number | null;
  description: string | null;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  popularJobs: CountryGuidePopularJob[];
};

export type CountryGuideScholarship = {
  id: string;
  countryGuideId: string;
  provider: string;
  name: string;
  amount: number | null;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
};

export type CountryGuideDetail = CountryListItem & {
  visaApprovalRate: string | null;
  visaProcessingTime: string | null;
  visaSteps: CountryGuideVisaStep[];
  expensesBreakdown: CountryGuideExpenseItem[];
  intakesDetail: CountryGuideIntakesDetail | null;
  jobs: CountryGuideJob[];
  scholarships: CountryGuideScholarship[];
};

export type AdminUserListItem = {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: "USER" | "ADMIN";
  isOnboarded: boolean;
  isActive: boolean;
  profilePicture: string;
  city: string;
  created: string;
  lastLogin: string | null;
};

/** GET /admin/users/:id — full profile + preferences (list fields + preference block) */
export type AdminUserDetail = {
  id: string;
  name: string;
  email: string;
  phone: string;
  profilePicture: string | null;
  role: "USER" | "ADMIN";
  isActive: boolean;
  isOnboarded: boolean;
  city: string | null;
  createdAt: string;
  lastLogin: string | null;
  preferences: {
    targetCountries: string[];
    /** Resolved from CountryGuide; same order as `targetCountries` */
    targetCountryDetails: { code: string; name: string }[];
    preferredCategories: { id: string; name: string }[];
    preferredCategoryIds: string[];
    preferredIntakes: string[];
    intakeYear: number | null;
    highestQualification: string | null;
    degreePlanningFor: string | null;
    budgetMin: number | null;
    budgetMax: number | null;
    loanDependent: boolean;
  } | null;
};

export type AppointmentStatus = "UPCOMING" | "COMPLETED" | "CANCELLED" | "NO_SHOW";

export type AppointmentCancelledBy = "STUDENT" | "ADMIN" | "SYSTEM" | null;

export type AdminAppointmentListItem = {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  userPhone: string;
  scheduledAt: string;
  status: AppointmentStatus;
  topic: string;
  notes: string;
  duration: number;
  meetingLink: string | null;
  cancelledBy: AppointmentCancelledBy;
  completedAt: string | null;
  created: string;
};

export type AdminAppointmentDetailItem = AdminAppointmentListItem & {
  user: {
    id: string;
    name: string;
    email: string;
    phone: string;
    profilePicture: string | null;
  };
};

export type CourseCategoryItem = {
  id: string;
  name: string;
  icon: string;
  sortOrder: number;
  isActive: boolean;
  created: string;
};

export type DashboardStats = {
  appointments: {
    total: number;
    upcoming: number;
    completed: number;
    cancelled: number;
    noShow: number;
    todayCount: number;
    weekCount: number;
  };
};

/** GET /api/v1/admin/dashboard */
export type AdminDashboardSummary = {
  totalUsers: number;
  totalUniversities: number;
  totalCourses: number;
  upcomingAppointments: number;
  openTickets: number;
};

export type AdminDashboardChanges = {
  totalUsersPercent: number | null;
  totalUniversitiesPercent: number | null;
  totalCoursesPercent: number | null;
  upcomingAppointmentsPercent: number | null;
  openTicketsPercent: number | null;
};

export type AdminDashboardUserMonthPoint = {
  month: string;
  year: number;
  monthIndex: number;
  users: number;
};

export type AdminDashboardAppointmentMonthPoint = {
  month: string;
  year: number;
  monthIndex: number;
  scheduled: number;
  completed: number;
  cancelled: number;
};

export type AdminDashboardData = {
  summary: AdminDashboardSummary;
  changes: AdminDashboardChanges;
  charts: {
    userRegistrationsByMonth: AdminDashboardUserMonthPoint[];
    userRegistrationYearOverYearPercent: number | null;
    appointmentsByMonth: AdminDashboardAppointmentMonthPoint[];
  };
};

export type PresignedUploadPayload = {
  uploadUrl: string;
  fileKey: string;
  publicUrl: string;
  expiresIn: number;
};

export type SupportTicketStatus = "OPEN" | "IN_PROGRESS" | "RESOLVED" | "CLOSED";

export type SupportTicketCategory =
  | "TECHNICAL_ISSUE"
  | "ADMISSION_QUERY"
  | "DOCUMENT_HELP"
  | "PAYMENT_ISSUE"
  | "GENERAL_INQUIRY"
  | "OTHER";

export type AdminSupportTicketUser = {
  id: string;
  name: string | null;
  email: string | null;
  phone: string;
};

export type AdminSupportTicketListItem = {
  id: string;
  subject: string;
  category: SupportTicketCategory;
  categoryLabel: string;
  status: SupportTicketStatus;
  /** Normalized for `StatusBadge` (e.g. `open`, `in_progress`) */
  statusBadgeKey: string;
  createdAt: string;
  updatedAt: string;
  user: AdminSupportTicketUser | null;
  studentDisplay: string;
};

export type AdminSupportTicketDetail = AdminSupportTicketListItem & {
  description: string;
  attachmentUrls: string[];
};

