import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppRoutes } from "../App";
import { AuthProvider } from "../context/AuthContext";

function renderAppAt(initialRoute: string) {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={[initialRoute]}>
        <AppRoutes />
      </MemoryRouter>
    </AuthProvider>
  );
}

describe("Phase 02 Authentication & Geospatial Experience", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it("renders Landing Page with live architecture preview and auth links", () => {
    renderAppAt("/");
    expect(screen.getByText(/AI-Powered Geospatial/i)).toBeInTheDocument();
    expect(screen.getByText("Spatial Indexing & Boundary Validation")).toBeInTheDocument();

    // Switching architecture engine inspection tabs works cleanly with zero demo parcel arrays
    fireEvent.click(screen.getByRole("tab", { name: "AI OCR" }));
    expect(screen.getByText("Multi-Engine OCR & Field Extraction")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "WORKBENCH" }));
    expect(screen.getByText("Projected Area & Overlap Verification")).toBeInTheDocument();

    const signInLinks = screen.getAllByRole("link", { name: "Sign In" });
    expect(signInLinks.length).toBeGreaterThanOrEqual(1);
    expect(signInLinks[0]).toHaveAttribute("href", "/login");
    const registerLinks = screen.getAllByRole("link", { name: "Register" });
    expect(registerLinks.length).toBeGreaterThanOrEqual(1);
    expect(registerLinks[0]).toHaveAttribute("href", "/register");
  });

  it("supports Login validation, password visibility toggle, and authenticated redirect", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
      const url = String(input);
      if (url.includes("/api/v1/auth/login")) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              access_token: "access.jwt.token",
              refresh_token: "refresh.jwt.token",
              token_type: "bearer",
              expires_in: 900,
              user: {
                id: 1,
                full_name: "Ananya Deshmukh",
                email: "ananya@example.com",
                mobile_number: "+919876543210",
                state: "Karnataka",
                district: "Bengaluru Urban",
                role: "citizen",
                requested_role: "citizen",
                verification_status: "verified",
                is_active: true,
                last_login_at: null,
                created_at: new Date().toISOString(),
              },
            }),
            { status: 200 }
          )
        );
      }
      return Promise.resolve(new Response("{}", { status: 404 }));
    });

    renderAppAt("/login");
    expect(
      screen.getByRole("img", { name: /Animated cadastral survey parcel map illustration/i })
    ).toBeInTheDocument();

    // Password visibility toggle
    const pwInput = screen.getByLabelText("Password") as HTMLInputElement;
    expect(pwInput.type).toBe("password");
    fireEvent.click(screen.getByRole("button", { name: "Show password" }));
    expect(pwInput.type).toBe("text");

    // Validation on empty submission
    fireEvent.click(screen.getByRole("button", { name: /Sign In to Registry/i }));
    expect(screen.getByText("Email address is required.")).toBeInTheDocument();
    expect(screen.getByText("Password is required.")).toBeInTheDocument();

    // Valid login submits and lands on /dashboard
    fireEvent.change(screen.getByLabelText("Email Address"), {
      target: { value: "ananya@example.com" },
    });
    fireEvent.change(pwInput, {
      target: { value: "StrongPass#2026" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Sign In to Registry/i }));

    expect(await screen.findByText("Ananya Deshmukh")).toBeInTheDocument();
    expect(screen.getByText("CITIZEN")).toBeInTheDocument();
  });

  it("validates registration, displays officer verification notice, and registers account", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
      const url = String(input);
      if (url.includes("/api/v1/auth/register")) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              message:
                "Account created with Citizen access. Your Revenue Officer request is pending administrative verification.",
              user: {
                id: 2,
                full_name: "Vikram Rao",
                email: "vikram@example.com",
                mobile_number: "+919811122233",
                state: "Maharashtra",
                district: "Pune",
                role: "citizen",
                requested_role: "revenue_officer",
                verification_status: "pending_verification",
                is_active: true,
                last_login_at: null,
                created_at: new Date().toISOString(),
              },
            }),
            { status: 201 }
          )
        );
      }
      return Promise.resolve(new Response("{}", { status: 404 }));
    });

    renderAppAt("/register");

    // Select Revenue Officer shows governance notice
    fireEvent.click(screen.getByRole("button", { name: /Revenue Officer/i }));
    expect(screen.getByText(/Governance Notice:/i)).toBeInTheDocument();

    // Cascading State -> District update
    fireEvent.change(screen.getByLabelText("State / UT"), {
      target: { value: "Maharashtra" },
    });
    const districtSelect = screen.getByLabelText("District") as HTMLSelectElement;
    expect(districtSelect.value).toBe("Mumbai Suburban");
    fireEvent.change(districtSelect, { target: { value: "Pune" } });

    fireEvent.change(screen.getByLabelText("Full Name"), {
      target: { value: "Vikram Rao" },
    });
    fireEvent.change(screen.getByLabelText("Email Address"), {
      target: { value: "vikram@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Mobile Number"), {
      target: { value: "+919811122233" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "LandTrace#2026Auth!" },
    });
    fireEvent.change(screen.getByLabelText("Confirm Password"), {
      target: { value: "LandTrace#2026Auth!" },
    });
    fireEvent.click(screen.getByRole("checkbox"));

    fireEvent.click(screen.getByRole("button", { name: /Register Account/i }));

    expect(await screen.findByText("Registration Complete")).toBeInTheDocument();
    expect(screen.getByText("PENDING VERIFICATION")).toBeInTheDocument();
  });

  it("completes the 2-step Forgot Password recovery workflow", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
      const url = String(input);
      if (url.includes("/api/v1/auth/forgot-password")) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              message: "Reset token issued.",
              delivery_mode: "development_preview",
              dev_reset_token: "reset-token-1234567890-abcdef",
            }),
            { status: 200 }
          )
        );
      }
      if (url.includes("/api/v1/auth/reset-password")) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              message: "Password updated successfully. You may now sign in.",
            }),
            { status: 200 }
          )
        );
      }
      return Promise.resolve(new Response("{}", { status: 404 }));
    });

    renderAppAt("/forgot-password");

    fireEvent.change(screen.getByLabelText("Registered Email Address"), {
      target: { value: "rohan@example.com" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Request Reset Token/i }));

    await waitFor(() => {
      expect(screen.getByLabelText("Reset Token")).toHaveValue(
        "reset-token-1234567890-abcdef"
      );
    });

    fireEvent.change(screen.getByLabelText("New Password"), {
      target: { value: "UpdatedGeo#2026Pass!" },
    });
    fireEvent.change(screen.getByLabelText("Confirm New Password"), {
      target: { value: "UpdatedGeo#2026Pass!" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Confirm Password Reset/i }));

    expect(
      await screen.findByText("Password updated successfully. You may now sign in.")
    ).toBeInTheDocument();
  });
});
