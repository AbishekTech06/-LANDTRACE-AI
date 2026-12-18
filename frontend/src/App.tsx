import type { ReactNode } from "react";
import { MotionConfig } from "framer-motion";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Badge } from "./components/design-system";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { AdminDashboardPage } from "./pages/AdminDashboardPage";
import { AiAssistantPage } from "./pages/AiAssistantPage";
import { CitizenDashboardPage } from "./pages/CitizenDashboardPage";
import { CommandCenterPage } from "./pages/CommandCenterPage";
import { DesignSystemWorkbench } from "./pages/DesignSystemWorkbench";
import { ForgotPasswordPage } from "./pages/ForgotPasswordPage";
import { GisMapPage } from "./pages/GisMapPage";
import { HowItWorksPage } from "./pages/HowItWorksPage";
import { LandAnalyticsPage } from "./pages/LandAnalyticsPage";
import { LandRecordsPage } from "./pages/LandRecordsPage";
import { LandingPage } from "./pages/LandingPage";
import { LoginPage } from "./pages/LoginPage";
import { NotificationsPage } from "./pages/NotificationsPage";
import { OfficerDashboardPage } from "./pages/OfficerDashboardPage";
import { ProfileSettingsPage } from "./pages/ProfileSettingsPage";
import { RegisterPage } from "./pages/RegisterPage";
import { SpatialWorkbenchPage } from "./pages/SpatialWorkbenchPage";
import { DocumentClassificationPage } from "./pages/documents/DocumentClassificationPage";
import { DocumentProcessingMonitorPage } from "./pages/documents/DocumentProcessingMonitorPage";
import { DocumentUploadCenterPage } from "./pages/documents/DocumentUploadCenterPage";
import { DuplicateDetectionPage } from "./pages/documents/DuplicateDetectionPage";
import { HumanVerificationWorkspacePage } from "./pages/documents/HumanVerificationWorkspacePage";
import { MultiDocumentComparisonPage } from "./pages/documents/MultiDocumentComparisonPage";
import { OcrExtractionWorkspacePage } from "./pages/documents/OcrExtractionWorkspacePage";
import { RiskAnalysisPage } from "./pages/documents/RiskAnalysisPage";
import { VerificationReportPage } from "./pages/documents/VerificationReportPage";
import type { UserRole } from "./services/api";

function ProtectedRoute({
  allowedRoles,
  children,
}: {
  allowedRoles?: UserRole[];
  children: ReactNode;
}) {
  const { isAuthenticated, isBootstrapping, user } = useAuth();

  if (isBootstrapping) {
    return (
      <div className="lt-shell grid place-items-center min-h-screen">
        <Badge variant="gold" pulse>
          VERIFYING SESSION TELEMETRY...
        </Badge>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
}

function RoleDashboardRouter() {
  const { user, isAuthenticated, isBootstrapping } = useAuth();

  if (isBootstrapping) {
    return (
      <div className="lt-shell grid place-items-center min-h-screen">
        <Badge variant="gold" pulse>
          LOADING ROLE WORKSPACE...
        </Badge>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />;
  }

  if (user.role === "administrator") {
    return <AdminDashboardPage />;
  }
  if (user.role === "revenue_officer") {
    return <OfficerDashboardPage />;
  }
  return <CommandCenterPage />;
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/how-it-works" element={<HowItWorksPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/dashboard" element={<RoleDashboardRouter />} />
      <Route
        path="/citizen"
        element={
          <ProtectedRoute allowedRoles={["citizen", "revenue_officer", "administrator"]}>
            <CitizenDashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/officer"
        element={
          <ProtectedRoute allowedRoles={["revenue_officer", "administrator"]}>
            <OfficerDashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin"
        element={
          <ProtectedRoute allowedRoles={["administrator"]}>
            <AdminDashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/gis-map"
        element={
          <ProtectedRoute>
            <GisMapPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/analytics"
        element={
          <ProtectedRoute>
            <LandAnalyticsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/documents/upload"
        element={
          <ProtectedRoute>
            <DocumentUploadCenterPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/documents/processing"
        element={
          <ProtectedRoute>
            <DocumentProcessingMonitorPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/documents/ocr"
        element={
          <ProtectedRoute>
            <OcrExtractionWorkspacePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/documents/classification"
        element={
          <ProtectedRoute>
            <DocumentClassificationPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/documents/compare"
        element={
          <ProtectedRoute>
            <MultiDocumentComparisonPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/documents/duplicates"
        element={
          <ProtectedRoute>
            <DuplicateDetectionPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/documents/risk"
        element={
          <ProtectedRoute>
            <RiskAnalysisPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/documents/review"
        element={
          <ProtectedRoute>
            <HumanVerificationWorkspacePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/documents/report"
        element={
          <ProtectedRoute>
            <VerificationReportPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/workbench"
        element={
          <ProtectedRoute>
            <SpatialWorkbenchPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/land-records"
        element={
          <ProtectedRoute>
            <LandRecordsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/land-records/:recordId"
        element={
          <ProtectedRoute>
            <LandRecordsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/assistant"
        element={
          <ProtectedRoute>
            <AiAssistantPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/notifications"
        element={
          <ProtectedRoute>
            <NotificationsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/profile"
        element={
          <ProtectedRoute>
            <ProfileSettingsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/design-system"
        element={
          <ProtectedRoute allowedRoles={["administrator"]}>
            <DesignSystemWorkbench />
          </ProtectedRoute>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <AuthProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </AuthProvider>
    </MotionConfig>
  );
}

export default App;
