import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppRoutes } from "../App";
import { AuthProvider } from "../context/AuthContext";
import { BackendWarmupTimeoutError, warmupBackendHealth } from "../services/api";

function renderAppAt(route: string) {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={[route]}>
        <AppRoutes />
      </MemoryRouter>
    </AuthProvider>
  );
}

describe("Render Free Tier backend cold-start health warm-up", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("recovers cleanly after 502, 503, and network errors on GET /api/v1/health", async () => {
    let attempts = 0;
    const onWaking = vi.fn();

    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
      const url = String(input);
      expect(url).toContain("/api/v1/health");
      attempts += 1;
      if (attempts === 1) {
        return Promise.resolve(new Response("Bad Gateway", { status: 502 }));
      }
      if (attempts === 2) {
        return Promise.resolve(new Response("Service Unavailable", { status: 503 }));
      }
      if (attempts === 3) {
        return Promise.reject(new TypeError("Failed to fetch"));
      }
      return Promise.resolve(
        new Response(
          JSON.stringify({ status: "healthy", service: "LandTrace AI", version: "0.6.0" }),
          { status: 200 }
        )
      );
    });

    const result = await warmupBackendHealth({
      maxWaitMs: 5_000,
      attemptTimeoutMs: 500,
      initialDelayMs: 10,
      maxDelayMs: 20,
      onWaking,
    });

    expect(result.status).toBe("healthy");
    expect(fetchSpy).toHaveBeenCalledTimes(4);
    expect(onWaking).toHaveBeenCalledTimes(3);
  });

  it("throws BackendWarmupTimeoutError when per-attempt requests time out until maxWaitMs", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation((_input, init) => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener(
          "abort",
          () => reject(new DOMException("Aborted", "AbortError")),
          { once: true }
        );
      });
    });

    await expect(
      warmupBackendHealth({
        maxWaitMs: 120,
        attemptTimeoutMs: 30,
        initialDelayMs: 20,
        maxDelayMs: 30,
      })
    ).rejects.toBeInstanceOf(BackendWarmupTimeoutError);
  });

  it("shows waking banner on LoginPage during 502 cold-start, unlocks submit when healthy, and never retries POST login", async () => {
    let healthCalls = 0;
    let loginPosts = 0;

    vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
      const url = String(input);
      if (url.includes("/api/v1/health")) {
        healthCalls += 1;
        if (healthCalls === 1) {
          return Promise.resolve(new Response("Bad Gateway", { status: 502 }));
        }
        return Promise.resolve(
          new Response(JSON.stringify({ status: "healthy", service: "LandTrace AI", version: "0.6.0" }), {
            status: 200,
          })
        );
      }
      if (url.includes("/api/v1/auth/login")) {
        loginPosts += 1;
        return Promise.resolve(new Response(JSON.stringify({ detail: "Invalid credentials" }), { status: 401 }));
      }
      return Promise.resolve(new Response("{}", { status: 404 }));
    });

    renderAppAt("/login");

    expect(await screen.findByText(/Waking up backend server, please wait/i)).toBeInTheDocument();
    const submitBtn = screen.getByRole("button", { name: /Sign In to Registry/i });
    expect(submitBtn).toBeDisabled();

    // After default ~2s backoff retry, /health succeeds and unlocks submit
    await waitFor(
      () => {
        expect(screen.queryByText(/Waking up backend server, please wait/i)).not.toBeInTheDocument();
        expect(screen.getByRole("button", { name: /Sign In to Registry/i })).toBeEnabled();
      },
      { timeout: 5000 }
    );

    fireEvent.change(screen.getByLabelText("Email Address"), {
      target: { value: "citizen@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "WrongPass#2026" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Sign In to Registry/i }));

    expect(await screen.findByText("Invalid credentials")).toBeInTheDocument();
    // Never blindly retries POST login
    expect(loginPosts).toBe(1);
  });

  it("shows graceful failure & Retry Connection on RegisterPage when warm-up fails, and recovers on retry", async () => {
    let allowHealthy = false;
    let registerPosts = 0;

    vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
      const url = String(input);
      if (url.includes("/api/v1/health")) {
        if (!allowHealthy) {
          return Promise.reject(new TypeError("Failed to fetch"));
        }
        return Promise.resolve(
          new Response(JSON.stringify({ status: "healthy", service: "LandTrace AI", version: "0.6.0" }), {
            status: 200,
          })
        );
      }
      if (url.includes("/api/v1/auth/register")) {
        registerPosts += 1;
        return Promise.resolve(new Response(JSON.stringify({ detail: "Server error" }), { status: 500 }));
      }
      return Promise.resolve(new Response("{}", { status: 404 }));
    });

    // Fast timeout option override would be via unit helper; here simulate quick retry by letting Date.now advance 61s after first failure
    let calls = 0;
    const nowSpy = vi.spyOn(Date, "now").mockImplementation(() => {
      calls += 1;
      return calls <= 1 ? 1_000 : 65_000;
    });

    renderAppAt("/register");

    const retryBtn = await screen.findByRole("button", { name: /Retry Connection/i });
    expect(screen.getByRole("button", { name: /Register Account/i })).toBeDisabled();

    allowHealthy = true;
    nowSpy.mockRestore();
    fireEvent.click(retryBtn);

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Register Account/i })).toBeEnabled();
    });

    fireEvent.change(screen.getByLabelText("Full Name"), { target: { value: "Abi Test" } });
    fireEvent.change(screen.getByLabelText("Email Address"), { target: { value: "abi@example.com" } });
    fireEvent.change(screen.getByLabelText("Mobile Number"), { target: { value: "+919876543210" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "StrongPass#2026" } });
    fireEvent.change(screen.getByLabelText("Confirm Password"), { target: { value: "StrongPass#2026" } });
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: /Register Account/i }));

    expect(await screen.findByText("Server error")).toBeInTheDocument();
    // Never blindly retries POST register even on HTTP 500
    expect(registerPosts).toBe(1);
  });
});
