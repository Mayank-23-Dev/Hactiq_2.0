// src/app/components/HomeRoute.tsx
import { useAuth } from "../../contexts/AuthContext";
import { SplashScreen } from "../../components/desktop/SplashScreen";
import OnboardingPage from "../../pages/OnboardingPage";
import { Dashboard } from "./Dashboard";

export function HomeRoute() {
  const { user, loading } = useAuth();

  if (loading) {
    return <SplashScreen title="Getting Hactiq ready" subtitle="Syncing your workspace..." />;
  }

  if (user) {
    return <Dashboard />;
  }

  return <OnboardingPage initialMode="login" />;
}
