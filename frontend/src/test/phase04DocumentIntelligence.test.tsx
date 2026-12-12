import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppRoutes } from "../App";
import { AuthProvider } from "../context/AuthContext";
import type { UserRole } from "../services/api";

function seedSession(role: UserRole) {
  window.localStorage.setItem(
    "landtrace_auth_session_v1",
    JSON.stringify({
      accessToken: "valid.access.token",
      refreshToken: "valid.refresh.token",
      rememberMe: true,
      user: {
        id: 10,
        full_name: `Test ${role}`,
        email: `${role}@example.com`,
        mobile_number: "+919876543210",
        state: "Tamil Nadu",
        district: "Chennai",
        role,
        requested_role: role,
        verification_status: "verified",
        is_active: true,
        last_login_at: null,
        created_at: new Date().toISOString(),
      },
    })
  );
}

function mockPhase04Api(role: UserRole) {
  vi.spyOn(globalThis, "fetch").mockImplementation((input, init) => {
    const url = String(input);
    const method = (init?.method || "GET").toUpperCase();

    if (url.includes("/api/v1/users/me")) {
      return Promise.resolve(
        new Response(
          JSON.stringify({
            id: 10,
            full_name: `Test ${role}`,
            email: `${role}@example.com`,
            mobile_number: "+919876543210",
            state: "Tamil Nadu",
            district: "Chennai",
            role,
            requested_role: role,
            verification_status: "verified",
            is_active: true,
            last_login_at: null,
            created_at: new Date().toISOString(),
          }),
          { status: 200 }
        )
      );
    }

    if (url.includes("/api/v1/documents/capabilities")) {
      return Promise.resolve(
        new Response(
          JSON.stringify({
            storage_backend: "local",
            max_upload_size_bytes: 15728640,
            allowed_formats: ["pdf", "jpg", "jpeg", "png", "tiff"],
            ocr: {
              tesseract_available: false,
              tesseract_languages: [],
              rapidocr_available: true,
              paddleocr_available: false,
              pymupdf_available: true,
              opencv_available: true,
              missing_requirements: ["Tesseract OCR binary is not installed."],
            },
          }),
          { status: 200 }
        )
      );
    }

    if (url.includes("/api/v1/citizen/records")) {
      return Promise.resolve(
        new Response(JSON.stringify({ items: [], total: 0, page: 1, page_size: 12 }), {
          status: 200,
        })
      );
    }

    if (url.includes("/api/v1/documents/1/preview")) {
      return Promise.resolve(new Response(new Blob(["%PDF-1.4"], { type: "application/pdf" }), { status: 200 }));
    }

    if (url.includes("/api/v1/documents/1/extracted-data")) {
      return Promise.resolve(
        new Response(
          JSON.stringify({
            document: {
              id: 1,
              land_record_id: null,
              uploaded_by_id: 10,
              document_type: "patta",
              original_filename: "patta_chennai.pdf",
              file_name: "patta_chennai.pdf",
              mime_type: "application/pdf",
              file_size_bytes: 4096,
              document_hash: "abcdef1234567890",
              storage_backend: "local",
              processing_status: "completed",
              predicted_document_type: "patta",
              classification_confidence: 0.85,
              classification_explanation: "Matched Patta / பட்டா header",
              ocr_confidence: 0.94,
              detected_languages: ["en", "ta"],
              review_status: "unreviewed",
              uploaded_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            },
            raw_ocr_text: "PATTA EXTRACT\nSurvey No: 108/2A",
            pages: [
              {
                id: 1,
                page_number: 1,
                ocr_engine: "pymupdf_unicode_text",
                raw_text: "PATTA EXTRACT\nSurvey No: 108/2A",
                confidence: 0.98,
                detected_language: "en,ta",
                low_confidence_flag: false,
                preprocessing_metrics: {},
              },
            ],
            fields: [
              {
                id: 1,
                field_key: "survey_number",
                field_label: "Survey Number",
                normalized_value: "108/2A",
                original_ocr_value: "108/2A",
                corrected_value: null,
                confidence: 0.95,
                is_low_confidence: false,
                source_page: 1,
                text_evidence: "Survey No: 108/2A",
                manually_corrected: false,
                updated_at: new Date().toISOString(),
              },
            ],
            duplicates: [],
            latest_job: null,
          }),
          { status: 200 }
        )
      );
    }

    if (url.includes("/api/v1/documents/1/risk-analysis")) {
      return Promise.resolve(
        new Response(
          JSON.stringify({
            document_id: 1,
            ocr_confidence: 0.94,
            overall_risk_score: 0.08,
            official_review_status: "unreviewed",
            disclaimer: "Risk scores are advisory and NOT legal proof of fraud.",
            indicators: [],
          }),
          { status: 200 }
        )
      );
    }

    if (url.includes("/api/v1/documents/1/report")) {
      return Promise.resolve(
        new Response(
          JSON.stringify({
            report_generated_at: new Date().toISOString(),
            document_metadata: { id: 1 },
            ocr_summary: {
              processing_status: "completed",
              ocr_engine: "pymupdf_unicode_text",
              average_ocr_confidence: 0.94,
            },
            classification_summary: {
              predicted_document_type: "patta",
              explanation: "Matched Patta header",
            },
            extracted_fields: [
              {
                field_label: "Survey Number",
                effective_value: "108/2A",
                original_ocr_value: "108/2A",
                confidence: 0.95,
                source_page: 1,
              },
            ],
            data_consistency: {},
            risk_indicators: { overall_risk_score: 0.08, indicator_count: 0, indicators: [] },
            official_verification_status: {
              review_status: "unreviewed",
              ai_determination_disclaimer: "AI does not conclusively verify ownership.",
              review_history: [],
            },
          }),
          { status: 200 }
        )
      );
    }

    if (url.includes("/api/v1/documents/compare") && method === "POST") {
      return Promise.resolve(
        new Response(
          JSON.stringify({
            id: 1,
            document_ids: [1, 2],
            field_matrix: [
              {
                field_key: "survey_number",
                field_label: "Survey Number",
                status: "exact_match",
                explanation: "Matches across documents.",
                entries: [
                  { document_id: 1, file_name: "patta_chennai.pdf", value: "108/2A", source_page: 1, confidence: 0.95 },
                  { document_id: 2, file_name: "sale_deed.pdf", value: "108/2A", source_page: 1, confidence: 0.92 },
                ],
              },
            ],
            summary: {
              documents_compared: 2,
              exact_matches: 1,
              partial_matches: 0,
              conflicts: 0,
              missing_information: 8,
              possible_duplicate_pairs: [],
              disclaimer: "Differences require human review.",
            },
            created_at: new Date().toISOString(),
          }),
          { status: 200 }
        )
      );
    }

    if (url.includes("/api/v1/documents/1/review") && method === "POST") {
      return Promise.resolve(
        new Response(
          JSON.stringify({
            document: {
              id: 1,
              land_record_id: null,
              uploaded_by_id: 10,
              document_type: "patta",
              original_filename: "patta_chennai.pdf",
              file_name: "patta_chennai.pdf",
              mime_type: "application/pdf",
              file_size_bytes: 4096,
              document_hash: "abcdef1234567890",
              storage_backend: "local",
              processing_status: "completed",
              predicted_document_type: "patta",
              classification_confidence: 0.85,
              classification_explanation: "Matched Patta",
              ocr_confidence: 0.94,
              detected_languages: ["en", "ta"],
              review_status: "verified",
              uploaded_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            },
            review_entry: {
              id: 1,
              document_id: 1,
              reviewer_email: `${role}@example.com`,
              reviewer_role: role,
              action: "verify",
              field_corrections: {},
              comments: "Verified.",
              previous_review_status: "unreviewed",
              new_review_status: "verified",
              created_at: new Date().toISOString(),
            },
          }),
          { status: 200 }
        )
      );
    }

    if (url.includes("/api/v1/documents/1")) {
      return Promise.resolve(
        new Response(
          JSON.stringify({
            document: {
              id: 1,
              land_record_id: null,
              uploaded_by_id: 10,
              document_type: "patta",
              original_filename: "patta_chennai.pdf",
              file_name: "patta_chennai.pdf",
              mime_type: "application/pdf",
              file_size_bytes: 4096,
              document_hash: "abcdef1234567890",
              storage_backend: "local",
              processing_status: "completed",
              predicted_document_type: "patta",
              classification_confidence: 0.85,
              classification_explanation: "Matched Patta",
              ocr_confidence: 0.94,
              detected_languages: ["en", "ta"],
              review_status: "unreviewed",
              uploaded_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            },
            latest_job: null,
            review_history: [],
          }),
          { status: 200 }
        )
      );
    }

    if (url.includes("/api/v1/documents")) {
      return Promise.resolve(
        new Response(
          JSON.stringify({
            items: [
              {
                id: 1,
                land_record_id: null,
                uploaded_by_id: 10,
                document_type: "patta",
                original_filename: "patta_chennai.pdf",
                file_name: "patta_chennai.pdf",
                mime_type: "application/pdf",
                file_size_bytes: 4096,
                document_hash: "abcdef1234567890",
                storage_backend: "local",
                processing_status: "completed",
                predicted_document_type: "patta",
                classification_confidence: 0.85,
                classification_explanation: "Matched Patta / பட்டா header",
                ocr_confidence: 0.94,
                detected_languages: ["en", "ta"],
                review_status: "unreviewed",
                uploaded_at: new Date().toISOString(),
                updated_at: new Date().toISOString(),
              },
              {
                id: 2,
                land_record_id: null,
                uploaded_by_id: 10,
                document_type: "sale_deed",
                original_filename: "sale_deed.pdf",
                file_name: "sale_deed.pdf",
                mime_type: "application/pdf",
                file_size_bytes: 5120,
                document_hash: "1234567890abcdef",
                storage_backend: "local",
                processing_status: "completed",
                predicted_document_type: "sale_deed",
                classification_confidence: 0.88,
                classification_explanation: "Matched Sale Deed",
                ocr_confidence: 0.92,
                detected_languages: ["en"],
                review_status: "unreviewed",
                uploaded_at: new Date().toISOString(),
                updated_at: new Date().toISOString(),
              },
            ],
            total: 2,
            page: 1,
            page_size: 15,
          }),
          { status: 200 }
        )
      );
    }

    return Promise.resolve(new Response("{}", { status: 404 }));
  });
}

function renderAt(route: string) {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={[route]}>
        <AppRoutes />
      </MemoryRouter>
    </AuthProvider>
  );
}

describe("Phase 04 AI Document Intelligence UI", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    vi.restoreAllMocks();
    if (!URL.createObjectURL) {
      URL.createObjectURL = () => "blob:mock-preview";
    }
    if (!URL.revokeObjectURL) {
      URL.revokeObjectURL = () => {};
    }
  });

  it("renders Document Upload Center and OCR Extraction Workspace", async () => {
    seedSession("citizen");
    mockPhase04Api("citizen");

    renderAt("/documents/upload");
    expect(await screen.findByRole("heading", { name: "Document Intelligence" })).toBeInTheDocument();
    const matches = await screen.findAllByText("patta_chennai.pdf");
    expect(matches.length).toBeGreaterThanOrEqual(1);

    cleanup();
    renderAt("/documents/ocr?doc=1");
    expect(
      await screen.findByText("OCR & Structured Land Entity Workspace")
    ).toBeInTheDocument();
    expect(await screen.findByDisplayValue("108/2A")).toBeInTheDocument();
  });

  it("renders Multi-Document Comparison and compares two selected documents", async () => {
    seedSession("citizen");
    mockPhase04Api("citizen");

    renderAt("/documents/compare");
    expect(await screen.findByText("Multi-Document Comparison Engine")).toBeInTheDocument();

    const checkboxes = await screen.findAllByRole("checkbox");
    fireEvent.click(checkboxes[0]);
    fireEvent.click(checkboxes[1]);
    fireEvent.click(screen.getByRole("button", { name: /Compare \(2\)/i }));

    expect(await screen.findByText("Compared 2 Documents")).toBeInTheDocument();
    expect(screen.getByText("EXACT MATCH")).toBeInTheDocument();
  });

  it("renders Human Verification Workspace for Officer and Verification Report Viewer", async () => {
    seedSession("revenue_officer");
    mockPhase04Api("revenue_officer");

    renderAt("/documents/review?doc=1");
    expect(await screen.findByText("Human Verification Workspace")).toBeInTheDocument();
    const verifyBtn = await screen.findByRole("button", { name: /Verify Document/i });
    fireEvent.click(verifyBtn);

    await waitFor(() => {
      expect(screen.getByText(/Recorded 'verify' in immutable review history/i)).toBeInTheDocument();
    });

    cleanup();
    renderAt("/documents/report?doc=1");
    expect(await screen.findByText("Explainable Verification Report")).toBeInTheDocument();
    expect(
      await screen.findByText(/AI does not conclusively verify ownership/i)
    ).toBeInTheDocument();
  });
});
