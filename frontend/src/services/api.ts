export interface DatabaseStatus {
  backend: string;
  url_redacted: string;
  postgis_enabled: boolean;
  postgis_version: string | null;
  fallback_active: boolean;
  fallback_reason: string | null;
  default_srid: number;
}

export interface ArchitectureStatus {
  api_version: string;
  environment: string;
  parcel_count: number;
}

export interface HealthResponse {
  status: string;
  service: string;
  version: string;
  timestamp: string;
  database: DatabaseStatus;
  architecture: ArchitectureStatus;
}

export interface Parcel {
  id: number;
  parcel_code: string;
  title: string;
  region: string;
  area_hectares: number;
  ndvi_score: number;
  status: string;
  geometry: string;
  centroid_lat: number | null;
  centroid_lng: number | null;
  created_at: string;
}

export interface ParcelCreateInput {
  parcel_code: string;
  title: string;
  region: string;
  area_hectares: number;
  ndvi_score: number;
  status: string;
  geometry: string;
}

export type UserRole = "citizen" | "revenue_officer" | "administrator";
export type VerificationStatus = "verified" | "pending_verification" | "rejected";

export interface UserProfile {
  id: number;
  full_name: string;
  email: string;
  mobile_number: string;
  state: string;
  district: string;
  role: UserRole;
  requested_role: UserRole;
  verification_status: VerificationStatus;
  is_active: boolean;
  last_login_at: string | null;
  created_at: string;
}

export interface RegisterInput {
  full_name: string;
  email: string;
  mobile_number: string;
  password: string;
  confirm_password: string;
  state: string;
  district: string;
  account_type: UserRole;
  terms_accepted: boolean;
}

export interface RegisterResponse {
  message: string;
  user: UserProfile;
}

export interface LoginInput {
  email: string;
  password: string;
  remember_me: boolean;
}

export interface TokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
  user: UserProfile;
}

export interface ForgotPasswordResponse {
  message: string;
  delivery_mode: string;
  dev_reset_token: string | null;
}

export interface ResetPasswordInput {
  token: string;
  new_password: string;
  confirm_password: string;
}

export interface UserProfileUpdateInput {
  full_name?: string;
  mobile_number?: string;
  state?: string;
  district?: string;
}

// === Phase 03 Types ===

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
}

export interface AuditLogItem {
  id: number;
  actor_id: number | null;
  actor_email: string;
  actor_role: string;
  action: string;
  target_type: string;
  target_id: string;
  details: Record<string, unknown>;
  created_at: string;
}

export interface NotificationItem {
  id: number;
  user_id: number;
  title: string;
  message: string;
  category: string;
  is_read: boolean;
  created_at: string;
}

export interface LandDocumentItem {
  id: number;
  land_record_id: number;
  uploaded_by_id: number;
  document_type: string;
  file_name: string;
  file_size_bytes: number;
  document_hash: string;
  extracted_fields: Record<string, unknown>;
  comparison_status: string;
  uploaded_at: string;
}

export interface LandRecordItem {
  id: number;
  owner_id: number;
  survey_number: string;
  title: string;
  state: string;
  district: string;
  taluk: string;
  village: string;
  extent_acres: number;
  extent_hectares: number;
  land_type: string;
  ownership_summary: string;
  verification_status: string;
  risk_score: number;
  risk_level: string;
  is_synthetic_demo: boolean;
  geometry: string;
  centroid_lat: number | null;
  centroid_lng: number | null;
  document_count: number;
  created_at: string;
  updated_at: string;
}

export interface LandRecordCreateInput {
  survey_number: string;
  title: string;
  state: string;
  district: string;
  taluk: string;
  village: string;
  extent_acres: number;
  land_type: "agricultural" | "residential" | "forest_buffer" | "commercial";
  ownership_summary: string;
  geometry?: string;
}

export interface LandDocumentCreateInput {
  document_type: "sale_deed" | "rtc_pahani" | "survey_sketch" | "mutation_extract" | "tax_receipt";
  file_name: string;
  file_size_bytes: number;
  declared_owner: string;
  declared_area_acres: number;
  registration_year: number;
}

export interface RiskIndicator {
  code: string;
  severity: string;
  detail: string;
}

export interface VerificationRequestItem {
  id: number;
  request_code: string;
  land_record_id: number;
  citizen_id: number;
  survey_number: string;
  parcel_title: string;
  state: string;
  district: string;
  village: string;
  extent_acres: number;
  status: string;
  priority: string;
  risk_score: number;
  risk_level: string;
  ai_risk_indicators: RiskIndicator[];
  review_comments: string | null;
  assigned_officer_id: number | null;
  assigned_officer_email: string | null;
  is_synthetic_demo: boolean;
  submitted_at: string;
  reviewed_at: string | null;
}

export interface DocumentFieldComparison {
  field_name: string;
  record_value: string;
  document_value: string;
  matches: boolean;
}

export interface VerificationWorkspaceDetail {
  request: VerificationRequestItem;
  land_record: LandRecordItem;
  documents: LandDocumentItem[];
  field_comparisons: DocumentFieldComparison[];
  audit_history: AuditLogItem[];
}

export interface DistrictStatItem {
  district: string;
  state: string;
  total_records: number;
  verified_count: number;
  pending_count: number;
  flagged_count: number;
}

export interface CitizenDashboardStats {
  total_registered_parcels: number;
  uploaded_documents: number;
  verified_parcels: number;
  pending_applications: number;
  correction_requested_count: number;
  unread_notifications: number;
  recent_activities: AuditLogItem[];
}

export interface OfficerDashboardStats {
  pending_document_verifications: number;
  assigned_requests: number;
  completed_verifications: number;
  flagged_inconsistencies: number;
  district_stats: DistrictStatItem[];
  recent_activities: AuditLogItem[];
}

export interface AdminDashboardStats {
  total_users: number;
  total_land_records: number;
  total_demo_records: number;
  total_uploaded_documents: number;
  pending_officer_approvals: number;
  suspicious_records: number;
  verified_records: number;
  pending_records: number;
  district_analytics: DistrictStatItem[];
  recent_activities: AuditLogItem[];
}

export interface GisParcelFeature {
  id: number;
  survey_number: string;
  subdivision_number?: string | null;
  title: string;
  state: string;
  district: string;
  taluk?: string;
  village: string;
  extent_acres: number;
  extent_hectares: number;
  land_type: string;
  verification_status: string;
  risk_score?: number;
  risk_level: string;
  is_synthetic_demo: boolean;
  official_boundary_source?: string;
  boundary_notice: string;
  centroid_lat: number;
  centroid_lng: number;
  polygon_latlngs: Array<[number, number]>;
  geometry_geojson?: Record<string, unknown>;
  linked_document_count?: number;
  spatial_issue_count?: number;
  has_history?: boolean;
}

export interface AnalyticsSeriesPoint {
  label: string;
  count: number;
  secondary_count: number;
}

export interface LandAnalyticsResponse {
  data_source_label: string;
  spatial_engine?: {
    spatial_engine_mode: string;
    postgis_enabled: boolean;
    postgis_version: string | null;
    postgis_notice: string;
  };
  total_records: number;
  synthetic_demo_records: number;
  total_mapped_parcels?: number;
  parcels_with_linked_documents?: number;
  matched_records?: number;
  unmatched_records?: number;
  spatial_inconsistencies?: number;
  overlapping_geometry_alerts?: number;
  pending_human_reviews?: number;
  historical_comparison_available?: number;
  district_records: DistrictStatItem[];
  verification_trends: AnalyticsSeriesPoint[];
  document_processing: AnalyticsSeriesPoint[];
  pending_analysis: AnalyticsSeriesPoint[];
  risk_distribution: AnalyticsSeriesPoint[];
  monthly_activity: AnalyticsSeriesPoint[];
}

const API_BASE = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");

function apiUrl(path: string): string {
  return `${API_BASE}${path}`;
}

function authHeaders(accessToken: string, json = false): HeadersInit {
  return {
    Authorization: `Bearer ${accessToken}`,
    ...(json ? { "Content-Type": "application/json" } : {}),
  };
}

async function extractErrorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const body = (await res.json()) as {
      detail?: string | Array<{ msg?: string; loc?: Array<string | number> }>;
    };
    if (typeof body.detail === "string") {
      return body.detail;
    }
    if (Array.isArray(body.detail) && body.detail.length > 0) {
      return body.detail[0].msg || fallback;
    }
  } catch {
    // Non-JSON response body
  }
  return `${fallback} (${res.status})`;
}

// === Phase 01 & 02 APIs ===

export interface BackendWarmupOptions {
  maxWaitMs?: number;
  attemptTimeoutMs?: number;
  initialDelayMs?: number;
  maxDelayMs?: number;
  onWaking?: (attempt: number, elapsedMs: number) => void;
}

class NonRetryableHealthStatusError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "NonRetryableHealthStatusError";
    this.status = status;
  }
}

export class BackendWarmupTimeoutError extends Error {
  constructor(message = "Backend server took too long to respond. Please try again.") {
    super(message);
    this.name = "BackendWarmupTimeoutError";
  }
}

function isRetryableStatus(status: number): boolean {
  return status === 502 || status === 503 || status === 504 || status >= 500;
}

async function waitWithAbort(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) return;
  if (signal?.aborted) {
    throw new DOMException("Aborted", "AbortError");
  }
  await new Promise<void>((resolve, reject) => {
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException("Aborted", "AbortError"));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

export async function fetchHealth(): Promise<HealthResponse> {
  const res = await fetch(apiUrl("/api/v1/health"));
  if (!res.ok) throw new Error(await extractErrorMessage(res, "Health check failed"));
  return res.json() as Promise<HealthResponse>;
}

/**
 * Poll only GET /api/v1/health until Render wakes up or maxWaitMs (default 60s) elapses.
 * Retries HTTP 502/503/504, per-attempt timeouts, and network errors (including CORS blocks on 502).
 */
export async function warmupBackendHealth(
  options: BackendWarmupOptions = {},
  signal?: AbortSignal
): Promise<HealthResponse> {
  const maxWaitMs = options.maxWaitMs ?? 60_000;
  const attemptTimeoutMs = options.attemptTimeoutMs ?? 8_000;
  const initialDelayMs = options.initialDelayMs ?? 2_000;
  const maxDelayMs = options.maxDelayMs ?? 6_000;
  const startedAt = Date.now();
  let attempt = 0;
  let lastError: Error | null = null;

  while (true) {
    if (signal?.aborted) {
      throw new DOMException("Aborted", "AbortError");
    }

    attempt += 1;
    const attemptController =
      typeof AbortController !== "undefined" ? new AbortController() : null;
    const onParentAbort = () => attemptController?.abort();
    let timedOut = false;

    if (attemptController && signal) {
      if (signal.aborted) {
        throw new DOMException("Aborted", "AbortError");
      }
      signal.addEventListener("abort", onParentAbort, { once: true });
    }

    const timeoutHandle = attemptController
      ? setTimeout(() => {
          timedOut = true;
          attemptController.abort();
        }, attemptTimeoutMs)
      : undefined;

    try {
      const res = await fetch(
        apiUrl("/api/v1/health"),
        attemptController ? { signal: attemptController.signal } : undefined
      );
      if (res.ok) {
        return (await res.json()) as HealthResponse;
      }

      const detail = await extractErrorMessage(res, "Health check failed");
      if (!isRetryableStatus(res.status)) {
        throw new NonRetryableHealthStatusError(res.status, detail);
      }
      lastError = new Error(detail);
    } catch (err) {
      if (err instanceof NonRetryableHealthStatusError) {
        throw err;
      }
      if (signal?.aborted && !timedOut) {
        throw new DOMException("Aborted", "AbortError");
      }
      lastError = timedOut
        ? new BackendWarmupTimeoutError("Health check timed out while waking up backend server.")
        : err instanceof Error
        ? err
        : new Error("Unable to reach backend server.");
    } finally {
      if (timeoutHandle !== undefined) clearTimeout(timeoutHandle);
      signal?.removeEventListener("abort", onParentAbort);
    }

    const elapsedMs = Date.now() - startedAt;
    const remainingMs = maxWaitMs - elapsedMs;
    if (remainingMs <= 0) {
      const detailSuffix = lastError ? ` (${lastError.message})` : "";
      throw new BackendWarmupTimeoutError(
        `Backend server is still waking up after ${Math.round(maxWaitMs / 1000)}s${detailSuffix}. Please try again.`
      );
    }

    options.onWaking?.(attempt, elapsedMs);
    const backoffDelay = Math.min(
      Math.round(initialDelayMs * Math.pow(1.5, attempt - 1)),
      maxDelayMs,
      remainingMs
    );
    await waitWithAbort(backoffDelay, signal);
  }
}

export async function fetchParcels(): Promise<Parcel[]> {
  const res = await fetch(apiUrl("/api/v1/parcels"));
  if (!res.ok) throw new Error(await extractErrorMessage(res, "Parcel fetch failed"));
  return res.json() as Promise<Parcel[]>;
}

export async function createParcel(payload: ParcelCreateInput): Promise<Parcel> {
  const res = await fetch(apiUrl("/api/v1/parcels"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, "Create parcel failed"));
  return res.json() as Promise<Parcel>;
}

export async function registerUser(payload: RegisterInput): Promise<RegisterResponse> {
  const res = await fetch(apiUrl("/api/v1/auth/register"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, "Registration failed"));
  return res.json() as Promise<RegisterResponse>;
}

export async function loginUser(payload: LoginInput): Promise<TokenResponse> {
  const res = await fetch(apiUrl("/api/v1/auth/login"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, "Sign in failed"));
  return res.json() as Promise<TokenResponse>;
}

export async function refreshSession(refreshToken: string): Promise<TokenResponse> {
  const res = await fetch(apiUrl("/api/v1/auth/refresh"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refresh_token: refreshToken }),
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, "Session refresh failed"));
  return res.json() as Promise<TokenResponse>;
}

export async function logoutUser(refreshToken: string): Promise<void> {
  await fetch(apiUrl("/api/v1/auth/logout"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refresh_token: refreshToken }),
  }).catch(() => undefined);
}

export async function requestPasswordReset(email: string): Promise<ForgotPasswordResponse> {
  const res = await fetch(apiUrl("/api/v1/auth/forgot-password"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, "Password reset request failed"));
  return res.json() as Promise<ForgotPasswordResponse>;
}

export async function resetPassword(payload: ResetPasswordInput): Promise<{ message: string }> {
  const res = await fetch(apiUrl("/api/v1/auth/reset-password"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, "Password reset failed"));
  return res.json() as Promise<{ message: string }>;
}

export async function fetchProfile(accessToken: string): Promise<UserProfile> {
  const res = await fetch(apiUrl("/api/v1/users/me"), {
    headers: authHeaders(accessToken),
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, "Unable to fetch user profile"));
  return res.json() as Promise<UserProfile>;
}

export async function updateProfile(
  accessToken: string,
  payload: UserProfileUpdateInput
): Promise<UserProfile> {
  const res = await fetch(apiUrl("/api/v1/users/me"), {
    method: "PATCH",
    headers: authHeaders(accessToken, true),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, "Unable to update profile"));
  return res.json() as Promise<UserProfile>;
}

// === Phase 03 Citizen APIs ===

export async function fetchCitizenDashboard(accessToken: string): Promise<CitizenDashboardStats> {
  const res = await fetch(apiUrl("/api/v1/citizen/dashboard"), {
    headers: authHeaders(accessToken),
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, "Failed to load citizen dashboard"));
  return res.json() as Promise<CitizenDashboardStats>;
}

export async function fetchCitizenRecords(
  accessToken: string,
  params: { q?: string; district?: string; status?: string; page?: number; page_size?: number } = {}
): Promise<PaginatedResponse<LandRecordItem>> {
  const search = new URLSearchParams();
  if (params.q) search.set("q", params.q);
  if (params.district) search.set("district", params.district);
  if (params.status) search.set("status", params.status);
  if (params.page) search.set("page", String(params.page));
  if (params.page_size) search.set("page_size", String(params.page_size));
  const res = await fetch(apiUrl(`/api/v1/citizen/records?${search.toString()}`), {
    headers: authHeaders(accessToken),
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, "Failed to load land records"));
  return res.json() as Promise<PaginatedResponse<LandRecordItem>>;
}

export async function createCitizenRecord(
  accessToken: string,
  payload: LandRecordCreateInput
): Promise<LandRecordItem> {
  const res = await fetch(apiUrl("/api/v1/citizen/records"), {
    method: "POST",
    headers: authHeaders(accessToken, true),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, "Failed to submit land record"));
  return res.json() as Promise<LandRecordItem>;
}

export async function fetchCitizenRecordDetail(
  accessToken: string,
  recordId: number
): Promise<{ record: LandRecordItem; documents: LandDocumentItem[] }> {
  const res = await fetch(apiUrl(`/api/v1/citizen/records/${recordId}`), {
    headers: authHeaders(accessToken),
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, "Failed to load record details"));
  return res.json() as Promise<{ record: LandRecordItem; documents: LandDocumentItem[] }>;
}

export async function attachCitizenDocument(
  accessToken: string,
  recordId: number,
  payload: LandDocumentCreateInput
): Promise<LandDocumentItem> {
  const res = await fetch(apiUrl(`/api/v1/citizen/records/${recordId}/documents`), {
    method: "POST",
    headers: authHeaders(accessToken, true),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, "Document upload failed"));
  return res.json() as Promise<LandDocumentItem>;
}

export async function fetchCitizenApplications(
  accessToken: string
): Promise<PaginatedResponse<VerificationRequestItem>> {
  const res = await fetch(apiUrl("/api/v1/citizen/applications"), {
    headers: authHeaders(accessToken),
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, "Failed to load applications"));
  return res.json() as Promise<PaginatedResponse<VerificationRequestItem>>;
}

// === Phase 03 Officer APIs ===

export async function fetchOfficerDashboard(accessToken: string): Promise<OfficerDashboardStats> {
  const res = await fetch(apiUrl("/api/v1/officer/dashboard"), {
    headers: authHeaders(accessToken),
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, "Failed to load officer dashboard"));
  return res.json() as Promise<OfficerDashboardStats>;
}

export async function fetchOfficerVerifications(
  accessToken: string,
  params: {
    status?: string;
    priority?: string;
    district?: string;
    q?: string;
    assigned_only?: boolean;
  } = {}
): Promise<PaginatedResponse<VerificationRequestItem>> {
  const search = new URLSearchParams();
  if (params.status) search.set("status", params.status);
  if (params.priority) search.set("priority", params.priority);
  if (params.district) search.set("district", params.district);
  if (params.q) search.set("q", params.q);
  if (params.assigned_only) search.set("assigned_only", "true");
  const res = await fetch(apiUrl(`/api/v1/officer/verifications?${search.toString()}`), {
    headers: authHeaders(accessToken),
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, "Failed to load verification queue"));
  return res.json() as Promise<PaginatedResponse<VerificationRequestItem>>;
}

export async function fetchOfficerWorkspace(
  accessToken: string,
  requestId: number
): Promise<VerificationWorkspaceDetail> {
  const res = await fetch(apiUrl(`/api/v1/officer/verifications/${requestId}`), {
    headers: authHeaders(accessToken),
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, "Failed to open workspace"));
  return res.json() as Promise<VerificationWorkspaceDetail>;
}

export async function claimOfficerCase(
  accessToken: string,
  requestId: number
): Promise<VerificationRequestItem> {
  const res = await fetch(apiUrl(`/api/v1/officer/verifications/${requestId}/claim`), {
    method: "POST",
    headers: authHeaders(accessToken),
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, "Unable to claim case"));
  return res.json() as Promise<VerificationRequestItem>;
}

export async function decideOfficerCase(
  accessToken: string,
  requestId: number,
  payload: { action: "approve" | "reject" | "request_correction"; review_comments: string }
): Promise<VerificationRequestItem> {
  const res = await fetch(apiUrl(`/api/v1/officer/verifications/${requestId}/decision`), {
    method: "POST",
    headers: authHeaders(accessToken, true),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, "Unable to record decision"));
  return res.json() as Promise<VerificationRequestItem>;
}

// === Phase 03 Admin APIs ===

export async function fetchAdminDashboard(accessToken: string): Promise<AdminDashboardStats> {
  const res = await fetch(apiUrl("/api/v1/admin/dashboard"), {
    headers: authHeaders(accessToken),
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, "Failed to load admin dashboard"));
  return res.json() as Promise<AdminDashboardStats>;
}

export async function fetchAdminUsers(
  accessToken: string,
  params: { q?: string; role?: string; verification_status?: string; page?: number } = {}
): Promise<PaginatedResponse<UserProfile>> {
  const search = new URLSearchParams();
  if (params.q) search.set("q", params.q);
  if (params.role) search.set("role", params.role);
  if (params.verification_status) search.set("verification_status", params.verification_status);
  if (params.page) search.set("page", String(params.page));
  const res = await fetch(apiUrl(`/api/v1/admin/users?${search.toString()}`), {
    headers: authHeaders(accessToken),
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, "Failed to load user directory"));
  return res.json() as Promise<PaginatedResponse<UserProfile>>;
}

export async function authorizeUserByAdmin(
  accessToken: string,
  userId: number,
  payload: { role: UserRole; verification_status: VerificationStatus; is_active: boolean }
): Promise<UserProfile> {
  const res = await fetch(apiUrl(`/api/v1/admin/users/${userId}/authorization`), {
    method: "PATCH",
    headers: authHeaders(accessToken, true),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, "Authorization update failed"));
  return res.json() as Promise<UserProfile>;
}

export async function fetchAdminAuditLogs(
  accessToken: string,
  params: { action?: string; q?: string; page?: number } = {}
): Promise<PaginatedResponse<AuditLogItem>> {
  const search = new URLSearchParams();
  if (params.action) search.set("action", params.action);
  if (params.q) search.set("q", params.q);
  if (params.page) search.set("page", String(params.page));
  const res = await fetch(apiUrl(`/api/v1/admin/audit-logs?${search.toString()}`), {
    headers: authHeaders(accessToken),
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, "Failed to load audit logs"));
  return res.json() as Promise<PaginatedResponse<AuditLogItem>>;
}

// === Phase 03 GIS, Analytics & Notifications APIs ===

export async function fetchGisParcels(
  accessToken: string,
  params: {
    state?: string;
    district?: string;
    village?: string;
    status?: string;
    q?: string;
    include_demo?: boolean;
  } = {}
): Promise<GisParcelFeature[]> {
  const search = new URLSearchParams();
  if (params.state) search.set("state", params.state);
  if (params.district) search.set("district", params.district);
  if (params.village) search.set("village", params.village);
  if (params.status) search.set("status", params.status);
  if (params.q) search.set("q", params.q);
  search.set("include_demo", String(params.include_demo ?? false));
  const res = await fetch(apiUrl(`/api/v1/gis/parcels?${search.toString()}`), {
    headers: authHeaders(accessToken),
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, "Failed to load GIS parcels"));
  return res.json() as Promise<GisParcelFeature[]>;
}

export async function fetchLandAnalytics(
  accessToken: string,
  params: { district?: string; village?: string; date_from?: string; date_to?: string } = {}
): Promise<LandAnalyticsResponse> {
  const search = new URLSearchParams();
  if (params.district) search.set("district", params.district);
  if (params.village) search.set("village", params.village);
  if (params.date_from) search.set("date_from", params.date_from);
  if (params.date_to) search.set("date_to", params.date_to);
  const qs = search.toString();
  const res = await fetch(apiUrl(`/api/v1/gis/analytics${qs ? `?${qs}` : ""}`), {
    headers: authHeaders(accessToken),
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, "Failed to load analytics"));
  return res.json() as Promise<LandAnalyticsResponse>;
}

export async function fetchNotifications(
  accessToken: string,
  page = 1
): Promise<PaginatedResponse<NotificationItem>> {
  const res = await fetch(apiUrl(`/api/v1/notifications?page=${page}`), {
    headers: authHeaders(accessToken),
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, "Failed to load notifications"));
  return res.json() as Promise<PaginatedResponse<NotificationItem>>;
}

export async function markNotificationRead(
  accessToken: string,
  notificationId: number
): Promise<NotificationItem> {
  const res = await fetch(apiUrl(`/api/v1/notifications/${notificationId}/read`), {
    method: "PATCH",
    headers: authHeaders(accessToken),
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, "Failed to mark notification read"));
  return res.json() as Promise<NotificationItem>;
}

export async function markAllNotificationsRead(accessToken: string): Promise<void> {
  const res = await fetch(apiUrl("/api/v1/notifications/read-all"), {
    method: "POST",
    headers: authHeaders(accessToken),
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, "Failed to clear notifications"));
}

// === Phase 04 Document Intelligence APIs ===

export interface DocumentIntelligenceItem {
  id: number;
  land_record_id: number | null;
  uploaded_by_id: number;
  document_type: string;
  original_filename: string | null;
  file_name: string;
  mime_type: string;
  file_size_bytes: number;
  document_hash: string;
  storage_backend: string;
  processing_status: string;
  predicted_document_type: string | null;
  classification_confidence: number | null;
  classification_explanation: string | null;
  ocr_confidence: number | null;
  detected_languages: string[];
  review_status: string;
  uploaded_at: string;
  updated_at: string;
}

export interface DocumentCapabilities {
  storage_backend: string;
  max_upload_size_bytes: number;
  allowed_formats: string[];
  ocr: {
    tesseract_available: boolean;
    tesseract_languages: string[];
    rapidocr_available: boolean;
    paddleocr_available: boolean;
    pymupdf_available: boolean;
    opencv_available: boolean;
    missing_requirements: string[];
  };
}

export interface ProcessingJobItem {
  id: number;
  document_id: number;
  status: string;
  ocr_engine: string;
  pages_processed: number;
  preprocessing_applied: string[];
  dependency_warning: string | null;
  error_message: string | null;
  started_at: string;
  completed_at: string | null;
}

export interface OcrPageItem {
  id: number;
  page_number: number;
  ocr_engine: string;
  raw_text: string;
  confidence: number;
  detected_language: string;
  low_confidence_flag: boolean;
  preprocessing_metrics: Record<string, unknown>;
}

export interface ExtractedFieldItem {
  id: number;
  field_key: string;
  field_label: string;
  normalized_value: string | null;
  original_ocr_value: string | null;
  corrected_value: string | null;
  confidence: number;
  is_low_confidence: boolean;
  source_page: number | null;
  text_evidence: string | null;
  manually_corrected: boolean;
  updated_at: string;
}

export interface DuplicateMatchItem {
  id: number;
  source_document_id: number;
  matched_document_id: number;
  matched_filename?: string | null;
  match_category: string;
  similarity_score: number;
  match_reasons: string[];
  review_status: string;
  reviewed_by_id: number | null;
  created_at: string;
}

export interface RiskIndicatorItem {
  id: number;
  document_id: number;
  risk_category: string;
  severity: string;
  risk_score: number;
  reason: string;
  supporting_references: Array<Record<string, unknown>>;
  ocr_confidence: number;
  recommended_action: string;
  created_at: string;
}

export interface ReviewHistoryItem {
  id: number;
  document_id: number;
  reviewer_email: string;
  reviewer_role: string;
  action: string;
  field_corrections: Record<string, unknown>;
  comments: string | null;
  previous_review_status: string;
  new_review_status: string;
  created_at: string;
}

export interface ExtractedDataBundle {
  document: DocumentIntelligenceItem;
  raw_ocr_text: string | null;
  pages: OcrPageItem[];
  fields: ExtractedFieldItem[];
  duplicates: DuplicateMatchItem[];
  latest_job: ProcessingJobItem | null;
}

export interface DocumentComparisonResult {
  id: number;
  document_ids: number[];
  field_matrix: Array<{
    field_key: string;
    field_label: string;
    status: string;
    explanation: string;
    entries: Array<{
      document_id: number;
      file_name: string;
      value: string | null;
      source_page: number | null;
      confidence: number | null;
    }>;
  }>;
  summary: {
    documents_compared: number;
    exact_matches: number;
    partial_matches: number;
    conflicts: number;
    missing_information: number;
    possible_duplicate_pairs: Array<{
      document_a_id: number;
      document_b_id: number;
      reason: string;
    }>;
    disclaimer: string;
  };
  created_at: string;
}

export interface RiskAnalysisBundle {
  document_id: number;
  ocr_confidence: number;
  overall_risk_score: number;
  official_review_status: string;
  disclaimer: string;
  indicators: RiskIndicatorItem[];
}

export interface VerificationReportPayload {
  report_generated_at: string;
  document_metadata: Record<string, unknown>;
  ocr_summary: Record<string, unknown>;
  classification_summary: Record<string, unknown>;
  extracted_fields: Array<Record<string, unknown>>;
  data_consistency: Record<string, unknown>;
  risk_indicators: {
    overall_risk_score: number;
    indicator_count: number;
    indicators: Array<Record<string, unknown>>;
  };
  official_verification_status: {
    review_status: string;
    ai_determination_disclaimer: string;
    review_history: Array<Record<string, unknown>>;
  };
}

export async function fetchDocumentCapabilities(accessToken: string): Promise<DocumentCapabilities> {
  const res = await fetch(apiUrl("/api/v1/documents/capabilities"), {
    headers: authHeaders(accessToken),
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, "Failed to check OCR capabilities"));
  return res.json() as Promise<DocumentCapabilities>;
}

export function uploadBinaryDocuments(
  accessToken: string,
  files: File[],
  options: { landRecordId?: number | null; autoProcess?: boolean; preferredEngine?: string } = {},
  onProgress?: (percent: number) => void
): Promise<{ uploaded: DocumentIntelligenceItem[]; jobs: ProcessingJobItem[] }> {
  const form = new FormData();
  files.forEach((f) => form.append("files", f));
  if (options.landRecordId) {
    form.append("land_record_id", String(options.landRecordId));
  }
  form.append("auto_process", String(Boolean(options.autoProcess)));
  form.append("preferred_engine", options.preferredEngine || "auto");

  // Use XMLHttpRequest when available for real upload progress updates; fall back to fetch in jsdom/test
  if (typeof XMLHttpRequest !== "undefined" && onProgress) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("POST", apiUrl("/api/v1/documents/upload"));
      xhr.setRequestHeader("Authorization", `Bearer ${accessToken}`);
      xhr.upload.onprogress = (evt) => {
        if (evt.lengthComputable) {
          onProgress(Math.round((evt.loaded / evt.total) * 100));
        }
      };
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve(JSON.parse(xhr.responseText));
        } else {
          try {
            const body = JSON.parse(xhr.responseText);
            reject(new Error(body.detail || `Upload failed (${xhr.status})`));
          } catch {
            reject(new Error(`Upload failed (${xhr.status})`));
          }
        }
      };
      xhr.onerror = () => reject(new Error("Network error during upload."));
      xhr.send(form);
    });
  }

  return fetch(apiUrl("/api/v1/documents/upload"), {
    method: "POST",
    headers: authHeaders(accessToken),
    body: form,
  }).then(async (res) => {
    if (!res.ok) throw new Error(await extractErrorMessage(res, "Document upload failed"));
    return res.json() as Promise<{ uploaded: DocumentIntelligenceItem[]; jobs: ProcessingJobItem[] }>;
  });
}

export async function fetchDocumentsList(
  accessToken: string,
  params: {
    q?: string;
    processing_status?: string;
    document_type?: string;
    review_status?: string;
    page?: number;
    page_size?: number;
  } = {}
): Promise<PaginatedResponse<DocumentIntelligenceItem>> {
  const search = new URLSearchParams();
  if (params.q) search.set("q", params.q);
  if (params.processing_status) search.set("processing_status", params.processing_status);
  if (params.document_type) search.set("document_type", params.document_type);
  if (params.review_status) search.set("review_status", params.review_status);
  if (params.page) search.set("page", String(params.page));
  if (params.page_size) search.set("page_size", String(params.page_size));
  const res = await fetch(apiUrl(`/api/v1/documents?${search.toString()}`), {
    headers: authHeaders(accessToken),
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, "Failed to load documents"));
  return res.json() as Promise<PaginatedResponse<DocumentIntelligenceItem>>;
}

export async function fetchDocumentDetail(
  accessToken: string,
  documentId: number
): Promise<{
  document: DocumentIntelligenceItem;
  latest_job: ProcessingJobItem | null;
  review_history: ReviewHistoryItem[];
}> {
  const res = await fetch(apiUrl(`/api/v1/documents/${documentId}`), {
    headers: authHeaders(accessToken),
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, "Failed to load document detail"));
  return res.json();
}

export async function fetchDocumentPreviewBlob(
  accessToken: string,
  documentId: number
): Promise<Blob> {
  const res = await fetch(apiUrl(`/api/v1/documents/${documentId}/preview`), {
    headers: authHeaders(accessToken),
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, "Preview unavailable"));
  return res.blob();
}

export async function processDocumentJob(
  accessToken: string,
  documentId: number,
  preferredEngine: "auto" | "tesseract" | "rapidocr" = "auto"
): Promise<ProcessingJobItem> {
  const res = await fetch(apiUrl(`/api/v1/documents/${documentId}/process`), {
    method: "POST",
    headers: authHeaders(accessToken, true),
    body: JSON.stringify({ preferred_engine: preferredEngine }),
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, "Document processing failed"));
  return res.json() as Promise<ProcessingJobItem>;
}

export async function fetchExtractedDocumentData(
  accessToken: string,
  documentId: number
): Promise<ExtractedDataBundle> {
  const res = await fetch(apiUrl(`/api/v1/documents/${documentId}/extracted-data`), {
    headers: authHeaders(accessToken),
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, "Failed to load extracted data"));
  return res.json() as Promise<ExtractedDataBundle>;
}

export async function compareSelectedDocuments(
  accessToken: string,
  documentIds: number[]
): Promise<DocumentComparisonResult> {
  const res = await fetch(apiUrl("/api/v1/documents/compare"), {
    method: "POST",
    headers: authHeaders(accessToken, true),
    body: JSON.stringify({ document_ids: documentIds }),
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, "Document comparison failed"));
  return res.json() as Promise<DocumentComparisonResult>;
}

export async function fetchDocumentDuplicates(
  accessToken: string,
  documentId: number
): Promise<DuplicateMatchItem[]> {
  const res = await fetch(apiUrl(`/api/v1/documents/${documentId}/duplicates`), {
    headers: authHeaders(accessToken),
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, "Failed to load duplicates"));
  return res.json() as Promise<DuplicateMatchItem[]>;
}

export async function reviewDuplicateMatch(
  accessToken: string,
  matchId: number,
  reviewStatus: "confirmed_duplicate" | "dismissed"
): Promise<DuplicateMatchItem> {
  const res = await fetch(apiUrl(`/api/v1/documents/duplicates/${matchId}/review`), {
    method: "POST",
    headers: authHeaders(accessToken, true),
    body: JSON.stringify({ review_status: reviewStatus }),
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, "Duplicate review failed"));
  return res.json() as Promise<DuplicateMatchItem>;
}

export async function fetchDocumentRiskAnalysis(
  accessToken: string,
  documentId: number
): Promise<RiskAnalysisBundle> {
  const res = await fetch(apiUrl(`/api/v1/documents/${documentId}/risk-analysis`), {
    headers: authHeaders(accessToken),
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, "Failed to load risk analysis"));
  return res.json() as Promise<RiskAnalysisBundle>;
}

export async function submitDocumentReview(
  accessToken: string,
  documentId: number,
  payload: {
    action: "save_corrections" | "submit_for_verification" | "verify" | "request_correction" | "reject";
    field_corrections?: Record<string, string>;
    corrected_document_type?: string;
    comments?: string;
  }
): Promise<{ document: DocumentIntelligenceItem; review_entry: ReviewHistoryItem }> {
  const res = await fetch(apiUrl(`/api/v1/documents/${documentId}/review`), {
    method: "POST",
    headers: authHeaders(accessToken, true),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, "Document review failed"));
  return res.json();
}

export async function fetchVerificationReport(
  accessToken: string,
  documentId: number
): Promise<VerificationReportPayload> {
  const res = await fetch(apiUrl(`/api/v1/documents/${documentId}/report`), {
    headers: authHeaders(accessToken),
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, "Failed to generate verification report"));
  return res.json() as Promise<VerificationReportPayload>;
}

// === Phase 05 GIS Intelligence & Verification APIs ===

export interface ParcelSpatialAnalysisBundle {
  parcel: GisParcelFeature;
  spatial_engine: {
    spatial_engine_mode: string;
    postgis_enabled: boolean;
    postgis_version: string | null;
    postgis_notice: string;
  };
  projected_metrics: {
    utm_epsg: number;
    area_sq_meters: number;
    area_hectares: number;
    area_acres: number;
    perimeter_meters: number;
    geodesic_area_sq_meters: number;
    is_valid: boolean;
    validity_reason: string;
  };
  validation_issues: Array<{
    id: number;
    issue_type: string;
    severity: string;
    spatial_operation: string;
    calculation_details: Record<string, unknown>;
    evidence: string;
    recommended_action: string;
    review_status: string;
  }>;
  risk_analysis: {
    parcel_id: number;
    survey_number: string;
    spatial_data_quality: Array<Record<string, unknown>>;
    document_inconsistencies: Array<Record<string, unknown>>;
    potential_risk_indicators: Array<{
      id: number;
      risk_category: string;
      severity: string;
      explanation: string;
      spatial_evidence: Record<string, unknown>;
      related_document_id: number | null;
      review_recommendation: string;
      verification_status: string;
    }>;
    official_verification_decisions: {
      parcel_verification_status: string;
      linked_documents_count: number;
      disclaimer: string;
    };
  };
  historical_summary: {
    history_available: boolean;
    snapshot_count: number;
    difference_count: number;
  };
  linked_documents: Array<{
    id: number;
    file_name: string;
    document_type: string;
    processing_status: string;
    review_status: string;
    ocr_confidence: number | null;
  }>;
}

export interface DocumentMatchBundle {
  document_id: number;
  document_filename: string;
  extracted_summary: Record<string, string>;
  missing_fields: string[];
  is_ambiguous: boolean;
  selection_policy: string;
  candidates: Array<{
    land_record_id: number;
    survey_number: string;
    title: string;
    village: string;
    district: string;
    state: string;
    extent_acres: number;
    is_synthetic_demo: boolean;
    match_confidence: number;
    match_status: string;
    is_ambiguous: boolean;
    matched_fields: string[];
    conflicting_fields: Array<{ field: string; document_value: string; parcel_value: string }>;
    missing_fields: string[];
    selected: boolean;
  }>;
}

export interface HistoricalComparisonBundle {
  parcel_id: number;
  survey_number: string;
  history_available: boolean;
  snapshot_count: number;
  message: string;
  timeline: Array<{
    id: number;
    version_number: number;
    effective_date: string;
    owner_name: string;
    survey_number: string;
    subdivision_number: string | null;
    extent_acres: number;
    extent_hectares: number;
    land_type: string;
    document_reference: string | null;
    source_document_id: number | null;
    change_summary: string;
    is_synthetic_demo: boolean;
  }>;
  previous_record: Record<string, unknown> | null;
  current_record: Record<string, unknown> | null;
  differences: Array<{
    field_key: string;
    field_label: string;
    previous_value: string;
    current_value: string;
    change_type: string;
  }>;
}

export async function fetchParcelSpatialAnalysis(
  accessToken: string,
  parcelId: number
): Promise<ParcelSpatialAnalysisBundle> {
  const res = await fetch(apiUrl(`/api/v1/gis/parcels/${parcelId}/spatial-analysis`), {
    headers: authHeaders(accessToken),
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, "Failed to load spatial analysis"));
  return res.json() as Promise<ParcelSpatialAnalysisBundle>;
}

export async function runBulkSpatialValidation(
  accessToken: string,
  parcelId?: number
): Promise<{
  spatial_engine: ParcelSpatialAnalysisBundle["spatial_engine"];
  validated_parcel_count: number;
  total_issues_detected: number;
}> {
  const res = await fetch(apiUrl("/api/v1/gis/spatial-validation"), {
    method: "POST",
    headers: authHeaders(accessToken, true),
    body: JSON.stringify(parcelId ? { parcel_id: parcelId } : {}),
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, "Spatial validation failed"));
  return res.json();
}

export async function matchDocumentToMap(
  accessToken: string,
  documentId: number
): Promise<DocumentMatchBundle> {
  const res = await fetch(apiUrl("/api/v1/gis/document-matching"), {
    method: "POST",
    headers: authHeaders(accessToken, true),
    body: JSON.stringify({ document_id: documentId }),
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, "Document-to-map matching failed"));
  return res.json() as Promise<DocumentMatchBundle>;
}

export async function fetchHistoricalComparison(
  accessToken: string,
  parcelId: number
): Promise<HistoricalComparisonBundle> {
  const res = await fetch(apiUrl(`/api/v1/gis/historical-comparison/${parcelId}`), {
    headers: authHeaders(accessToken),
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, "Failed to load historical comparison"));
  return res.json() as Promise<HistoricalComparisonBundle>;
}

export async function submitSpatialIssuesReview(
  accessToken: string,
  parcelId: number,
  comments: string
): Promise<{ parcel_id: number; submitted_issue_count: number; status: string }> {
  const res = await fetch(apiUrl(`/api/v1/gis/risk-indicators/${parcelId}/submit-review`), {
    method: "POST",
    headers: authHeaders(accessToken, true),
    body: JSON.stringify({ comments }),
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, "Failed to submit spatial review"));
  return res.json();
}

export async function fetchSpatialVerificationSummary(
  accessToken: string,
  parcelId: number
): Promise<Record<string, unknown>> {
  const res = await fetch(apiUrl(`/api/v1/gis/parcels/${parcelId}/verification-summary`), {
    headers: authHeaders(accessToken),
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, "Failed to generate spatial summary"));
  return res.json();
}

export interface AdHocSpatialValidationResult {
  spatial_engine: ParcelSpatialAnalysisBundle["spatial_engine"];
  projected_metrics: {
    utm_epsg: number;
    area_sq_meters: number;
    area_hectares: number;
    area_acres: number;
    perimeter_meters: number;
    geodesic_area_sq_meters?: number;
    is_valid: boolean;
    validity_reason: string;
  };
  issues: Array<{
    issue_type: string;
    severity: string;
    spatial_operation?: string;
    evidence: string;
    recommended_action?: string;
    calculation_details?: Record<string, unknown>;
  }>;
}

export async function validateGeometryWkt(
  accessToken: string,
  payload: { geometry_wkt: string; declared_acres?: number | null }
): Promise<AdHocSpatialValidationResult> {
  const res = await fetch(apiUrl("/api/v1/gis/spatial-validation"), {
    method: "POST",
    headers: authHeaders(accessToken, true),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, "Geometry validation failed"));
  return res.json() as Promise<AdHocSpatialValidationResult>;
}

export async function fetchGisGeojson(
  accessToken: string,
  params: { state?: string; district?: string } = {}
): Promise<{
  type: "FeatureCollection";
  features: Array<{
    type: "Feature";
    id: number;
    geometry: Record<string, unknown>;
    properties: Record<string, unknown>;
  }>;
  spatial_engine?: ParcelSpatialAnalysisBundle["spatial_engine"];
}> {
  const search = new URLSearchParams({ include_demo: "false" });
  if (params.state) search.set("state", params.state);
  if (params.district) search.set("district", params.district);
  const res = await fetch(apiUrl(`/api/v1/gis/parcels/geojson?${search.toString()}`), {
    headers: authHeaders(accessToken),
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, "Failed to load GeoJSON layer"));
  return res.json();
}

export async function fetchSpatialRiskIndicators(
  accessToken: string,
  params: { parcel_id?: number; severity?: string; page?: number; page_size?: number } = {}
): Promise<{
  disclaimer: string;
  items: Array<Record<string, unknown>>;
  total: number;
  page: number;
  page_size: number;
}> {
  const search = new URLSearchParams();
  if (params.parcel_id !== undefined) search.set("parcel_id", String(params.parcel_id));
  if (params.severity) search.set("severity", params.severity);
  if (params.page !== undefined) search.set("page", String(params.page));
  if (params.page_size !== undefined) search.set("page_size", String(params.page_size));
  const qs = search.toString();
  const res = await fetch(apiUrl(`/api/v1/gis/risk-indicators${qs ? `?${qs}` : ""}`), {
    headers: authHeaders(accessToken),
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, "Failed to load spatial risk indicators"));
  return res.json();
}

// === Phase 06+: Document Download/Delete, Records & Safe Merge, GIS Tools, AI Land Assistant ===

export async function fetchDocumentDownloadBlob(accessToken: string, documentId: number): Promise<Blob> {
  const res = await fetch(apiUrl(`/api/v1/documents/${documentId}/download`), {
    headers: authHeaders(accessToken),
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, "Failed to download document"));
  return res.blob();
}

export async function deleteDocumentById(
  accessToken: string,
  documentId: number
): Promise<{ deleted_id: number; filename: string }> {
  const res = await fetch(apiUrl(`/api/v1/documents/${documentId}`), {
    method: "DELETE",
    headers: authHeaders(accessToken),
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, "Failed to delete document"));
  return res.json();
}

export interface RecordDuplicateCandidateItem {
  id: number;
  match_rule: string;
  match_reason: string;
  confidence_score: number;
  review_status: "pending_review" | "merged" | "confirmed_distinct" | "dismissed";
  merged_into_record_id: number | null;
  review_notes: string | null;
  created_at: string;
  reviewed_at: string | null;
  source_record: LandRecordItem;
  candidate_record: LandRecordItem;
}

export async function fetchLandRecords(
  accessToken: string,
  params: { q?: string; district?: string; village?: string; status?: string; include_archived?: boolean; page?: number; page_size?: number } = {}
): Promise<PaginatedResponse<LandRecordItem>> {
  const search = new URLSearchParams();
  if (params.q) search.set("q", params.q);
  if (params.district) search.set("district", params.district);
  if (params.village) search.set("village", params.village);
  if (params.status) search.set("status", params.status);
  if (params.include_archived) search.set("include_archived", "true");
  if (params.page !== undefined) search.set("page", String(params.page));
  if (params.page_size !== undefined) search.set("page_size", String(params.page_size));
  const qs = search.toString();
  const res = await fetch(apiUrl(`/api/v1/records${qs ? `?${qs}` : ""}`), {
    headers: authHeaders(accessToken),
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, "Failed to load land records"));
  return res.json() as Promise<PaginatedResponse<LandRecordItem>>;
}

export async function fetchLandRecordDetailById(
  accessToken: string,
  recordId: number
): Promise<{ record: LandRecordItem; documents: LandDocumentItem[] }> {
  const res = await fetch(apiUrl(`/api/v1/records/${recordId}`), {
    headers: authHeaders(accessToken),
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, "Failed to load land record detail"));
  return res.json();
}

export async function updateLandRecordById(
  accessToken: string,
  recordId: number,
  payload: {
    title?: string;
    subdivision_number?: string;
    taluk?: string;
    village?: string;
    ownership_summary?: string;
    geometry?: string;
  }
): Promise<LandRecordItem> {
  const res = await fetch(apiUrl(`/api/v1/records/${recordId}`), {
    method: "PATCH",
    headers: authHeaders(accessToken, true),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, "Failed to update land record"));
  return res.json() as Promise<LandRecordItem>;
}

export async function fetchRecordDuplicates(
  accessToken: string
): Promise<RecordDuplicateCandidateItem[]> {
  const res = await fetch(apiUrl("/api/v1/records/duplicates"), {
    headers: authHeaders(accessToken),
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, "Failed to load duplicate records"));
  return res.json() as Promise<RecordDuplicateCandidateItem[]>;
}

export async function scanRecordDuplicates(
  accessToken: string
): Promise<RecordDuplicateCandidateItem[]> {
  const res = await fetch(apiUrl("/api/v1/records/duplicates/scan"), {
    method: "POST",
    headers: authHeaders(accessToken),
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, "Failed to scan duplicate records"));
  return res.json() as Promise<RecordDuplicateCandidateItem[]>;
}

export async function reviewRecordDuplicate(
  accessToken: string,
  candidateId: number,
  payload: {
    action: "confirm_distinct" | "dismiss" | "merge_into_primary";
    primary_record_id?: number;
    notes?: string;
  }
): Promise<RecordDuplicateCandidateItem> {
  const res = await fetch(apiUrl(`/api/v1/records/duplicates/${candidateId}/review`), {
    method: "POST",
    headers: authHeaders(accessToken, true),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, "Failed to review duplicate candidate"));
  return res.json() as Promise<RecordDuplicateCandidateItem>;
}

export async function calculateSpatialDistance(
  accessToken: string,
  payload: {
    parcel_id_a?: number;
    parcel_id_b?: number;
    lat1?: number;
    lng1?: number;
    lat2?: number;
    lng2?: number;
  }
): Promise<{
  spatial_engine: ParcelSpatialAnalysisBundle["spatial_engine"];
  source_label: string;
  target_label: string;
  utm_epsg: number;
  boundary_distance_meters: number;
  boundary_distance_km: number;
  centroid_geodesic_meters: number;
  intersects: boolean;
}> {
  const res = await fetch(apiUrl("/api/v1/gis/tools/distance"), {
    method: "POST",
    headers: authHeaders(accessToken, true),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, "Distance calculation failed"));
  return res.json();
}

export async function checkPointInPolygon(
  accessToken: string,
  payload: { lat: number; lng: number; geometry_wkt?: string; include_demo?: boolean }
): Promise<{
  spatial_engine: ParcelSpatialAnalysisBundle["spatial_engine"];
  point: { lat: number; lng: number };
  inside_target_polygon: boolean;
  matched_parcels: Array<{
    parcel_id: number;
    survey_number: string;
    title: string;
    district: string;
    village: string;
    verification_status: string;
  }>;
}> {
  const res = await fetch(apiUrl("/api/v1/gis/tools/point-in-polygon"), {
    method: "POST",
    headers: authHeaders(accessToken, true),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, "Point-in-polygon check failed"));
  return res.json();
}

export async function checkPolygonIntersection(
  accessToken: string,
  payload: {
    parcel_id_a?: number;
    parcel_id_b?: number;
    geometry_wkt_a?: string;
    geometry_wkt_b?: string;
  }
): Promise<{
  spatial_engine: ParcelSpatialAnalysisBundle["spatial_engine"];
  geometry_a_label: string;
  geometry_b_label: string;
  intersects: boolean;
  overlaps: boolean;
  contains: boolean;
  utm_epsg: number;
  intersection_area_sq_meters: number;
  intersection_area_acres: number;
  percent_of_a: number;
  percent_of_b: number;
  intersection_geojson: Record<string, unknown> | null;
}> {
  const res = await fetch(apiUrl("/api/v1/gis/tools/intersection"), {
    method: "POST",
    headers: authHeaders(accessToken, true),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, "Intersection check failed"));
  return res.json();
}

export async function importGeoJsonBoundary(
  accessToken: string,
  payload: { geojson: Record<string, unknown>; land_record_id?: number; declared_acres?: number }
): Promise<{
  spatial_engine: ParcelSpatialAnalysisBundle["spatial_engine"];
  wkt: string;
  projected_metrics: AdHocSpatialValidationResult["projected_metrics"];
  variance_vs_declared_percent: number | null;
  attached_to_record_id: number | null;
}> {
  const res = await fetch(apiUrl("/api/v1/gis/import/geojson"), {
    method: "POST",
    headers: authHeaders(accessToken, true),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, "GeoJSON validation/import failed"));
  return res.json();
}

export interface AiSourceReference {
  title: string;
  authority: string;
  url: string;
  retrieved_date: string;
}

export interface AiStatusResponse {
  external_ai_configured: boolean;
  provider_name: string;
  model: string;
  offline_rag_ready: boolean;
  privacy_mode: string;
  external_private_data_policy: string;
  supported_languages: string[];
}

export interface AiMessageItem {
  id: number;
  role: "user" | "assistant";
  content: string;
  provider_used?: string;
  source_references?: AiSourceReference[];
  private_records_used?: boolean;
  created_at: string;
}

export interface AiConversationSummary {
  id: number;
  title: string;
  language: string;
  created_at: string;
  updated_at: string;
}

export interface AiConversationDetail extends AiConversationSummary {
  messages: AiMessageItem[];
}

export interface AiChatResponse {
  conversation_id: number;
  conversation_title: string;
  language: string;
  provider_used: string;
  private_records_processed_locally_only: boolean;
  external_ai_received_private_data: boolean;
  disclaimer: string;
  user_message: AiMessageItem;
  assistant_message: AiMessageItem;
}

export async function fetchAiStatus(accessToken: string): Promise<AiStatusResponse> {
  const res = await fetch(apiUrl("/api/v1/ai/status"), { headers: authHeaders(accessToken) });
  if (!res.ok) throw new Error(await extractErrorMessage(res, "Failed to load AI status"));
  return res.json() as Promise<AiStatusResponse>;
}

export async function fetchAiSources(accessToken: string): Promise<AiSourceReference[]> {
  const res = await fetch(apiUrl("/api/v1/ai/sources"), { headers: authHeaders(accessToken) });
  if (!res.ok) throw new Error(await extractErrorMessage(res, "Failed to load AI sources"));
  return res.json() as Promise<AiSourceReference[]>;
}

export async function fetchAiConversations(accessToken: string): Promise<AiConversationSummary[]> {
  const res = await fetch(apiUrl("/api/v1/ai/conversations"), { headers: authHeaders(accessToken) });
  if (!res.ok) throw new Error(await extractErrorMessage(res, "Failed to load conversations"));
  return res.json() as Promise<AiConversationSummary[]>;
}

export async function fetchAiConversationDetail(
  accessToken: string,
  conversationId: number
): Promise<AiConversationDetail> {
  const res = await fetch(apiUrl(`/api/v1/ai/conversations/${conversationId}`), {
    headers: authHeaders(accessToken),
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, "Failed to load conversation detail"));
  return res.json() as Promise<AiConversationDetail>;
}

export async function deleteAiConversation(
  accessToken: string,
  conversationId: number
): Promise<void> {
  const res = await fetch(apiUrl(`/api/v1/ai/conversations/${conversationId}`), {
    method: "DELETE",
    headers: authHeaders(accessToken),
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, "Failed to delete conversation"));
}

export async function sendAiChatMessage(
  accessToken: string,
  payload: {
    message: string;
    conversation_id?: number;
    language?: "auto" | "en" | "ta";
    include_my_records_locally?: boolean;
    use_external_ai?: boolean;
  }
): Promise<AiChatResponse> {
  const res = await fetch(apiUrl("/api/v1/ai/chat"), {
    method: "POST",
    headers: authHeaders(accessToken, true),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, "AI assistant request failed"));
  return res.json() as Promise<AiChatResponse>;
}
