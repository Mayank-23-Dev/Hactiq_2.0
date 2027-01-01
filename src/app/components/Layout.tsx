// src/app/components/Layout.tsx
import { useState, useMemo, useEffect, useRef } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import {
  Search,
  X,
  ChevronDown,
  LogOut,
  User,
  PanelLeft,
  Bot,
  Send,
  Trash2,
  Loader2,
  AlertTriangle,
  RefreshCw,
  Menu,
  Eye,
  ArrowLeft,
  Check,
  Users,
  Circle,
  CheckCircle2,
  HelpCircle,
  Settings as SettingsIcon,
  Minus,
  Square,
  Copy,
} from "lucide-react";
import { useApp } from "../store";
import { useAuth } from "../../contexts/AuthContext";
import { isTauriDesktop } from "../../lib/desktop";
import { ThemeToggle } from "../../components/ThemeToggle";
import { SettingsModal } from "../../components/desktop/SettingsModal";
import type { TabType } from "./Settings/SettingsNav";
import { Avatar, AvatarFallback, AvatarImage } from "@/app/components/ui/avatar";
import { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider } from "./ui/tooltip";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";
import { navItems } from "../../config/navigation";
import { callActiveAI, isAIConfigured } from "../../lib/ai";
import {
  buildCoachSystemPrompt,
  executeCoachActions,
  parseCoachOutput,
  type CoachMessage,
} from "../../lib/coachAgent";
import { toast } from "sonner";
import { useClickOutside } from "../../hooks/useClickOutside";
import ReactMarkdown from "react-markdown";

interface SetupChecklistItem {
  id: string;
  label: string;
  done: boolean;
  path: string;
}

interface SidebarInnerProps {
  isCollapsed: boolean;
  isMobile: boolean;
  onCloseMobileDrawer?: () => void;
  isActive: (path: string) => boolean;
  userProfile: any;
  handleLogout: () => void;
  navigate: any;
  setupItems: SetupChecklistItem[];
  onOpenSettings: (tab?: TabType) => void;
}

function SidebarInner({
  isCollapsed,
  isMobile,
  onCloseMobileDrawer,
  isActive,
  userProfile,
  handleLogout,
  navigate,
  setupItems,
  onOpenSettings,
}: SidebarInnerProps) {
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [checklistDismissed, setChecklistDismissed] = useState(
    () => localStorage.getItem("hactiq_setup_checklist_dismissed") === "true"
  );

  const completedCount = setupItems.filter((i) => i.done).length;
  const totalCount = setupItems.length;
  const allDone = completedCount === totalCount && totalCount > 0;
  const showExpanded = isMobile || !isCollapsed;

  return (
    <div className="flex flex-col h-full bg-sidebar text-sidebar-foreground select-none">
      {/* Brand Wordmark (clean, borderless inside unified Wispr frame) */}
      <div
        className={`flex items-center shrink-0 pt-2 pb-3 ${
          showExpanded ? "justify-between px-4" : "justify-center px-2"
        }`}
      >
        <Link
          to="/"
          onClick={isMobile ? onCloseMobileDrawer : undefined}
          className="flex items-center gap-2.5 min-w-0"
        >
          <img src="/logo-mark.png" alt="Hactiq" className="w-6 h-6 object-contain shrink-0" />
          {showExpanded && (
            <span className="text-[16px] font-semibold tracking-tight text-foreground truncate">
              Hactiq
            </span>
          )}
        </Link>

        {isMobile && (
          <button
            type="button"
            onClick={onCloseMobileDrawer}
            className="text-muted-foreground hover:text-foreground p-1 rounded-[6px] hover:bg-muted transition-colors cursor-pointer"
            aria-label="Close sidebar"
          >
            <X size={16} />
          </button>
        )}
      </div>

      {/* Primary Nav */}
      <nav className="flex-1 px-2.5 py-1 space-y-0.5 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {navItems
          .filter((item) => item.path !== "/settings")
          .map((item) => {
            const Icon = item.icon;
            return (
              <NavItem
                key={item.path}
                to={item.path}
                icon={<Icon size={15} strokeWidth={1.8} />}
                label={item.label}
                active={isActive(item.path)}
                collapsed={!showExpanded}
                onClick={isMobile ? onCloseMobileDrawer : undefined}
              />
            );
          })}
      </nav>

      {/* Setup Checklist Card (matches Wispr Flow sidebar card) */}
      {showExpanded && !checklistDismissed && !allDone && (
        <div className="mx-2.5 mb-2.5 p-3 rounded-[12px] bg-card border border-border">
          <div className="flex items-center justify-between mb-2">
            <p className="text-[12px] font-semibold text-foreground">Set up Hactiq</p>
            <button
              type="button"
              onClick={() => {
                setChecklistDismissed(true);
                localStorage.setItem("hactiq_setup_checklist_dismissed", "true");
              }}
              className="text-muted-foreground hover:text-foreground cursor-pointer"
              aria-label="Dismiss setup checklist"
            >
              <X size={12} />
            </button>
          </div>
          <div className="h-[3px] w-full rounded-full bg-muted overflow-hidden mb-2.5">
            <div
              className="h-full bg-[#2563eb] rounded-full transition-all duration-300"
              style={{ width: `${totalCount > 0 ? (completedCount / totalCount) * 100 : 0}%` }}
            />
          </div>
          <div className="space-y-1.5">
            {setupItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.path.startsWith("/settings")) {
                    const tab = item.path.includes("notifications") ? "notifications" : "appearance";
                    onOpenSettings(tab);
                  } else {
                    navigate(item.path);
                  }
                  if (isMobile && onCloseMobileDrawer) onCloseMobileDrawer();
                }}
                className="flex items-center gap-2 w-full text-left text-[12px] py-0.5 rounded hover:text-foreground transition-colors cursor-pointer"
              >
                {item.done ? (
                  <CheckCircle2 size={13} className="text-[#16a34a] shrink-0" />
                ) : (
                  <Circle size={13} className="text-[#a3a3a3] shrink-0" />
                )}
                <span className={item.done ? "line-through text-muted-foreground" : "text-foreground"}>
                  {item.label}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Footer Links + Account */}
      <div className="px-2.5 pb-3 pt-1.5 space-y-0.5 relative">
        <button
          type="button"
          onClick={() => {
            onOpenSettings("appearance");
            if (isMobile && onCloseMobileDrawer) onCloseMobileDrawer();
          }}
          className={`flex items-center gap-2.5 w-full rounded-[8px] text-[13px] font-medium transition-colors text-muted-foreground hover:text-foreground hover:bg-muted/60 cursor-pointer ${
            showExpanded ? "px-2.5 py-2" : "justify-center px-2 py-2"
          }`}
          title="Settings (Ctrl+,)"
        >
          <SettingsIcon size={15} strokeWidth={1.8} className="shrink-0" />
          {showExpanded && <span className="flex-1 text-left truncate">Settings</span>}
        </button>

        <div className="pt-2 mt-1.5 border-t border-sidebar-border/80">
          {!showExpanded ? (
            <>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={() => setUserMenuOpen((v) => !v)}
                    className="flex items-center justify-center w-full py-1.5 rounded-[8px] hover:bg-muted transition-colors cursor-pointer"
                    aria-label="Account menu"
                  >
                    <Avatar className="w-7 h-7 shrink-0">
                      {userProfile.avatarUrl ? (
                        <AvatarImage
                          src={userProfile.avatarUrl}
                          alt={userProfile.name}
                          referrerPolicy="no-referrer"
                          className="object-cover"
                        />
                      ) : null}
                      <AvatarFallback className="text-[11px] font-semibold bg-muted text-foreground">
                        {userProfile.avatar}
                      </AvatarFallback>
                    </Avatar>
                  </button>
                </TooltipTrigger>
                <TooltipContent side="right">{userProfile.name}</TooltipContent>
              </Tooltip>

              {userMenuOpen && (
                <div className="absolute bottom-2 left-14 w-44 bg-popover border border-border rounded-[10px] shadow-[0_10px_15px_-3px_rgba(0,0,0,0.12)] py-1 z-50">
                  <button
                    type="button"
                    onClick={() => {
                      onOpenSettings("profile");
                      setUserMenuOpen(false);
                    }}
                    className="flex items-center gap-2 w-full px-3 py-1.5 text-[13px] hover:bg-muted text-foreground cursor-pointer"
                  >
                    <User size={13} /> Profile &amp; Settings
                  </button>
                  <div className="my-1 border-t border-border" />
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex items-center gap-2 w-full px-3 py-1.5 text-[13px] text-destructive hover:bg-muted cursor-pointer"
                  >
                    <LogOut size={13} /> Log out
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="flex items-center gap-2 w-full px-2 py-1.5 rounded-[8px] hover:bg-muted/70 transition-colors">
              <button
                type="button"
                onClick={() => {
                  onOpenSettings("profile");
                  if (isMobile && onCloseMobileDrawer) onCloseMobileDrawer();
                }}
                className="flex items-center gap-2.5 flex-1 min-w-0 text-left cursor-pointer"
                title="Profile & Settings"
              >
                <Avatar className="w-7 h-7 shrink-0 border border-border">
                  {userProfile.avatarUrl ? (
                    <AvatarImage
                      src={userProfile.avatarUrl}
                      alt={userProfile.name}
                      referrerPolicy="no-referrer"
                      className="object-cover"
                    />
                  ) : null}
                  <AvatarFallback className="text-[11px] font-semibold bg-card text-foreground">
                    {userProfile.avatar}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <p className="text-[13px] font-medium text-foreground truncate leading-tight">
                    {userProfile.name}
                  </p>
                  <p className="text-[11px] text-muted-foreground truncate leading-tight">
                    {userProfile.email}
                  </p>
                </div>
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="p-1.5 rounded-[6px] text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors cursor-pointer shrink-0"
                title="Log out"
                aria-label="Log out"
              >
                <LogOut size={14} />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

interface LayoutProps {
  children: React.ReactNode;
  title?: string;
}

export function Layout({ children, title = "Home" }: LayoutProps) {
  const {
    userProfile,
    groqApiKey,
    goals,
    boards,
    columns,
    tasks,
    streakGoals,
    checklists,
    templates,
    customConfig,
    addGoal,
    updateGoal,
    deleteGoal,
    toggleGoal,
    addStreakGoal,
    updateStreakGoal,
    addChecklist,
    updateChecklist,
    createTask,
    updateTask,
    addTemplate,
    isFriendView,
    viewingFriendDashboard,
    switchToPersonalDashboard,
    sharedWithMeDashboards,
    switchToFriendDashboard,
  } = useApp();
  const { logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const desktop = isTauriDesktop();
  const [isMaximized, setIsMaximized] = useState(false);

  const [isCollapsed, setIsCollapsed] = useState(
    () => localStorage.getItem("hactiq_sidebar_collapsed") === "true"
  );
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);

  const toggleSidebar = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem("hactiq_sidebar_collapsed", String(next));
      return next;
    });
  };

  // Track Tauri maximized state for crisp native restore/maximize icon
  useEffect(() => {
    if (!desktop) return;
    let unlisten: (() => void) | undefined;
    (async () => {
      try {
        const { getCurrentWindow } = await import("@tauri-apps/api/window");
        const win = getCurrentWindow();
        setIsMaximized(await win.isMaximized());
        unlisten = await win.onResized(async () => {
          setIsMaximized(await win.isMaximized());
        });
      } catch {
        // Ignore outside Tauri
      }
    })();
    return () => {
      if (unlisten) unlisten();
    };
  }, [desktop]);

  const handleMinimize = async () => {
    if (!desktop) return;
    const { getCurrentWindow } = await import("@tauri-apps/api/window");
    await getCurrentWindow().minimize();
  };

  const handleToggleMaximize = async () => {
    if (!desktop) return;
    const { getCurrentWindow } = await import("@tauri-apps/api/window");
    await getCurrentWindow().toggleMaximize();
  };

  const handleClose = async () => {
    if (!desktop) return;
    const { getCurrentWindow } = await import("@tauri-apps/api/window");
    await getCurrentWindow().close();
  };

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<TabType>("appearance");

  const openSettings = (tab: TabType = "appearance") => {
    setSettingsTab(tab);
    setSettingsOpen(true);
  };

  // AI Coach state
  const COACH_GREETING =
    "Hi! I'm Hactiq Coach. I can add or edit goals, mark today's tasks done, create habits & checklists, add board tasks, and share live insights.";
  const [isCoachOpen, setIsCoachOpen] = useState(
    () => localStorage.getItem("hactiq_coach_open") === "true"
  );
  const [messages, setMessages] = useState<CoachMessage[]>(() => {
    try {
      const stored = localStorage.getItem("hactiq_coach_messages");
      return stored ? JSON.parse(stored) : [{ role: "assistant", content: COACH_GREETING }];
    } catch {
      return [{ role: "assistant", content: COACH_GREETING }];
    }
  });
  const [inputMessage, setInputMessage] = useState("");
  const [isCoachLoading, setIsCoachLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const coachRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    localStorage.setItem("hactiq_coach_open", String(isCoachOpen));
  }, [isCoachOpen]);

  useEffect(() => {
    localStorage.setItem("hactiq_coach_messages", JSON.stringify(messages));
  }, [messages]);

  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages]);

  // Ctrl/Cmd+, opens Settings overlay
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === ",") {
        e.preventDefault();
        openSettings("appearance");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const boardMatches = (boards || [])
      .filter((b) => b.name.toLowerCase().includes(q))
      .slice(0, 4)
      .map((b) => ({ id: `b-${b.id}`, label: b.name, meta: "Board", path: `/board/${b.id}` }));
    const goalMatches = (goals || [])
      .filter((g) => g.title.toLowerCase().includes(q))
      .slice(0, 4)
      .map((g) => ({ id: `g-${g.id}`, label: g.title, meta: "Goal", path: "/today" }));
    return [...boardMatches, ...goalMatches];
  }, [searchQuery, boards, goals]);

  const [notifEnabledFlag, setNotifEnabledFlag] = useState(
    () => localStorage.getItem("hactiq_desktop_notifs") === "true"
  );

  useEffect(() => {
    const syncNotif = () =>
      setNotifEnabledFlag(localStorage.getItem("hactiq_desktop_notifs") === "true");
    window.addEventListener("hactiq:notif-settings", syncNotif);
    return () => window.removeEventListener("hactiq:notif-settings", syncNotif);
  }, []);

  const setupItems: SetupChecklistItem[] = useMemo(
    () => [
      { id: "first-goal", label: "Add your first goal", done: (goals || []).length > 0, path: "/today" },
      { id: "first-board", label: "Create a Kanban board", done: (boards || []).length > 0, path: "/boards" },
      { id: "first-habit", label: "Start a habit streak", done: (streakGoals || []).length > 0, path: "/streak-goals" },
      {
        id: "reminders",
        label: "Configure reminders",
        done: notifEnabledFlag,
        path: "/settings?tab=notifications",
      },
    ],
    [goals, boards, streakGoals, notifEnabledFlag]
  );

  const handleSendCoachMessage = async (e?: React.SyntheticEvent, overrideText?: string) => {
    if (e) e.preventDefault();
    const userMsg = (overrideText ?? inputMessage).trim();
    if (!userMsg || isCoachLoading) return;

    if (!overrideText) setInputMessage("");
    setMessages((prev) => [...prev, { role: "user", content: userMsg }]);
    setIsCoachLoading(true);

    try {
      if (!isAIConfigured(groqApiKey)) {
        throw new Error("Configure an AI provider key in Settings → AI Coach.");
      }

      const snapshot = {
        goals: goals || [],
        streakGoals: streakGoals || [],
        checklists: checklists || [],
        templates: templates || [],
        boards: boards || [],
        columns: columns || [],
        tasks: tasks || [],
        customConfig,
        isFriendView,
        userName: userProfile?.name,
      };

      const systemPrompt = buildCoachSystemPrompt(snapshot);
      const historyContext = messages
        .slice(-6)
        .map((m) => `${m.role === "user" ? "User" : "Coach"}: ${m.content}`)
        .join("\n");
      const fullPrompt = historyContext
        ? `${historyContext}\nUser: ${userMsg}\nRespond with JSON only:`
        : `User: ${userMsg}\nRespond with JSON only:`;

      const rawResponse = await callActiveAI(fullPrompt, systemPrompt, groqApiKey, undefined, {
        jsonMode: true,
        temperature: 0.2,
      });
      const parsed = parseCoachOutput(rawResponse);

      const actionResults = executeCoachActions(parsed.actions, snapshot, {
        addGoal,
        updateGoal,
        deleteGoal,
        toggleGoal,
        addStreakGoal,
        updateStreakGoal,
        addChecklist,
        updateChecklist,
        createTask,
        updateTask,
        addTemplate,
      });

      const okCount = actionResults.filter((r) => r.ok).length;
      if (okCount > 0) {
        toast.success(
          okCount === 1
            ? actionResults.find((r) => r.ok)?.label || "Updated workspace"
            : `Coach completed ${okCount} actions`
        );
      }

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: parsed.reply,
          actions: actionResults.length > 0 ? actionResults : undefined,
        },
      ]);
    } catch (err: any) {
      console.error("Hactiq Coach API Error:", err);
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content:
            err?.message ||
            "Hactiq Coach is temporarily unavailable. Check your AI provider settings in Settings → AI Coach.",
        },
      ]);
    } finally {
      setIsCoachLoading(false);
    }
  };

  const handleClearCoach = () => {
    setMessages([{ role: "assistant", content: "Chat cleared. Ask for insights or tell me what to add, edit, or mark done." }]);
  };

  const coachQuickChips = [
    { label: "My insights", prompt: "Give me a concise summary of my live insights and streak.", send: true },
    { label: "Today's status", prompt: "What goals do I have left for today?", send: true },
    { label: "Add habit", prompt: "Add a daily habit: ", send: false },
    { label: "Checklist", prompt: "Create a checklist for ", send: false },
  ];

  const renderCoachMessages = (bubbleMutedClass: string) => (
    <>
      {messages.map((m, idx) => (
        <div
          key={idx}
          className={`flex flex-col gap-1.5 ${m.role === "user" ? "items-end" : "items-start"}`}
        >
          <div
            className={`max-w-[90%] rounded-[10px] px-3 py-2 text-[12.5px] leading-relaxed border ${
              m.role === "user"
                ? "bg-[#2563eb] text-white border-[#2563eb]"
                : `${bubbleMutedClass} border-border text-foreground`
            }`}
          >
            {m.role === "user" ? (
              <p className="whitespace-pre-wrap">{m.content}</p>
            ) : (
              <div className="prose prose-sm dark:prose-invert max-w-none leading-relaxed [&>p]:my-1 [&>ul]:my-1 [&>ul]:pl-4">
                <ReactMarkdown>{m.content}</ReactMarkdown>
              </div>
            )}
          </div>
          {m.actions && m.actions.length > 0 && (
            <div className="flex flex-col gap-1 max-w-[90%] w-full">
              {m.actions.map((act, aIdx) => (
                <div
                  key={aIdx}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-[7px] border text-[11px] leading-snug ${
                    act.ok
                      ? "bg-[#16a34a]/10 border-[#16a34a]/25 text-foreground"
                      : "bg-destructive/10 border-destructive/25 text-destructive"
                  }`}
                >
                  {act.ok ? (
                    <CheckCircle2 size={12} className="text-[#16a34a] shrink-0" strokeWidth={1.8} />
                  ) : (
                    <AlertTriangle size={12} className="text-destructive shrink-0" strokeWidth={1.8} />
                  )}
                  <span className="truncate">{act.label}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      ))}
      {messages.length <= 1 && !isCoachLoading && (
        <div className="flex flex-wrap gap-1.5 pt-1">
          {coachQuickChips.map((chip) => (
            <button
              key={chip.label}
              type="button"
              onClick={() => {
                if (chip.send) {
                  handleSendCoachMessage(undefined, chip.prompt);
                } else {
                  setInputMessage(chip.prompt);
                }
              }}
              className="px-2.5 py-1 rounded-full border border-border bg-card hover:bg-muted text-[11px] font-medium text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
            >
              {chip.label}
            </button>
          ))}
        </div>
      )}
    </>
  );

  const handleLogout = async () => {
    await logout();
    const cacheKeys = [
      "hactiq_current_user",
      "gt_user_profile",
      "gt_boards",
      "gt_columns",
      "gt_tasks",
      "gt_goals",
      "gt_streak_goals",
      "gt_templates",
      "gt_metadata",
      "hactiq_coach_messages",
      "hactiq_coach_open",
    ];
    cacheKeys.forEach((k) => localStorage.removeItem(k));
    navigate("/");
  };

  const isActive = (path: string) => location.pathname === path;

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendCoachMessage(e);
    }
  };

  return (
    <TooltipProvider>
      {/* Unified Frameless Wispr-Flow Shell (single outer bg-sidebar frame!) */}
      <div className="dub-app-shell flex flex-col h-screen bg-sidebar text-foreground overflow-hidden">
        {/* Single Integrated Frameless Desktop Titlebar (NO double Windows header!) */}
        <header
          className="h-10 flex items-center gap-1.5 pl-3 pr-0 bg-sidebar shrink-0 relative z-40 select-none"
        >
          {/* Mobile Menu Button */}
          <button
            type="button"
            onClick={() => setIsMobileDrawerOpen(true)}
            className="p-1.5 text-muted-foreground hover:text-foreground rounded-[6px] hover:bg-muted transition-colors cursor-pointer md:hidden"
            aria-label="Open menu"
          >
            <Menu size={16} />
          </button>

          {/* Wispr-style Left Titlebar Icons (Sidebar toggle + Account icon) */}
          <button
            type="button"
            onClick={toggleSidebar}
            className="hidden md:inline-flex p-1.5 text-muted-foreground hover:text-foreground rounded-[6px] hover:bg-muted transition-colors cursor-pointer"
            title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            <PanelLeft size={15} strokeWidth={1.7} />
          </button>

          <button
            type="button"
            onClick={() => openSettings("profile")}
            className="hidden md:inline-flex p-1.5 text-muted-foreground hover:text-foreground rounded-[6px] hover:bg-muted transition-colors cursor-pointer"
            title="Account"
            aria-label="Account"
          >
            <User size={15} strokeWidth={1.7} />
          </button>

          {/* Subtle Friend Switcher Pill */}
          {(sharedWithMeDashboards.length > 0 || isFriendView) && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium border transition-colors cursor-pointer ml-1.5 ${
                    isFriendView
                      ? "bg-[#ffedd5] dark:bg-amber-500/15 border-[#ea580c]/30 text-[#ea580c] dark:text-amber-300"
                      : "bg-card border-border text-foreground hover:bg-muted"
                  }`}
                >
                  <Users size={11} />
                  <span className="max-w-[110px] truncate">
                    {isFriendView ? viewingFriendDashboard?.ownerName : "Personal"}
                  </span>
                  <ChevronDown size={10} />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-60 p-1.5 border-border bg-popover z-50">
                <DropdownMenuLabel className="text-[11px] font-medium text-muted-foreground px-2 py-1">
                  Workspace
                </DropdownMenuLabel>
                <DropdownMenuItem
                  onClick={() => switchToPersonalDashboard()}
                  className="cursor-pointer flex items-center justify-between px-2 py-1.5 rounded-[6px] text-[13px]"
                >
                  <span className="flex items-center gap-2 truncate">
                    <User size={13} /> My Workspace
                  </span>
                  {!isFriendView && <Check size={13} className="text-[#2563eb]" />}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuLabel className="text-[11px] font-medium text-muted-foreground px-2 py-1">
                  Shared with you ({sharedWithMeDashboards.length})
                </DropdownMenuLabel>
                {sharedWithMeDashboards.map((share) => {
                  const selected = viewingFriendDashboard?.id === share.id;
                  return (
                    <DropdownMenuItem
                      key={share.id}
                      onClick={() => switchToFriendDashboard(share)}
                      className="cursor-pointer flex items-center justify-between px-2 py-1.5 rounded-[6px] text-[13px]"
                    >
                      <span className="truncate">{share.ownerName}</span>
                      {selected && <Check size={13} className="text-[#2563eb]" />}
                    </DropdownMenuItem>
                  );
                })}
              </DropdownMenuContent>
            </DropdownMenu>
          )}

          {/* Drag Spacer — ONLY empty center area drags or double-click maximizes */}
          <div
            data-tauri-drag-region
            onDoubleClick={desktop ? handleToggleMaximize : undefined}
            className="flex-1 h-full flex items-center justify-center"
          >
            <span data-tauri-drag-region className="text-[12px] font-medium text-muted-foreground/80 hidden sm:inline pointer-events-none">
              {title}
            </span>
          </div>

          {/* Right Action Controls (isolated from drag/double-click maximize) */}
          <div
            className="flex items-center gap-1.5 h-full app-no-drag"
            onDoubleClick={(e) => e.stopPropagation()}
          >
          {/* Coach toggle */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsCoachOpen((v) => !v);
            }}
            onDoubleClick={(e) => e.stopPropagation()}
            className={`inline-flex items-center gap-1.5 h-7 px-2 rounded-[6px] text-[12px] font-medium transition-colors cursor-pointer ${
              isCoachOpen
                ? "bg-[#dbeaff] dark:bg-blue-500/20 text-[#1e40af] dark:text-blue-300"
                : "text-muted-foreground hover:text-foreground hover:bg-muted"
            }`}
            aria-label="Toggle Hactiq Coach"
            title="Hactiq Coach"
          >
            <Bot size={14} />
          </button>

          {/* Compact theme toggle */}
          <div className="scale-90 origin-center">
            <ThemeToggle />
          </div>

          {/* Native Frameless Desktop Window Controls (Wispr-Flow exact style!) */}
          {desktop && (
            <div className="flex items-center h-full ml-1">
              <button
                type="button"
                onClick={handleMinimize}
                className="h-full w-11 inline-flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/80 transition-colors cursor-pointer"
                aria-label="Minimize"
              >
                <Minus size={14} strokeWidth={1.6} />
              </button>
              <button
                type="button"
                onClick={handleToggleMaximize}
                className="h-full w-11 inline-flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/80 transition-colors cursor-pointer"
                aria-label={isMaximized ? "Restore" : "Maximize"}
              >
                {isMaximized ? <Copy size={11} strokeWidth={1.7} /> : <Square size={11} strokeWidth={1.7} />}
              </button>
              <button
                type="button"
                onClick={handleClose}
                className="h-full w-11 inline-flex items-center justify-center text-muted-foreground hover:text-white hover:bg-[#e81123] transition-colors cursor-pointer"
                aria-label="Close"
              >
                <X size={14} strokeWidth={1.7} />
              </button>
            </div>
          )}
          </div>
        </header>

        {/* Body Row: Seamless Sidebar + Signature Curved Inset Main Panel! */}
        <div className="flex-1 flex min-h-0 overflow-hidden">
          {/* Mobile Backdrop */}
          <div
            className={`fixed inset-0 z-40 bg-black/30 transition-opacity duration-200 md:hidden ${
              isMobileDrawerOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
            }`}
            onClick={() => setIsMobileDrawerOpen(false)}
          />

          {/* Mobile Drawer */}
          <div
            className={`fixed inset-y-0 left-0 z-50 flex w-[236px] flex-col border-r border-border bg-sidebar transition-transform duration-200 ease-out md:hidden ${
              isMobileDrawerOpen ? "translate-x-0" : "-translate-x-full"
            }`}
          >
            <SidebarInner
              isCollapsed={false}
              isMobile={true}
              onCloseMobileDrawer={() => setIsMobileDrawerOpen(false)}
              isActive={isActive}
              userProfile={userProfile}
              handleLogout={handleLogout}
              navigate={navigate}
              setupItems={setupItems}
              onOpenSettings={openSettings}
            />
          </div>

          {/* Desktop Sidebar (borderless — flows seamlessly from frame!) */}
          <aside
            className={`hidden md:flex flex-col bg-sidebar transition-all duration-200 shrink-0 ${
              isCollapsed ? "w-[60px]" : "w-[228px]"
            }`}
          >
            <SidebarInner
              isCollapsed={isCollapsed}
              isMobile={false}
              isActive={isActive}
              userProfile={userProfile}
              handleLogout={handleLogout}
              navigate={navigate}
              setupItems={setupItems}
              onOpenSettings={openSettings}
            />
          </aside>

          {/* SIGNATURE WISPR FLOW CURVED MAIN CONTENT PANE */}
          <div className="flex-1 flex flex-col min-w-0 min-h-0 bg-background md:rounded-tl-[16px] md:border-t md:border-l border-border overflow-hidden">
            <main className="flex-1 overflow-y-auto bg-background flex flex-col">
              <EmailVerificationBanner />
              <FriendViewBanner />
              <div className="flex-1">{children}</div>
            </main>
          </div>

          {/* Docked Hactiq Coach Side Panel (pushes main content cleanly instead of overlapping!) */}
          {isCoachOpen && (
            <aside
              ref={coachRef}
              className="hidden lg:flex flex-col w-[300px] shrink-0 bg-sidebar border-t border-l border-border overflow-hidden"
            >
              <div className="h-11 px-4 border-b border-border flex items-center justify-between shrink-0">
                <div className="flex items-center gap-2">
                  <Bot className="w-3.5 h-3.5 text-[#2563eb]" strokeWidth={1.8} />
                  <span className="text-[13px] font-medium text-foreground">Hactiq Coach</span>
                </div>
                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    onClick={handleClearCoach}
                    className="p-1.5 rounded-[6px] hover:bg-muted text-muted-foreground hover:text-foreground cursor-pointer transition-colors"
                    title="Clear conversation"
                  >
                    <Trash2 size={13} strokeWidth={1.6} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsCoachOpen(false)}
                    className="p-1.5 rounded-[6px] hover:bg-muted text-muted-foreground hover:text-foreground cursor-pointer transition-colors"
                    title="Close"
                  >
                    <X size={14} strokeWidth={1.6} />
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5">
                {renderCoachMessages("bg-card")}
                {isCoachLoading && (
                  <div className="flex justify-start">
                    <div className="bg-card border border-border rounded-[10px] px-3 py-2 flex items-center gap-2 text-[12px] text-muted-foreground">
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#2563eb]" />
                      <span>Working...</span>
                    </div>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>

              <form onSubmit={handleSendCoachMessage} className="p-3 border-t border-border bg-sidebar">
                <div className="relative flex items-end gap-2">
                  <textarea
                    value={inputMessage}
                    onChange={(e) => setInputMessage(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Ask or tell Coach to act..."
                    disabled={isCoachLoading}
                    rows={1}
                    className="w-full min-h-[38px] max-h-28 py-2 pl-3 pr-10 bg-card border border-border rounded-[8px] text-[12.5px] text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-[#2563eb]/20 focus:border-[#2563eb] resize-none"
                  />
                  <button
                    type="submit"
                    disabled={!inputMessage.trim() || isCoachLoading}
                    className="absolute right-1.5 bottom-1.5 p-1.5 rounded-[6px] bg-[#2563eb] text-white hover:bg-[#1d4ed8] disabled:opacity-35 cursor-pointer transition-colors"
                  >
                    <Send size={12} />
                  </button>
                </div>
              </form>
            </aside>
          )}
        </div>
      </div>

      {/* Mobile / Narrow Window Sliding Coach Overlay */}
      {isCoachOpen && (
        <div
          className="lg:hidden fixed top-10 right-0 bottom-0 w-full sm:w-[360px] bg-card border-t border-l border-border shadow-xl flex flex-col z-50 overflow-hidden"
        >
          <div className="h-11 px-4 border-b border-border flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2">
              <Bot className="w-3.5 h-3.5 text-[#2563eb]" strokeWidth={1.8} />
              <span className="text-[13px] font-medium text-foreground">Hactiq Coach</span>
            </div>
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={handleClearCoach}
                className="p-1.5 rounded-[6px] hover:bg-muted text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <Trash2 size={13} strokeWidth={1.6} />
              </button>
              <button
                type="button"
                onClick={() => setIsCoachOpen(false)}
                className="p-1.5 rounded-[6px] hover:bg-muted text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X size={14} strokeWidth={1.6} />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5">
            {renderCoachMessages("bg-muted")}
            {isCoachLoading && (
              <div className="flex justify-start">
                <div className="bg-muted border border-border rounded-[10px] px-3 py-2 flex items-center gap-2 text-[12px] text-muted-foreground">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#2563eb]" />
                  <span>Working...</span>
                </div>
              </div>
            )}
          </div>

          <form onSubmit={handleSendCoachMessage} className="p-3 border-t border-border bg-card">
            <div className="relative flex items-end gap-2">
              <textarea
                value={inputMessage}
                onChange={(e) => setInputMessage(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask or tell Coach to act..."
                disabled={isCoachLoading}
                rows={1}
                className="w-full min-h-[38px] max-h-28 py-2 pl-3 pr-10 bg-background border border-border rounded-[8px] text-[12.5px] text-foreground focus:outline-none focus:ring-2 focus:ring-[#2563eb]/20 focus:border-[#2563eb] resize-none"
              />
              <button
                type="submit"
                disabled={!inputMessage.trim() || isCoachLoading}
                className="absolute right-1.5 bottom-1.5 p-1.5 rounded-[6px] bg-[#2563eb] text-white hover:bg-[#1d4ed8] disabled:opacity-35 cursor-pointer"
              >
                <Send size={12} />
              </button>
            </div>
          </form>
        </div>
      )}
      {/* True Floating Settings Overlay Modal (never navigates away!) */}
      <SettingsModal
        open={settingsOpen}
        initialTab={settingsTab}
        onClose={() => setSettingsOpen(false)}
      />
    </TooltipProvider>
  );
}

function NavItem({
  to,
  icon,
  label,
  active,
  collapsed,
  badge,
  onClick,
}: {
  to: string;
  icon: React.ReactNode;
  label: string;
  active: boolean;
  collapsed: boolean;
  badge?: number;
  onClick?: () => void;
}) {
  const link = (
    <Link
      to={to}
      onClick={onClick}
      className={`group flex items-center gap-2.5 rounded-[8px] text-[13px] font-medium transition-all border ${
        collapsed ? "justify-center px-2 py-2" : "px-2.5 py-2"
      } ${
        active
          ? "bg-[#2563eb]/10 text-[#1d4ed8] border-[#2563eb]/20 dark:bg-[#2563eb]/15 dark:text-[#93c5fd] dark:border-[#2563eb]/25"
          : "border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/60"
      }`}
    >
      <span className={`shrink-0 flex items-center ${active ? "text-[#2563eb] dark:text-[#60a5fa]" : ""}`}>{icon}</span>
      {!collapsed && <span className="flex-1 truncate">{label}</span>}
      {!collapsed && badge !== undefined && badge > 0 && (
        <span className="px-1.5 py-0.5 text-[10px] font-mono font-medium bg-card border border-border rounded-full leading-none">
          {badge}
        </span>
      )}
    </Link>
  );

  if (collapsed) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>{link}</TooltipTrigger>
        <TooltipContent side="right">{label}</TooltipContent>
      </Tooltip>
    );
  }

  return link;
}

function EmailVerificationBanner() {
  const { user, emailVerified, resendVerification } = useAuth();
  const [isDismissed, setIsDismissed] = useState(false);

  if (!user || emailVerified || isDismissed) return null;

  return (
    <div className="bg-[#ffedd5] dark:bg-amber-500/10 border-b border-[#ea580c]/20 px-5 py-2 text-[12px] text-[#9a3412] dark:text-amber-200 flex items-center justify-between gap-3 shrink-0">
      <div className="flex items-center gap-2 flex-wrap">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-[#ea580c]" />
        <span>Please verify your email address to secure your account.</span>
        <button
          type="button"
          onClick={resendVerification}
          className="inline-flex items-center gap-1 underline font-medium cursor-pointer"
        >
          <RefreshCw className="w-3 h-3" />
          Resend link
        </button>
      </div>
      <button
        type="button"
        onClick={() => setIsDismissed(true)}
        className="p-0.5 rounded hover:bg-[#ea580c]/10 cursor-pointer"
        aria-label="Dismiss"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

function FriendViewBanner() {
  const { isFriendView, viewingFriendDashboard, switchToPersonalDashboard } = useApp();

  if (!isFriendView || !viewingFriendDashboard) return null;

  return (
    <div className="bg-[#dbeaff] dark:bg-blue-500/15 border-b border-[#2563eb]/20 px-5 py-2 text-[12px] text-[#1e40af] dark:text-blue-200 flex items-center justify-between gap-3 shrink-0">
      <div className="flex items-center gap-2 min-w-0">
        <Eye className="w-3.5 h-3.5 shrink-0" />
        <span className="font-medium truncate">
          Viewing {viewingFriendDashboard.ownerName}&apos;s workspace (read-only)
        </span>
      </div>
      <button
        type="button"
        onClick={switchToPersonalDashboard}
        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] bg-card border border-border text-foreground font-medium hover:bg-muted cursor-pointer shrink-0"
      >
        <ArrowLeft className="w-3 h-3" />
        Back to mine
      </button>
    </div>
  );
}
