// src/pages/Settings.tsx
// Direct /settings route fallback — shows Home underneath with the Settings overlay open.
import { useNavigate, useSearchParams } from "react-router";
import { Dashboard } from "../app/components/Dashboard";
import { SettingsModal } from "../components/desktop/SettingsModal";
import type { TabType } from "../app/components/Settings/SettingsNav";

export default function SettingsPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const tabParam = (searchParams.get("tab") as TabType | null) || "appearance";

  return (
    <>
      <Dashboard />
      <SettingsModal open={true} initialTab={tabParam} onClose={() => navigate("/")} />
    </>
  );
}
