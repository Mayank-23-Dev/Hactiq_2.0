// src/app/components/ProtectedRoute.tsx
import { Navigate, Outlet } from "react-router";
import { useAuth } from "../../contexts/AuthContext";
import { SplashScreen } from "../../components/desktop/SplashScreen";

export function ProtectedRoute() {
  const { user, loading } = useAuth();

  if (loading) {
    return <SplashScreen title="Getting Hactiq ready" subtitle="Loading your workspace..." />;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
}
