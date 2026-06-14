import type {
  AdminAppointmentListItem,
  AdminAppointmentDetailItem,
  AdminDashboardAppointmentMonthPoint,
  AdminDashboardData,
  AdminDashboardUserMonthPoint,
  AdminSupportTicketDetail,
  AdminSupportTicketListItem,
  AdminUserDetail,
  AdminUserListItem,
  AppointmentStatus,
  CountryGuideDetail,
  CountryGuideExpenseItem,
  CountryGuideIntakeSeason,
  CountryGuideIntakesDetail,
  CountryGuideJob,
  CountryGuidePopularJob,
  CountryGuideScholarship,
  CountryGuideVisaStep,
  DashboardStats,
  CountryListItem,
  CourseCategoryItem,
  CourseIntake,
  CourseListItem,
  EntityStatus,
  PaginationMeta,
  PaginatedResponse,
  ScholarshipType,
  SupportTicketCategory,
  SupportTicketStatus,
  UniversityListItem,
  UniversityRankingType,
} from "@/lib/types/admin-api";

type UnknownRecord = Record<string, unknown>;

const toStringSafe = (value: unknown, fallback = ""): string =>
  typeof value === "string" ? value : fallback;

const toNumberSafe = (value: unknown, fallback = 0): number =>
  typeof value === "number" ? value : fallback;

const toBooleanSafe = (value: unknown, fallback = false): boolean =>
  typeof value === "boolean" ? value : fallback;

/** Nullable number for MoM / YoY percentages */
const toNumberOrNull = (value: unknown): number | null => {
  if (value === null || value === undefined) return null;
  if (typeof value === "number" && !Number.isNaN(value)) return value;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
};

const asRecord = (value: unknown): UnknownRecord => (value && typeof value === "object" ? (value as UnknownRecord) : {});

const toIsoDate = (value: unknown): string => {
  if (typeof value !== "string") return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString();
};

const mapStatus = (isActive: unknown): EntityStatus => (toBooleanSafe(isActive, true) ? "active" : "inactive");

const mapPaginationMeta = (meta: unknown): PaginationMeta => {
  const m = asRecord(meta);
  return {
    total: toNumberSafe(m.total, 0),
    page: toNumberSafe(m.page, 1),
    limit: toNumberSafe(m.limit, 10),
    totalPages: toNumberSafe(m.totalPages, 1),
    hasNextPage: toBooleanSafe(m.hasNextPage, false),
    hasPrevPage: toBooleanSafe(m.hasPrevPage, false),
  };
};

const mapUniversityRanking = (value: unknown): UniversityRankingType | null => {
  const v = toStringSafe(value);
  if (v === "QS Ranking" || v === "QS_RANKING") return "QS Ranking";
  if (v === "US News" || v === "US_NEWS") return "US News";
  if (v === "THE Ranking" || v === "THE_RANKING") return "THE Ranking";
  if (v === "National Ranking" || v === "NATIONAL_RANKING") return "National Ranking";
  return null;
};

/** API stores SPRING | SUMMER | FALL | WINTER */
const API_INTAKE_TO_UI: Record<string, CourseIntake> = {
  SPRING: "Spring",
  SUMMER: "Summer",
  FALL: "Fall",
  WINTER: "Winter",
};

const mapIntake = (value: unknown): CourseIntake[] => {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => (typeof item === "string" ? API_INTAKE_TO_UI[item] : undefined))
    .filter((item): item is CourseIntake => !!item);
};

const mapCourseScholarship = (scholarshipAvailable: unknown): ScholarshipType => {
  if (!toBooleanSafe(scholarshipAvailable, false)) return "none";
  return "partial";
};

const SUPPORT_CATEGORY_LABELS: Record<string, string> = {
  TECHNICAL_ISSUE: "Technical Issue",
  ADMISSION_QUERY: "Admission Query",
  DOCUMENT_HELP: "Document Help",
  PAYMENT_ISSUE: "Payment Issue",
  GENERAL_INQUIRY: "General Inquiry",
  OTHER: "Other",
};

const mapSupportCategoryLabel = (c: string): string => SUPPORT_CATEGORY_LABELS[c] ?? c;

const mapSupportStatusToBadgeKey = (s: SupportTicketStatus): string => {
  const map: Record<string, string> = {
    OPEN: "open",
    IN_PROGRESS: "in_progress",
    RESOLVED: "resolved",
    CLOSED: "closed",
  };
  return map[s] ?? String(s).toLowerCase();
};

const toNullableString = (value: unknown): string | null => {
  const v = toStringSafe(value);
  return v ? v : null;
};

const toNullableNumber = (value: unknown): number | null => {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
};

const mapVisaStep = (row: unknown): CountryGuideVisaStep => {
  const r = asRecord(row);
  return {
    step: toNumberSafe(r.step, 1),
    title: toStringSafe(r.title),
    description: toNullableString(r.description),
  };
};

const mapExpenseItem = (row: unknown): CountryGuideExpenseItem => {
  const r = asRecord(row);
  return {
    category: toStringSafe(r.category),
    usdAmount: toNumberSafe(r.usdAmount, 0),
  };
};

const mapIntakeSeason = (row: unknown): CountryGuideIntakeSeason => {
  const r = asRecord(row);
  return {
    timeline: toNullableString(r.timeline),
    pros: Array.isArray(r.pros) ? r.pros.filter((x): x is string => typeof x === "string") : [],
    cons: Array.isArray(r.cons) ? r.cons.filter((x): x is string => typeof x === "string") : [],
  };
};

const mapIntakesDetail = (row: unknown): CountryGuideIntakesDetail | null => {
  if (!row || typeof row !== "object") return null;
  const r = asRecord(row);
  return {
    fall: r.fall ? mapIntakeSeason(r.fall) : null,
    winter: r.winter ? mapIntakeSeason(r.winter) : null,
    summer: r.summer ? mapIntakeSeason(r.summer) : null,
    spring: r.spring ? mapIntakeSeason(r.spring) : null,
  };
};

const mapPopularJob = (row: unknown): CountryGuidePopularJob => {
  const r = asRecord(row);
  return {
    id: toStringSafe(r.id),
    countryGuideJobId: toStringSafe(r.countryGuideJobId),
    title: toStringSafe(r.title),
    avgSalary: toNullableNumber(r.avgSalary),
    sortOrder: toNumberSafe(r.sortOrder, 0),
    createdAt: toIsoDate(r.createdAt),
    updatedAt: toIsoDate(r.updatedAt),
  };
};

const mapJob = (row: unknown): CountryGuideJob => {
  const r = asRecord(row);
  return {
    id: toStringSafe(r.id),
    countryGuideId: toStringSafe(r.countryGuideId),
    category: toStringSafe(r.category),
    avgSalary: toNullableNumber(r.avgSalary),
    description: toNullableString(r.description),
    sortOrder: toNumberSafe(r.sortOrder, 0),
    createdAt: toIsoDate(r.createdAt),
    updatedAt: toIsoDate(r.updatedAt),
    popularJobs: Array.isArray(r.popularJobs) ? r.popularJobs.map(mapPopularJob) : [],
  };
};

const mapScholarship = (row: unknown): CountryGuideScholarship => {
  const r = asRecord(row);
  return {
    id: toStringSafe(r.id),
    countryGuideId: toStringSafe(r.countryGuideId),
    provider: toStringSafe(r.provider),
    name: toStringSafe(r.name),
    amount: toNullableNumber(r.amount),
    sortOrder: toNumberSafe(r.sortOrder, 0),
    createdAt: toIsoDate(r.createdAt),
    updatedAt: toIsoDate(r.updatedAt),
  };
};

export const adminApiMappers = {
  paginated<T>(rows: unknown, mapper: (item: unknown) => T, meta: unknown): PaginatedResponse<T> {
    const list = Array.isArray(rows) ? rows.map((row) => mapper(row)) : [];
    return { items: list, pagination: mapPaginationMeta(meta) };
  },

  university(row: unknown): UniversityListItem {
    const r = asRecord(row);
    const count = asRecord(r._count);
    return {
      id: toStringSafe(r.id),
      name: toStringSafe(r.name),
      country: toStringSafe(r.country),
      countryCode: toStringSafe(r.countryCode),
      state: toStringSafe(r.state) || null,
      stateCode: toStringSafe(r.stateCode) || null,
      city: toStringSafe(r.city) || null,
      rankingType: mapUniversityRanking(r.rankingType),
      rankNo: typeof r.rankingValue === "number" ? r.rankingValue : null,
      courses: toNumberSafe(count.courses, 0),
      status: mapStatus(r.isActive),
      created: toIsoDate(r.createdAt),
      logo: toStringSafe(r.logoUrl),
      website: toStringSafe(r.websiteUrl),
      description: toStringSafe(r.description),
      /** Prisma field is `coverImages`; legacy alias `coverImageUrls` supported */
      coverImages: (() => {
        const raw = r.coverImages ?? r.coverImageUrls;
        return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === "string") : [];
      })(),
      thumbnailUrl: (() => {
        const t = r.thumbnailUrl;
        if (t === null || t === undefined) return null;
        return typeof t === "string" ? t : null;
      })(),
    };
  },

  course(row: unknown): CourseListItem {
    const r = asRecord(row);
    const uni = r.university && typeof r.university === "object" ? asRecord(r.university) : {};
    const durationMonths = toNumberSafe(r.durationMonths, 0);
    const tuition = r.tuitionFeeUsd;
    const appFee = r.applicationFeeUsd;
    const firstYearRaw = r.firstYearFeeUsd;
    const feeNum =
      typeof tuition === "number" ? tuition : parseFloat(String(tuition || "0")) || 0;
    const appFeeNum =
      typeof appFee === "number" ? appFee : parseFloat(String(appFee || "0")) || 0;
    const firstYearFee =
      firstYearRaw === null || firstYearRaw === undefined || firstYearRaw === ""
        ? null
        : (typeof firstYearRaw === "number"
            ? firstYearRaw
            : parseFloat(String(firstYearRaw))) || null;
    const rawDesc = toStringSafe(r.description);
    return {
      id: toStringSafe(r.id),
      name: toStringSafe(r.name),
      universityId: toStringSafe(r.universityId),
      university: toStringSafe(uni.name),
      universityWebsite: toStringSafe(uni.websiteUrl),
      category: toStringSafe(r.category),
      degree: toStringSafe(r.degreeLevel),
      duration: durationMonths > 0 ? `${durationMonths} Months` : "",
      fee: feeNum,
      applicationFee: appFeeNum,
      firstYearFee: firstYearFee !== null && firstYearFee > 0 ? firstYearFee : null,
      intake: mapIntake(r.intakePeriods),
      scholarship: mapCourseScholarship(r.scholarshipAvailable),
      scholarshipAvailable: toBooleanSafe(r.scholarshipAvailable),
      feeWaiver: !!toStringSafe(r.waiver),
      status: mapStatus(r.isActive),
      description: rawDesc,
      created: toIsoDate(r.createdAt),
    };
  },

  country(row: unknown): CountryListItem {
    const r = asRecord(row);
    return {
      id: toStringSafe(r.id),
      name: toStringSafe(r.countryName),
      code: toStringSafe(r.countryCode),
      flagImageUrl: toStringSafe(r.flagImageUrl),
      heroImageUrl: toStringSafe(r.heroImageUrl),
      status: mapStatus(r.isActive),
      created: toIsoDate(r.createdAt),
      updated: toIsoDate(r.updatedAt),
      sortOrder: toNumberSafe(r.sortOrder, 0),
      universityCount: toNumberSafe(r.universityCount, 0),
      courseCount: toNumberSafe(r.courseCount, 0),
    };
  },

  countryGuideDetail(row: unknown): CountryGuideDetail {
    const r = asRecord(row);
    const base = adminApiMappers.country(row);
    return {
      ...base,
      visaApprovalRate: toNullableString(r.visaApprovalRate),
      visaProcessingTime: toNullableString(r.visaProcessingTime),
      visaSteps: Array.isArray(r.visaSteps) ? r.visaSteps.map(mapVisaStep) : [],
      expensesBreakdown: Array.isArray(r.expensesBreakdown) ? r.expensesBreakdown.map(mapExpenseItem) : [],
      intakesDetail: mapIntakesDetail(r.intakesDetail),
      jobs: Array.isArray(r.jobs) ? r.jobs.map(mapJob) : [],
      scholarships: Array.isArray(r.scholarships) ? r.scholarships.map(mapScholarship) : [],
    };
  },

  countryGuideJob(row: unknown): CountryGuideJob {
    return mapJob(row);
  },

  countryGuidePopularJob(row: unknown): CountryGuidePopularJob {
    return mapPopularJob(row);
  },

  countryGuideScholarship(row: unknown): CountryGuideScholarship {
    return mapScholarship(row);
  },

  user(row: unknown): AdminUserListItem {
    const r = asRecord(row);
    return {
      id: toStringSafe(r.id),
      name: toStringSafe(r.name),
      email: toStringSafe(r.email),
      phone: toStringSafe(r.phone),
      role: toStringSafe(r.role) === "ADMIN" ? "ADMIN" : "USER",
      isOnboarded: toBooleanSafe(r.isOnboarded),
      isActive: toBooleanSafe(r.isActive, true),
      profilePicture: toStringSafe(r.profilePicture),
      city: toStringSafe(r.city),
      created: toIsoDate(r.createdAt),
      lastLogin: toStringSafe(r.lastLogin) || null,
    };
  },

  userDetail(row: unknown): AdminUserDetail {
    const r = asRecord(row);
    const prefsRaw = r.preferences;
    const p = prefsRaw && typeof prefsRaw === "object" ? asRecord(prefsRaw) : null;

    const prefs: AdminUserDetail["preferences"] | null = (() => {
      if (!p) return null;
      const rawCats = p.preferredCategories;
      const preferredCategories = !Array.isArray(rawCats)
        ? []
        : rawCats
            .map((item) => {
              if (!item || typeof item !== "object") return null;
              const c = asRecord(item);
              return { id: toStringSafe(c.id), name: toStringSafe(c.name) };
            })
            .filter((x): x is { id: string; name: string } => !!x?.id);

      const intakeYear =
        p.intakeYear === null || p.intakeYear === undefined
          ? null
          : typeof p.intakeYear === "number"
            ? p.intakeYear
            : Number.parseInt(String(p.intakeYear), 10) || null;

      const targetCountryDetails = (() => {
        const raw = p.targetCountryDetails;
        if (!Array.isArray(raw)) return [];
        return raw
          .map((item) => {
            if (!item || typeof item !== "object") return null;
            const o = asRecord(item);
            return {
              code: toStringSafe(o.code),
              name: toStringSafe(o.name),
            };
          })
          .filter((x): x is { code: string; name: string } => !!(x?.code || x?.name));
      })();

      return {
        targetCountries: Array.isArray(p.targetCountries)
          ? p.targetCountries.filter((x): x is string => typeof x === "string")
          : [],
        targetCountryDetails,
        preferredCategories,
        preferredCategoryIds: Array.isArray(p.preferredCategoryIds)
          ? p.preferredCategoryIds.filter((x): x is string => typeof x === "string")
          : [],
        preferredIntakes: Array.isArray(p.preferredIntakes)
          ? p.preferredIntakes.filter((x): x is string => typeof x === "string")
          : [],
        intakeYear,
        highestQualification:
          p.highestQualification === null || p.highestQualification === undefined
            ? null
            : toStringSafe(p.highestQualification),
        degreePlanningFor:
          p.degreePlanningFor === null || p.degreePlanningFor === undefined
            ? null
            : toStringSafe(p.degreePlanningFor),
        budgetMin:
          p.budgetMin === null || p.budgetMin === undefined
            ? null
            : typeof p.budgetMin === "number"
              ? p.budgetMin
              : Number.parseFloat(String(p.budgetMin)) || null,
        budgetMax:
          p.budgetMax === null || p.budgetMax === undefined
            ? null
            : typeof p.budgetMax === "number"
              ? p.budgetMax
              : Number.parseFloat(String(p.budgetMax)) || null,
        loanDependent: toBooleanSafe(p.loanDependent, false),
      };
    })();

    return {
      id: toStringSafe(r.id),
      name: toStringSafe(r.name),
      email: toStringSafe(r.email),
      phone: toStringSafe(r.phone),
      profilePicture:
        r.profilePicture === null || r.profilePicture === undefined
          ? null
          : typeof r.profilePicture === "string"
            ? r.profilePicture
            : null,
      role: toStringSafe(r.role) === "ADMIN" ? "ADMIN" : "USER",
      isActive: toBooleanSafe(r.isActive, true),
      isOnboarded: toBooleanSafe(r.isOnboarded),
      city: r.city === null || r.city === undefined ? null : toStringSafe(r.city) || null,
      createdAt: toIsoDate(r.createdAt),
      lastLogin: r.lastLogin ? toIsoDate(r.lastLogin) : null,
      preferences: prefs,
    };
  },

  /** PATCH /admin/users/:id/status — partial user payload */
  userStatusPatch(row: unknown): { id: string; isActive: boolean } {
    const r = asRecord(row);
    return { id: toStringSafe(r.id), isActive: toBooleanSafe(r.isActive, true) };
  },

  appointment(row: unknown): AdminAppointmentListItem {
    const r = asRecord(row);
    const u = asRecord(r.user);
    const rawStatus = toStringSafe(r.status, "UPCOMING");
    const status: AppointmentStatus =
      rawStatus === "COMPLETED" || rawStatus === "CANCELLED" || rawStatus === "NO_SHOW" ? rawStatus : "UPCOMING";

    return {
      id: toStringSafe(r.id),
      userId: toStringSafe(r.userId),
      userName: toStringSafe(u.name),
      userEmail: toStringSafe(u.email),
      userPhone: toStringSafe(u.phone),
      scheduledAt: toIsoDate(r.scheduledAt),
      status,
      topic: toStringSafe(r.topic),
      notes: toStringSafe(r.notes),
      duration: toNumberSafe(r.duration, 0),
      meetingLink: toStringSafe(r.meetingLink) || null,
      cancelledBy: (() => {
        const by = toStringSafe(r.cancelledBy);
        return by === "STUDENT" || by === "ADMIN" || by === "SYSTEM" ? by : null;
      })(),
      completedAt: toStringSafe(r.completedAt) ? toIsoDate(r.completedAt) : null,
      created: toIsoDate(r.createdAt),
    };
  },

  appointmentDetail(row: unknown): AdminAppointmentDetailItem {
    const base = this.appointment(row);
    const r = asRecord(row);
    const u = asRecord(r.user);
    return {
      ...base,
      user: {
        id: toStringSafe(u.id),
        name: toStringSafe(u.name),
        email: toStringSafe(u.email),
        phone: toStringSafe(u.phone),
        profilePicture: toStringSafe(u.profilePicture) || null,
      },
    };
  },

  category(row: unknown): CourseCategoryItem {
    const r = asRecord(row);
    return {
      id: toStringSafe(r.id),
      name: toStringSafe(r.name),
      icon: toStringSafe(r.icon),
      sortOrder: toNumberSafe(r.sortOrder, 0),
      isActive: toBooleanSafe(r.isActive, true),
      created: toIsoDate(r.createdAt),
    };
  },

  dashboardFromAppointmentStats(row: unknown): DashboardStats {
    const r = asRecord(row);
    const by = asRecord(r.byStatus);
    return {
      appointments: {
        total: toNumberSafe(r.total, 0),
        upcoming: toNumberSafe(by.upcoming, 0),
        completed: toNumberSafe(by.completed, 0),
        cancelled: toNumberSafe(by.cancelled, 0),
        noShow: toNumberSafe(by.noShow, 0),
        todayCount: toNumberSafe(r.todayCount, 0),
        weekCount: toNumberSafe(r.weekCount, 0),
      },
    };
  },

  dashboard(row: unknown): AdminDashboardData {
    const r = asRecord(row);
    const summary = asRecord(r.summary);
    const changes = asRecord(r.changes);
    const charts = asRecord(r.charts);

    const mapUserMonth = (item: unknown): AdminDashboardUserMonthPoint => {
      const m = asRecord(item);
      return {
        month: toStringSafe(m.month),
        year: toNumberSafe(m.year, 0),
        monthIndex: toNumberSafe(m.monthIndex, 0),
        users: toNumberSafe(m.users, 0),
      };
    };

    const mapApptMonth = (item: unknown): AdminDashboardAppointmentMonthPoint => {
      const m = asRecord(item);
      return {
        month: toStringSafe(m.month),
        year: toNumberSafe(m.year, 0),
        monthIndex: toNumberSafe(m.monthIndex, 0),
        scheduled: toNumberSafe(m.scheduled, 0),
        completed: toNumberSafe(m.completed, 0),
        cancelled: toNumberSafe(m.cancelled, 0),
      };
    };

    const userRegs = charts.userRegistrationsByMonth;
    const apptMonths = charts.appointmentsByMonth;

    return {
      summary: {
        totalUsers: toNumberSafe(summary.totalUsers, 0),
        totalUniversities: toNumberSafe(summary.totalUniversities, 0),
        totalCourses: toNumberSafe(summary.totalCourses, 0),
        upcomingAppointments: toNumberSafe(summary.upcomingAppointments, 0),
        openTickets: toNumberSafe(summary.openTickets, 0),
      },
      changes: {
        totalUsersPercent: toNumberOrNull(changes.totalUsersPercent),
        totalUniversitiesPercent: toNumberOrNull(changes.totalUniversitiesPercent),
        totalCoursesPercent: toNumberOrNull(changes.totalCoursesPercent),
        upcomingAppointmentsPercent: toNumberOrNull(changes.upcomingAppointmentsPercent),
        openTicketsPercent: toNumberOrNull(changes.openTicketsPercent),
      },
      charts: {
        userRegistrationsByMonth: Array.isArray(userRegs) ? userRegs.map(mapUserMonth) : [],
        userRegistrationYearOverYearPercent: toNumberOrNull(charts.userRegistrationYearOverYearPercent),
        appointmentsByMonth: Array.isArray(apptMonths) ? apptMonths.map(mapApptMonth) : [],
      },
    };
  },

  supportTicket(row: unknown): AdminSupportTicketListItem {
    const r = asRecord(row);
    const userRaw = r.user ? asRecord(r.user) : null;
    const status = toStringSafe(r.status) as SupportTicketStatus;
    const category = toStringSafe(r.category) as SupportTicketCategory;
    const user = userRaw
      ? {
          id: toStringSafe(userRaw.id),
          name: typeof userRaw.name === "string" ? userRaw.name : null,
          email: typeof userRaw.email === "string" ? userRaw.email : null,
          phone: toStringSafe(userRaw.phone),
        }
      : null;
    const studentDisplay =
      user?.name?.trim() || user?.email?.trim() || user?.phone?.trim() || "Unknown";
    return {
      id: toStringSafe(r.id),
      subject: toStringSafe(r.subject),
      category,
      categoryLabel: mapSupportCategoryLabel(category),
      status,
      statusBadgeKey: mapSupportStatusToBadgeKey(status),
      createdAt: toIsoDate(r.createdAt),
      updatedAt: toIsoDate(r.updatedAt),
      user,
      studentDisplay,
    };
  },

  supportTicketDetail(row: unknown): AdminSupportTicketDetail {
    const base = adminApiMappers.supportTicket(row);
    const r = asRecord(row);
    const urls = Array.isArray(r.attachmentUrls)
      ? r.attachmentUrls.filter((u): u is string => typeof u === "string")
      : [];
    return {
      ...base,
      description: toStringSafe(r.description),
      attachmentUrls: urls,
    };
  },
};

