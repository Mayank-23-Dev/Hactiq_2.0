// src/components/desktop/SettingsModal.tsx
import { useState, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import {
  Search,
  User,
  Sliders,
  Bell,
  Bot,
  Users,
  Shield,
  Palette,
  X,
} from "lucide-react";
import { ProfileTab } from "../../app/components/Settings/ProfileTab";
import { AppearanceTab } from "../../app/components/Settings/AppearanceTab";
import { NotificationsTab } from "../../app/components/Settings/NotificationsTab";
import { CustomizationTab } from "../../app/components/Settings/CustomizationTab";
import { AccountTab } from "../../app/components/Settings/AccountTab";
import { AiTab } from "../../app/components/Settings/AiTab";
import { DashboardSharingTab } from "../../app/components/Settings/DashboardSharingTab";
import type { TabType } from "../../app/components/Settings/SettingsNav";

const SETTINGS_GROUPS = [
  {
    heading: "SETTINGS",
    items: [
      { id: "appearance" as TabType, label: "General", icon: Palette, keywords: "theme dark light compact appearance display splash" },
      { id: "notifications" as TabType, label: "Notifications", icon: Bell, keywords: "reminders alerts sound push desktop" },
      { id: "customization" as TabType, label: "Customization", icon: Sliders, keywords: "categories priorities moods stages board" },
      { id: "ai" as TabType, label: "AI Coach", icon: Bot, keywords: "groq api key coach prompts model" },
    ],
  },
  {
    heading: "ACCOUNT",
    items: [
      { id: "profile" as TabType, label: "Profile", icon: User, keywords: "name email avatar bio photo" },
      { id: "dashboardSharing" as TabType, label: "Team & Sharing", icon: Users, keywords: "share dashboard collaborate invite friend" },
      { id: "account" as TabType, label: "Data & Privacy", icon: Shield, keywords: "export delete security json backup" },
    ],
  },
];

interface SettingsModalProps {
  open: boolean;
  initialTab?: TabType;
  onClose: () => void;
}

export function SettingsModal({ open, initialTab = "appearance", onClose }: SettingsModalProps) {
  const [activeTab, setActiveTab] = useState<TabType>(initialTab);
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (open && initialTab) {
      setActiveTab(initialTab);
    }
  }, [open, initialTab]);

  // Close cleanly on Escape key
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const filteredGroups = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return SETTINGS_GROUPS;
    return SETTINGS_GROUPS.map((group) => ({
      ...group,
      items: group.items.filter(
        (item) =>
          item.label.toLowerCase().includes(q) ||
          item.keywords.toLowerCase().includes(q)
      ),
    })).filter((g) => g.items.length > 0);
  }, [query]);

  if (!open) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 bg-black/45 backdrop-blur-md animate-fadeIn cursor-pointer"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Settings"
        onClick={(e) => e.stopPropagation()}
        className="cursor-default w-full max-w-[920px] h-[min(640px,86vh)] bg-card border border-border rounded-[16px] overflow-hidden grid grid-cols-1 md:grid-cols-[224px_minmax(0,1fr)] shadow-[0_24px_60px_-12px_rgba(0,0,0,0.45)]"
      >
        {/* Left Settings Rail */}
        <aside className="bg-sidebar border-b md:border-b-0 md:border-r border-border flex flex-col p-3.5 min-h-0">
          <div className="relative mb-4 shrink-0">
            <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search settings"
              className="w-full h-8 pl-8 pr-2.5 rounded-[8px] bg-card border border-border text-[13px] text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-[#2563eb] focus:ring-2 focus:ring-[#2563eb]/15"
            />
          </div>

          <nav className="flex-1 space-y-5 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {filteredGroups.map((group) => (
              <div key={group.heading} className="space-y-1">
                <p className="px-2.5 pb-1 text-[10px] font-medium tracking-[0.06em] uppercase text-muted-foreground">
                  {group.heading}
                </p>
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveTab(item.id)}
                      className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[8px] text-[13px] font-medium transition-colors text-left cursor-pointer ${
                        active
                          ? "bg-muted text-foreground"
                          : "text-muted-foreground hover:text-foreground hover:bg-muted/60"
                      }`}
                    >
                      <Icon
                        size={15}
                        strokeWidth={1.8}
                        className={active ? "text-foreground" : "text-muted-foreground"}
                      />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            ))}
          </nav>

          <div className="pt-3.5 mt-3 border-t border-border px-2.5 text-[11px] font-mono text-muted-foreground shrink-0">
            Hactiq v1.0.0
          </div>
        </aside>

        {/* Right Scrollable Settings Pane */}
        <section className="relative p-6 sm:p-8 overflow-y-auto min-h-0">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="sticky top-0 float-right -mt-2 -mr-2 p-1.5 rounded-[8px] text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer z-10"
          >
            <X size={16} />
          </button>

          <div className="max-w-[580px] dub-settings-pane">
            {activeTab === "appearance" && <AppearanceTab />}
            {activeTab === "profile" && <ProfileTab />}
            {activeTab === "dashboardSharing" && <DashboardSharingTab />}
            {activeTab === "notifications" && <NotificationsTab />}
            {activeTab === "customization" && <CustomizationTab />}
            {activeTab === "account" && <AccountTab />}
            {activeTab === "ai" && <AiTab />}
          </div>
        </section>
      </div>
    </div>,
    document.body
  );
}
