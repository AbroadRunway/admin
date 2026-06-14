import { apiRequest, apiRequestEnvelope } from "@/lib/api/client";
import { adminApiMappers } from "@/lib/mappers/admin-api";
import type {
  AdminDashboardData,
  AdminSupportTicketDetail,
  AdminSupportTicketListItem,
  CountryGuideDetail,
  CountryGuideExpenseItem,
  CountryGuideIntakesDetail,
  CountryGuideVisaStep,
  CountryGuideJob,
  CountryGuidePopularJob,
  CountryGuideScholarship,
  CourseCategoryItem,
  CountryListItem,
  CourseListItem,
  DashboardStats,
  PaginatedResponse,
  PresignedUploadPayload,
  SupportTicketStatus,
  UniversityListItem,
  AdminUserListItem,
  AdminUserDetail,
  AdminAppointmentListItem,
  AdminAppointmentDetailItem,
} from "@/lib/types/admin-api";

function paginatedFromEnvelope<T>(
  env: Awaited<ReturnType<typeof apiRequestEnvelope<unknown[]>>>,
  mapper: (item: unknown) => T
): PaginatedResponse<T> {
  const rows = Array.isArray(env.data) ? env.data : [];
  const pagination = (env.meta as { pagination?: unknown })?.pagination;
  return adminApiMappers.paginated(rows, mapper, pagination);
}

/** Payload aligned with `createBodySchema` in `country.validator.js` (subset used by admin UI). */
export type CountryGuideWritePayload = {
  countryCode: string;
  countryName: string;
  flagImageUrl?: string | null;
  heroImageUrl?: string | null;
  isActive?: boolean;
  sortOrder?: number;
};

export type CountryGuideDetailWritePayload = CountryGuideWritePayload & {
  visaApprovalRate?: string | null;
  visaProcessingTime?: string | null;
  visaSteps?: CountryGuideVisaStep[] | null;
  expensesBreakdown?: CountryGuideExpenseItem[] | null;
  /** PATCH may send only enabled seasons; create can send a full object */
  intakesDetail?: Partial<CountryGuideIntakesDetail> | null;
};

export type CountryGuideJobWritePayload = {
  category: string;
  avgSalary?: number | null;
  description?: string | null;
  sortOrder?: number;
};

export type CountryGuidePopularJobWritePayload = {
  title: string;
  avgSalary?: number | null;
  sortOrder?: number;
};

export type CountryGuideScholarshipWritePayload = {
  provider: string;
  name: string;
  amount?: number | null;
  sortOrder?: number;
};

export const adminModulesApi = {
  async listUniversities(params = ""): Promise<PaginatedResponse<UniversityListItem>> {
    const env = await apiRequestEnvelope<unknown[]>(`/api/v1/admin/universities${params ? `?${params}` : ""}`);
    return paginatedFromEnvelope(env, adminApiMappers.university);
  },

  async getUniversityById(id: string): Promise<UniversityListItem> {
    const data = await apiRequest<unknown>(`/api/v1/admin/universities/${id}`);
    return adminApiMappers.university(data);
  },

  async createUniversity(payload: {
    name: string;
    country: string;
    countryCode: string;
    state: string;
    stateCode: string;
    city: string;
    rankingType?: "QS_RANKING" | "US_NEWS" | "THE_RANKING" | "NATIONAL_RANKING";
    rankingValue?: number;
    websiteUrl?: string;
    description?: string;
    logoUrl?: string;
    coverImages?: string[];
    thumbnailUrl?: string | null;
    isActive?: boolean;
  }): Promise<UniversityListItem> {
    const data = await apiRequest<unknown>("/api/v1/admin/universities", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    return adminApiMappers.university(data);
  },

  async updateUniversity(
    id: string,
    payload: Partial<{
      name: string;
      country: string;
      countryCode: string;
      state: string;
      stateCode: string;
      city: string;
      rankingType: "QS_RANKING" | "US_NEWS" | "THE_RANKING" | "NATIONAL_RANKING" | null;
      rankingValue: number | null;
      websiteUrl: string;
      description: string;
      logoUrl: string | null;
      coverImages: string[];
      thumbnailUrl?: string | null;
      isActive: boolean;
    }>
  ): Promise<UniversityListItem> {
    const data = await apiRequest<unknown>(`/api/v1/admin/universities/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
    return adminApiMappers.university(data);
  },

  async deleteUniversity(id: string): Promise<void> {
    await apiRequest<void>(`/api/v1/admin/universities/${id}`, { method: "DELETE" });
  },

  async listCourses(params = ""): Promise<PaginatedResponse<CourseListItem>> {
    const env = await apiRequestEnvelope<unknown[]>(`/api/v1/admin/courses${params ? `?${params}` : ""}`);
    return paginatedFromEnvelope(env, adminApiMappers.course);
  },

  async getCourseById(id: string): Promise<CourseListItem> {
    const data = await apiRequest<unknown>(`/api/v1/admin/courses/${id}`);
    return adminApiMappers.course(data);
  },

  async createCourse(payload: Record<string, unknown>): Promise<CourseListItem> {
    const data = await apiRequest<unknown>("/api/v1/admin/courses", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    return adminApiMappers.course(data);
  },

  async updateCourse(id: string, payload: Record<string, unknown>): Promise<CourseListItem> {
    const data = await apiRequest<unknown>(`/api/v1/admin/courses/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
    return adminApiMappers.course(data);
  },

  async deleteCourse(id: string): Promise<void> {
    await apiRequest<void>(`/api/v1/admin/courses/${id}`, { method: "DELETE" });
  },

  async listCountries(params = ""): Promise<PaginatedResponse<CountryListItem>> {
    const env = await apiRequestEnvelope<unknown[]>(`/api/v1/admin/countries${params ? `?${params}` : ""}`);
    return paginatedFromEnvelope(env, adminApiMappers.country);
  },

  async getCountryById(id: string): Promise<CountryGuideDetail> {
    const data = await apiRequest<unknown>(`/api/v1/admin/countries/${id}`);
    return adminApiMappers.countryGuideDetail(data);
  },

  async createCountry(payload: CountryGuideDetailWritePayload): Promise<CountryGuideDetail> {
    const data = await apiRequest<unknown>("/api/v1/admin/countries", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    return adminApiMappers.countryGuideDetail(data);
  },

  async updateCountry(id: string, payload: Partial<CountryGuideDetailWritePayload>): Promise<CountryGuideDetail> {
    const data = await apiRequest<unknown>(`/api/v1/admin/countries/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
    return adminApiMappers.countryGuideDetail(data);
  },

  async deleteCountry(id: string): Promise<void> {
    await apiRequest<void>(`/api/v1/admin/countries/${id}`, { method: "DELETE" });
  },

  async createCountryJob(id: string, payload: CountryGuideJobWritePayload): Promise<CountryGuideJob> {
    const data = await apiRequest<unknown>(`/api/v1/admin/countries/${id}/jobs`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
    return adminApiMappers.countryGuideJob(data);
  },

  async updateCountryJob(id: string, jobId: string, payload: Partial<CountryGuideJobWritePayload>): Promise<CountryGuideJob> {
    const data = await apiRequest<unknown>(`/api/v1/admin/countries/${id}/jobs/${jobId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
    return adminApiMappers.countryGuideJob(data);
  },

  async deleteCountryJob(id: string, jobId: string): Promise<void> {
    await apiRequest<void>(`/api/v1/admin/countries/${id}/jobs/${jobId}`, { method: "DELETE" });
  },

  async createCountryPopularJob(id: string, jobId: string, payload: CountryGuidePopularJobWritePayload): Promise<CountryGuidePopularJob> {
    const data = await apiRequest<unknown>(`/api/v1/admin/countries/${id}/jobs/${jobId}/popular-jobs`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
    return adminApiMappers.countryGuidePopularJob(data);
  },

  async updateCountryPopularJob(
    id: string,
    jobId: string,
    popularJobId: string,
    payload: Partial<CountryGuidePopularJobWritePayload>
  ): Promise<CountryGuidePopularJob> {
    const data = await apiRequest<unknown>(
      `/api/v1/admin/countries/${id}/jobs/${jobId}/popular-jobs/${popularJobId}`,
      { method: "PATCH", body: JSON.stringify(payload) }
    );
    return adminApiMappers.countryGuidePopularJob(data);
  },

  async deleteCountryPopularJob(id: string, jobId: string, popularJobId: string): Promise<void> {
    await apiRequest<void>(`/api/v1/admin/countries/${id}/jobs/${jobId}/popular-jobs/${popularJobId}`, { method: "DELETE" });
  },

  async createCountryScholarship(id: string, payload: CountryGuideScholarshipWritePayload): Promise<CountryGuideScholarship> {
    const data = await apiRequest<unknown>(`/api/v1/admin/countries/${id}/scholarships`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
    return adminApiMappers.countryGuideScholarship(data);
  },

  async updateCountryScholarship(id: string, scholarshipId: string, payload: Partial<CountryGuideScholarshipWritePayload>): Promise<CountryGuideScholarship> {
    const data = await apiRequest<unknown>(`/api/v1/admin/countries/${id}/scholarships/${scholarshipId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
    return adminApiMappers.countryGuideScholarship(data);
  },

  async deleteCountryScholarship(id: string, scholarshipId: string): Promise<void> {
    await apiRequest<void>(`/api/v1/admin/countries/${id}/scholarships/${scholarshipId}`, { method: "DELETE" });
  },

  /** POST /admin/countries/:id/refresh-counts — returns updated guide */
  async refreshCountryCounts(id: string): Promise<CountryListItem> {
    const data = await apiRequest<unknown>(`/api/v1/admin/countries/${id}/refresh-counts`, {
      method: "POST",
    });
    return adminApiMappers.country(data);
  },

  /** POST /admin/countries/refresh-all-counts */
  async refreshAllCountryCounts(): Promise<{ message: string }> {
    const env = await apiRequestEnvelope<unknown>("/api/v1/admin/countries/refresh-all-counts", {
      method: "POST",
    });
    return { message: env.message || "OK" };
  },

  async listUsers(params = ""): Promise<PaginatedResponse<AdminUserListItem>> {
    const env = await apiRequestEnvelope<unknown[]>(`/api/v1/admin/users${params ? `?${params}` : ""}`);
    return paginatedFromEnvelope(env, adminApiMappers.user);
  },

  async getUserById(id: string): Promise<AdminUserDetail> {
    const data = await apiRequest<unknown>(`/api/v1/admin/users/${id}`);
    return adminApiMappers.userDetail(data);
  },

  /** PATCH `/api/v1/admin/users/:id/status` — `{ isActive }` */
  async patchUserStatus(id: string, isActive: boolean): Promise<{ id: string; isActive: boolean }> {
    const data = await apiRequest<unknown>(`/api/v1/admin/users/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ isActive }),
    });
    return adminApiMappers.userStatusPatch(data);
  },

  async listAppointments(params = ""): Promise<PaginatedResponse<AdminAppointmentListItem>> {
    const env = await apiRequestEnvelope<unknown[]>(`/api/v1/admin/appointments${params ? `?${params}` : ""}`);
    return paginatedFromEnvelope(env, adminApiMappers.appointment);
  },

  async getAppointmentById(id: string): Promise<AdminAppointmentDetailItem> {
    const data = await apiRequest<unknown>(`/api/v1/admin/appointments/${id}`);
    return adminApiMappers.appointmentDetail(data);
  },

  async markAppointmentCompleted(id: string): Promise<AdminAppointmentDetailItem> {
    const data = await apiRequest<unknown>(`/api/v1/admin/appointments/${id}/complete`, {
      method: "PATCH",
    });
    return adminApiMappers.appointmentDetail(data);
  },

  async cancelAppointment(id: string, reason?: string): Promise<AdminAppointmentDetailItem> {
    const body = reason ? { reason } : {};
    const data = await apiRequest<unknown>(`/api/v1/admin/appointments/${id}/cancel`, {
      method: "PATCH",
      body: JSON.stringify(body),
    });
    return adminApiMappers.appointmentDetail(data);
  },

  async rescheduleAppointment(id: string, newSlotStart: string): Promise<AdminAppointmentDetailItem> {
    const data = await apiRequest<unknown>(`/api/v1/admin/appointments/${id}/reschedule`, {
      method: "PATCH",
      body: JSON.stringify({ newSlotStart }),
    });
    return adminApiMappers.appointmentDetail(data);
  },

  async updateAppointmentNotes(id: string, notes: string): Promise<AdminAppointmentDetailItem> {
    const data = await apiRequest<unknown>(`/api/v1/admin/appointments/${id}/notes`, {
      method: "PATCH",
      body: JSON.stringify({ notes }),
    });
    return adminApiMappers.appointmentDetail(data);
  },

  async markAppointmentNoShow(id: string): Promise<AdminAppointmentDetailItem> {
    const data = await apiRequest<unknown>(`/api/v1/admin/appointments/${id}/no-show`, {
      method: "PATCH",
    });
    return adminApiMappers.appointmentDetail(data);
  },

  async listSupportTickets(params = ""): Promise<PaginatedResponse<AdminSupportTicketListItem>> {
    const env = await apiRequestEnvelope<unknown[]>(`/api/v1/admin/support/tickets${params ? `?${params}` : ""}`);
    return paginatedFromEnvelope(env, adminApiMappers.supportTicket);
  },

  async getSupportTicketById(id: string): Promise<AdminSupportTicketDetail> {
    const data = await apiRequest<unknown>(`/api/v1/admin/support/tickets/${id}`);
    return adminApiMappers.supportTicketDetail(data);
  },

  async updateSupportTicketStatus(id: string, status: SupportTicketStatus): Promise<AdminSupportTicketDetail> {
    const data = await apiRequest<unknown>(`/api/v1/admin/support/tickets/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
    return adminApiMappers.supportTicketDetail(data);
  },

  async listCategories(params = ""): Promise<PaginatedResponse<CourseCategoryItem>> {
    const env = await apiRequestEnvelope<unknown[]>(`/api/v1/admin/categories${params ? `?${params}` : ""}`);
    return paginatedFromEnvelope(env, adminApiMappers.category);
  },

  async getCategoryById(id: string): Promise<CourseCategoryItem> {
    const data = await apiRequest<unknown>(`/api/v1/admin/categories/${id}`);
    return adminApiMappers.category(data);
  },

  async createCategory(payload: {
    name: string;
    isActive?: boolean;
    sortOrder?: number;
  }): Promise<CourseCategoryItem> {
    const data = await apiRequest<unknown>("/api/v1/admin/categories", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    return adminApiMappers.category(data);
  },

  async updateCategory(
    id: string,
    payload: Partial<{ name: string; isActive: boolean; sortOrder: number }>
  ): Promise<CourseCategoryItem> {
    const data = await apiRequest<unknown>(`/api/v1/admin/categories/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
    return adminApiMappers.category(data);
  },

  async deleteCategory(id: string): Promise<void> {
    await apiRequest<void>(`/api/v1/admin/categories/${id}`, { method: "DELETE" });
  },

  async getDashboardStats(): Promise<DashboardStats> {
    const data = await apiRequest<unknown>("/api/v1/admin/appointments/stats");
    return adminApiMappers.dashboardFromAppointmentStats(data);
  },

  /** GET /api/v1/admin/dashboard — home screen summary + chart series */
  async getDashboard(): Promise<AdminDashboardData> {
    const data = await apiRequest<unknown>("/api/v1/admin/dashboard");
    return adminApiMappers.dashboard(data);
  },

  async generateUploadUrl(
    fileType: string,
    folder: "universities" | "courses" | "profiles" | "countries"
  ): Promise<PresignedUploadPayload> {
    return apiRequest<PresignedUploadPayload>("/api/v1/upload/presigned-url", {
      method: "POST",
      body: JSON.stringify({ fileType, folder }),
    });
  },

  async listLocationCountries(): Promise<Array<{ name: string; iso2: string }>> {
    return apiRequest<Array<{ name: string; iso2: string }>>("/api/v1/location/countries", {}, { auth: false });
  },

  /**
   * Active CountryGuide rows only (same as student onboarding picker).
   * Use for university country dropdown so admins only pick configured markets.
   */
  async listOnboardingCountries(): Promise<Array<{ name: string; iso2: string }>> {
    const rows = await apiRequest<Array<{ countryCode?: string; countryName?: string }>>(
      "/api/v1/onboarding/countries"
    );
    return rows
      .map((r) => ({
        name: String(r.countryName ?? "").trim(),
        iso2: String(r.countryCode ?? "")
          .trim()
          .toUpperCase(),
      }))
      .filter((c) => c.name && c.iso2.length === 2);
  },

  async listLocationStates(countryCode: string): Promise<Array<{ name: string; iso2: string }>> {
    return apiRequest<Array<{ name: string; iso2: string }>>(
      `/api/v1/location/countries/${countryCode}/states`,
      {},
      { auth: false }
    );
  },

  async listLocationCities(countryCode: string, stateCode: string): Promise<Array<{ name: string }>> {
    return apiRequest<Array<{ name: string }>>(
      `/api/v1/location/countries/${countryCode}/states/${stateCode}/cities`,
      {},
      { auth: false }
    );
  },

  /** When a country has no ISO subdivisions (empty states list), load cities from this route. */
  async listLocationCitiesByCountry(countryCode: string): Promise<Array<{ name: string }>> {
    return apiRequest<Array<{ name: string }>>(
      `/api/v1/location/countries/${countryCode}/cities`,
      {},
      { auth: false }
    );
  },
};
