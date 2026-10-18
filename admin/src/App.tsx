import { Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./auth/AuthContext";
import { AdminLayout } from "./layout/AdminLayout";
import { LoginPage } from "./pages/LoginPage";
import { DashboardPage } from "./pages/DashboardPage";
import { StubSection } from "./pages/StubSection";

function Protected({ children }: { children: React.ReactNode }) {
  const { session, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-full flex items-center justify-center text-slate-500">
        Loading…
      </div>
    );
  }
  if (!session) return <Navigate to="/login" replace />;
  return children;
}

function PublicOnly({ children }: { children: React.ReactNode }) {
  const { session, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-full flex items-center justify-center text-slate-500">
        Loading…
      </div>
    );
  }
  if (session) return <Navigate to="/" replace />;
  return children;
}

function AppRoutes() {
  return (
    <Routes>
      <Route
        path="/login"
        element={
          <PublicOnly>
            <LoginPage />
          </PublicOnly>
        }
      />
      <Route
        element={
          <Protected>
            <AdminLayout />
          </Protected>
        }
      >
        <Route index element={<DashboardPage />} />
        <Route
          path="candidates"
          element={
            <StubSection
              title="Candidates"
              description="CRUD candidates, photos, manifestos, and party affiliation. Mutations land in Phase 2."
              endpoint="/api/admin/candidates"
            />
          }
        />
        <Route
          path="parties"
          element={
            <StubSection
              title="Parties / Camps"
              description="Manage party camps (name, motto, color, logo). Mutations land in Phase 2."
              endpoint="/api/admin/camps"
            />
          }
        />
        <Route
          path="votes"
          element={
            <StubSection
              title="Vote Data"
              description="Station vote entry and superadmin approval. Approve pipeline is Phase 2."
              endpoint="/api/admin/vote-submissions"
            />
          }
        />
        <Route
          path="operations"
          element={
            <StubSection
              title="Operations"
              description="Polling stations and positions. Create/update is Phase 2."
              endpoint="/api/admin/stations"
            />
          }
        />
        <Route
          path="users"
          element={
            <StubSection
              title="User management"
              description="Create and approve polling officers. Mutations are Phase 2."
              endpoint="/api/admin/officers"
            />
          }
        />
        <Route
          path="announcements"
          element={
            <StubSection
              title="Announcements"
              description="Draft and approve announcements. Create/approve is Phase 2."
              endpoint="/api/admin/announcements"
            />
          }
        />
        <Route
          path="audit-logs"
          element={
            <StubSection
              title="Audit logs"
              description="Who did what — newest first."
              endpoint="/api/admin/audit"
            />
          }
        />
        <Route
          path="settings"
          element={
            <StubSection
              title="Settings"
              description="Open or close the election. Controls land in Phase 2."
              endpoint="/api/admin/dashboard"
            />
          }
        />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  );
}
