import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppRoutes } from "../App";
import { AuthProvider } from "../context/AuthContext";

function seedCitizenSession() {
  window.localStorage.setItem("landtrace_onboarding_seen_v1_10", "1");
  window.localStorage.setItem(
    "landtrace_auth_session_v1",
    JSON.stringify({
      accessToken: "valid.access.token",
      refreshToken: "valid.refresh.token",
      rememberMe: true,
      user: {
        id: 10,
        full_name: "Meera Citizen",
        email: "meera@example.com",
        mobile_number: "+919876543210",
        state: "Tamil Nadu",
        district: "Chennai",
        role: "citizen",
        requested_role: "citizen",
        verification_status: "verified",
        is_active: true,
        last_login_at: null,
        created_at: new Date().toISOString(),
      },
    })
  );
}

function mockCoreApi() {
  vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
    const url = String(input);
    if (url.includes("/api/v1/users/me")) {
      return Promise.resolve(
        new Response(
          JSON.stringify({
            id: 10,
            full_name: "Meera Citizen",
            email: "meera@example.com",
            mobile_number: "+919876543210",
            state: "Tamil Nadu",
            district: "Chennai",
            role: "citizen",
            requested_role: "citizen",
            verification_status: "verified",
            is_active: true,
            last_login_at: null,
            created_at: new Date().toISOString(),
          }),
          { status: 200 }
        )
      );
    }
    if (url.includes("/api/v1/health")) {
      return Promise.resolve(
        new Response(
          JSON.stringify({
            status: "healthy",
            service: "LandTrace AI",
            version: "0.4.0",
            timestamp: new Date().toISOString(),
            database: {
              backend: "postgresql",
              url_redacted: "postgresql://***",
              postgis_enabled: true,
              postgis_version: "3.4.3",
              fallback_active: false,
              fallback_reason: null,
              default_srid: 4326,
            },
            architecture: { api_version: "v1", environment: "test", parcel_count: 0 },
          }),
          { status: 200 }
        )
      );
    }
    if (url.includes("/api/v1/notifications")) {
      return Promise.resolve(
        new Response(
          JSON.stringify({
            items: [
              {
                id: 1,
                user_id: 10,
                title: "OCR Complete",
                message: "Patta scan processed cleanly.",
                category: "document",
                is_read: false,
                created_at: new Date().toISOString(),
              },
            ],
            total: 1,
            page: 1,
            page_size: 12,
          }),
          { status: 200 }
        )
      );
    }
    if (url.includes("/api/v1/records/duplicates")) {
      return Promise.resolve(new Response("[]", { status: 200 }));
    }
    if (url.includes("/api/v1/records")) {
      return Promise.resolve(
        new Response(JSON.stringify({ items: [], total: 0, page: 1, page_size: 40 }), { status: 200 })
      );
    }
    if (url.includes("/api/v1/ai/status")) {
      return Promise.resolve(
        new Response(
          JSON.stringify({
            external_ai_configured: false,
            provider_name: "Offline Verified TN/India RAG",
            model: "local-rag-v1",
            offline_rag_ready: true,
            privacy_mode: "strict_local_private_records",
            external_private_data_policy: "never_sent_without_explicit_consent",
            supported_languages: ["en", "ta"],
          }),
          { status: 200 }
        )
      );
    }
    if (url.includes("/api/v1/ai/sources")) {
      return Promise.resolve(
        new Response(
          JSON.stringify([
            {
              title: "Patta, Chitta & Tamil Nilam Land Ownership Extracts",
              authority: "Govt. of Tamil Nadu",
              url: "https://eservices.tn.gov.in",
              retrieved_date: "2026-12-10",
            },
          ]),
          { status: 200 }
        )
      );
    }
    if (url.includes("/api/v1/ai/conversations")) {
      return Promise.resolve(new Response("[]", { status: 200 }));
    }
    if (url.includes("/api/v1/ai/chat")) {
      return Promise.resolve(
        new Response(
          JSON.stringify({
            conversation_id: 55,
            conversation_title: "Patta query",
            language: "en",
            provider_used: "offline_rag",
            private_records_processed_locally_only: false,
            external_ai_received_private_data: false,
            disclaimer: "General guidance only.",
            user_message: { id: 1, role: "user", content: "Explain Patta", created_at: new Date().toISOString() },
            assistant_message: {
              id: 2,
              role: "assistant",
              content: "Patta is a Tamil Nadu land revenue record.",
              provider_used: "offline_rag",
              source_references: [
                {
                  title: "Patta & Chitta",
                  authority: "Govt of TN",
                  url: "https://eservices.tn.gov.in",
                  retrieved_date: "2026-12-10",
                },
              ],
              private_records_used: false,
              created_at: new Date().toISOString(),
            },
          }),
          { status: 200 }
        )
      );
    }
    return Promise.resolve(new Response("{}", { status: 404 }));
  });
}

describe("Phase 06 New Modules, AI Land Assistant & Floating Drawer", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it("renders Land Records module and floating AI Assistant button", async () => {
    seedCitizenSession();
    mockCoreApi();
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={["/land-records"]}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );

    expect(await screen.findByText("Registered Holdings (0)")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Scan Duplicates/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Open AI Land Assistant/i })).toBeInTheDocument();
  });

  it("submits question on full AI Assistant page and displays source-grounded answer", async () => {
    seedCitizenSession();
    mockCoreApi();
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={["/assistant"]}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );

    expect(await screen.findByText(/Strict Privacy Isolation/i)).toBeInTheDocument();
    const input = screen.getByPlaceholderText(/Ask a land question in English/i);
    fireEvent.change(input, { target: { value: "Explain Patta" } });
    fireEvent.click(screen.getByRole("button", { name: /Ask Assistant/i }));

    await waitFor(() => {
      expect(screen.getByText(/Patta is a Tamil Nadu land revenue record/i)).toBeInTheDocument();
    });
  });

  it("renders Notifications and Profile & Settings modules for any authenticated role", async () => {
    seedCitizenSession();
    mockCoreApi();
    const { unmount } = render(
      <AuthProvider>
        <MemoryRouter initialEntries={["/notifications"]}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );
    expect(await screen.findByText("OCR Complete")).toBeInTheDocument();
    unmount();

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={["/profile"]}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );
    expect(await screen.findByDisplayValue("Meera Citizen")).toBeInTheDocument();
    expect(screen.getByText(/Local DB Isolation/i)).toBeInTheDocument();
  });
});
