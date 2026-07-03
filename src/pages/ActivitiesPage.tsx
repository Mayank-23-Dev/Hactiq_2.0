// src/pages/ActivitiesPage.tsx
import { useState, useMemo } from "react";
import { useNavigate } from "react-router";
import { Layout } from "../app/components/Layout";
import { useApp } from "../app/store";
import { 
  getActivityIcon, 
  getActivityIconColor, 
  ActivityType 
} from "../lib/activity-utils";
import { formatDistanceToNow, parseISO } from "date-fns";
import { 
  Search, Trash2, CheckCircle2, Database, Clock, 
  ChevronRight, Calendar, Sparkles, ArrowRight, Eye, 
  X, Check, LayoutGrid, FileText, AlertCircle, RefreshCw, BarChart2 
} from "lucide-react";
import { toast } from "sonner";

export default function ActivitiesPage() {
  const { 
    activities, markAllActivitiesAsRead, markActivityRead, deleteActivity, boards, tasks 
  } = useApp();
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [selectedType, setSelectedType] = useState<string>("all");
  const [selectedActivityId, setSelectedActivityId] = useState<string | null>(null);
  const [isMobileDetailOpen, setIsMobileDetailOpen] = useState(false);

  // Stats calculations
  const totalLogs = activities.length;
  const unreadLogs = activities.filter(a => !a.read).length;
  
  const mostActiveWorkspace = useMemo(() => {
    if (activities.length === 0) return "None";
    const counts: Record<string, number> = {};
    activities.forEach(a => {
      if (a.boardName) counts[a.boardName] = (counts[a.boardName] || 0) + 1;
    });
    let topName = "None";
    let max = 0;
    Object.keys(counts).forEach(name => {
      if (counts[name] > max) {
        max = counts[name];
        topName = name;
      }
    });
    return topName;
  }, [activities]);

  // Filter activities
  const filteredActivities = useMemo(() => {
    return activities.filter(act => {
      const matchesSearch = act.message.toLowerCase().includes(search.toLowerCase()) || 
        (act.boardName || "").toLowerCase().includes(search.toLowerCase()) ||
        (act.goalTitle || "").toLowerCase().includes(search.toLowerCase());
      
      let matchesType = true;
      if (selectedType === "boards") {
        matchesType = act.type.startsWith("board_");
      } else if (selectedType === "goals") {
        matchesType = act.type.startsWith("goal_") || act.type === "carried_forward";
      } else if (selectedType === "read") {
        matchesType = act.read;
      } else if (selectedType === "unread") {
        matchesType = !act.read;
      }
      
      return matchesSearch && matchesType;
    });
  }, [activities, search, selectedType]);

  // Sort activities by timestamp descending
  const sortedActivities = useMemo(() => {
    return [...filteredActivities].sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );
  }, [filteredActivities]);

  // Get selected activity
  const selectedActivity = useMemo(() => {
    return activities.find(a => a.id === selectedActivityId) || null;
  }, [activities, selectedActivityId]);

  // Handle clicking on an activity card
  const handleSelectActivity = (id: string) => {
    setSelectedActivityId(id);
    markActivityRead(id);
    setIsMobileDetailOpen(true);
  };

  // Delete selected activity
  const handleDeleteActivity = (id: string) => {
    deleteActivity(id);
    if (selectedActivityId === id) {
      setSelectedActivityId(null);
      setIsMobileDetailOpen(false);
    }
    toast.success("Activity log entry deleted");
  };

  // Helper to format messages highlighting single quotes
  const formatMessage = (msg: string) => {
    const parts = msg.split(/'([^']+)'/g);
    return parts.map((part, index) => {
      if (index % 2 === 1) {
        return (
          <strong key={index} className="font-bold text-foreground">
            '{part}'
          </strong>
        );
      }
      return <span key={index} className="text-muted-foreground">{part}</span>;
    });
  };

  // Try to find board ID matching boardName
  const getAssociatedBoardId = (boardName?: string) => {
    if (!boardName) return null;
    const board = boards.find(b => b.name.toLowerCase() === boardName.toLowerCase());
    return board ? board.id : null;
  };

  // Generate JSON Payload representation
  const getJsonPayload = (act: any) => {
    return JSON.stringify({
      id: act.id,
      event_type: act.type,
      userId: act.userId,
      message: act.message,
      meta: {
        workspace_context: act.boardName || null,
        target_name: act.goalTitle || null,
        authenticated: true
      },
      client_timestamp: act.timestamp,
      processed: true
    }, null, 2);
  };

  return (
    <Layout title="Activity History">
      <div className="p-8 max-w-7xl mx-auto space-y-8 animate-in fade-in duration-300">
        
        {/* Header Block */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-border/40 pb-6">
          <div className="space-y-1.5">
            <h1 className="text-3xl font-extrabold tracking-tight text-foreground flex items-center gap-2">
              <Database className="w-8 h-8 text-primary" />
              System Activity Log
            </h1>
            <p className="text-sm text-muted-foreground">
              A comprehensive audits history of workspace, board, task, and goal updates.
            </p>
          </div>
          
          <button
            onClick={() => {
              markAllActivitiesAsRead();
              toast.success("All activities marked as read");
            }}
            className="flex items-center gap-2 px-4 py-2 bg-primary/10 border border-primary/20 text-primary hover:bg-primary/20 text-xs font-bold uppercase tracking-wider rounded-lg transition cursor-pointer"
          >
            <Check className="w-4 h-4" /> Mark all as read
          </button>
        </div>

        {/* Audit Stats mini-grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          <div className="bg-card border border-border rounded-xl p-5 shadow-xs flex items-center justify-between hover:border-primary/25 transition duration-200">
            <div className="space-y-1">
              <span className="text-[10px] text-muted-foreground font-bold uppercase tracking-wider">Total Actions Logged</span>
              <h3 className="text-2xl font-black text-foreground">{totalLogs}</h3>
              <p className="text-[10px] text-muted-foreground">all-time records in database</p>
            </div>
            <div className="p-3 rounded-xl bg-primary/10 text-primary"><Database size={20} /></div>
          </div>
          <div className="bg-card border border-border rounded-xl p-5 shadow-xs flex items-center justify-between hover:border-amber-500/25 transition duration-200">
            <div className="space-y-1">
              <span className="text-[10px] text-muted-foreground font-bold uppercase tracking-wider">Unread Alerts</span>
              <h3 className="text-2xl font-black text-amber-500">{unreadLogs}</h3>
              <p className="text-[10px] text-muted-foreground">requiring immediate review</p>
            </div>
            <div className="p-3 rounded-xl bg-amber-500/10 text-amber-500"><AlertCircle size={20} /></div>
          </div>
          <div className="bg-card border border-border rounded-xl p-5 shadow-xs flex items-center justify-between hover:border-indigo-500/25 transition duration-200">
            <div className="space-y-1">
              <span className="text-[10px] text-muted-foreground font-bold uppercase tracking-wider">Top Workspace Activity</span>
              <h3 className="text-lg font-extrabold text-foreground truncate max-w-[160px]" title={mostActiveWorkspace}>
                {mostActiveWorkspace}
              </h3>
              <p className="text-[10px] text-muted-foreground">most frequent database target</p>
            </div>
            <div className="p-3 rounded-xl bg-indigo-500/10 text-indigo-500"><BarChart2 size={20} /></div>
          </div>
        </div>

        {/* Master-Detail Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* Left Column (lg:col-span-5) - Search, Filters & Scrollable List */}
          <div className="lg:col-span-5 space-y-4">
            
            {/* Search Input */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={16} />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search log messages or workspaces..."
                className="w-full pl-10 pr-4 py-2.5 bg-card/60 border border-border rounded-xl text-sm outline-none focus:ring-1 focus:ring-primary text-foreground"
              />
            </div>

            {/* Filter Segment Tabs */}
            <div className="flex bg-muted/40 border border-border/50 p-1 rounded-xl gap-1">
              {[
                { id: "all", label: "All" },
                { id: "boards", label: "Boards" },
                { id: "goals", label: "Goals" },
                { id: "unread", label: "Unread" }
              ].map(tab => (
                <button
                  key={tab.id}
                  onClick={() => setSelectedType(tab.id)}
                  className={`flex-1 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider transition cursor-pointer ${
                    selectedType === tab.id 
                      ? "bg-card text-foreground shadow-xs" 
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Scrollable List Container */}
            <div className="bg-card border border-border rounded-2xl flex flex-col overflow-hidden max-h-[580px] min-h-[420px] shadow-sm">
              <div className="overflow-y-auto divide-y divide-border/40 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden flex-grow p-2 space-y-1.5">
                {sortedActivities.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-28 text-center px-4">
                    <Database className="w-12 h-12 text-muted-foreground/35 mb-4" />
                    <p className="text-sm font-bold text-foreground">No matching entries</p>
                    <p className="text-xs text-muted-foreground mt-1 max-w-[200px]">
                      Try adjusting filters or typing another keyword.
                    </p>
                  </div>
                ) : (
                  sortedActivities.map(act => {
                    const Icon = getActivityIcon(act.type);
                    const colorClass = getActivityIconColor(act.type);
                    const timeAgo = formatDistanceToNow(parseISO(act.timestamp), { addSuffix: true });
                    const isSelected = selectedActivityId === act.id;

                    return (
                      <div
                        key={act.id}
                        onClick={() => handleSelectActivity(act.id)}
                        className={`group relative flex items-start gap-4 p-4 cursor-pointer transition-all rounded-xl border ${
                          isSelected 
                            ? "bg-primary/10 border-primary/30" 
                            : !act.read
                              ? "bg-primary/[0.02] border-primary/20 hover:border-primary/40 hover:bg-primary/[0.04]"
                              : "bg-transparent border-transparent hover:bg-muted/30"
                        }`}
                      >
                        {/* Glow dot indicator on unread items */}
                        {!act.read && (
                          <div className="absolute top-4 right-4 flex h-1.5 w-1.5 shrink-0">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-primary"></span>
                          </div>
                        )}

                        <div className={`p-2 rounded-lg shrink-0 ${colorClass} mt-0.5`}>
                          <Icon size={14} />
                        </div>
                        
                        <div className="flex-grow min-w-0 space-y-1">
                          <div className="flex justify-between items-center gap-2 pr-4">
                            <span className="text-[9px] text-muted-foreground font-bold uppercase tracking-wider">
                              {act.type.replace("_", " ")}
                            </span>
                            <span className="text-[9px] text-muted-foreground/70 whitespace-nowrap">
                              {timeAgo}
                            </span>
                          </div>
                          
                          <p className={`text-xs truncate ${isSelected ? "font-bold text-foreground" : "text-muted-foreground"}`}>
                            {act.message.replace(/'/g, "")}
                          </p>

                          {act.boardName && (
                            <span className="inline-block text-[8px] font-bold text-primary/80 bg-primary/10 border border-primary/20 px-1.5 py-0.5 rounded uppercase mt-1">
                              {act.boardName}
                            </span>
                          )}
                        </div>

                        <ChevronRight size={13} className="text-muted-foreground/45 shrink-0 self-center opacity-0 group-hover:opacity-100 transition-opacity" />
                      </div>
                    );
                  })
                )}
              </div>
              <div className="p-3 bg-muted/20 border-t border-border/40 text-[10px] text-muted-foreground text-center font-medium">
                Total Rendered Logs: {sortedActivities.length}
              </div>
            </div>
          </div>

          {/* Right Column (lg:col-span-7) - Details Inspector Pane (Desktop) */}
          <div className="hidden lg:block lg:col-span-7 sticky top-8">
            {!selectedActivity ? (
              <div className="bg-card border border-border border-dashed rounded-2xl p-12 flex flex-col justify-center items-center text-center min-h-[580px] shadow-xs">
                <Database className="w-16 h-16 text-muted-foreground/25 mb-4 animate-pulse" />
                <h3 className="text-base font-bold text-foreground">Select an Activity Entry</h3>
                <p className="text-xs text-muted-foreground mt-1.5 max-w-sm leading-relaxed">
                  Click on any logged audit entry in the sidebar to review the associated database metadata payload and trace details.
                </p>
              </div>
            ) : (
              <div className="bg-card border border-border rounded-2xl p-8 shadow-sm flex flex-col justify-between min-h-[580px] hover:border-primary/20 transition-all duration-300">
                <div className="space-y-6">
                  {/* Category Header */}
                  <div className="flex items-center justify-between border-b border-border/40 pb-4">
                    <div className="flex items-center gap-3">
                      <div className={`p-3 rounded-xl ${getActivityIconColor(selectedActivity.type)}`}>
                        {(() => {
                          const Icon = getActivityIcon(selectedActivity.type);
                          return <Icon size={22} />;
                        })()}
                      </div>
                      <div>
                        <span className="text-[9px] font-bold text-muted-foreground uppercase tracking-widest block">Audit Log Category</span>
                        <h2 className="text-base font-extrabold text-foreground capitalize">
                          {selectedActivity.type.replace("_", " ")}
                        </h2>
                      </div>
                    </div>
                    
                    <button 
                      onClick={() => handleDeleteActivity(selectedActivity.id)}
                      className="p-2 bg-destructive/5 hover:bg-destructive/10 text-destructive rounded-lg transition-colors cursor-pointer"
                      title="Delete log entry"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>

                  {/* Message details */}
                  <div className="space-y-2">
                    <span className="text-[9px] text-muted-foreground uppercase tracking-wider block font-bold">Execution Message</span>
                    <div className="p-4 bg-muted/40 border border-border/40 rounded-xl text-xs leading-relaxed text-foreground font-medium">
                      {formatMessage(selectedActivity.message)}
                    </div>
                  </div>

                  {/* Metadata fields */}
                  <div className="grid grid-cols-2 gap-4 bg-muted/10 border border-border/30 rounded-xl p-4">
                    <div className="space-y-1">
                      <span className="text-[9px] text-muted-foreground uppercase tracking-wider block font-bold">Relative Age</span>
                      <div className="flex items-center gap-1.5 text-xs text-foreground font-bold">
                        <Clock size={13} className="text-primary" />
                        {formatDistanceToNow(parseISO(selectedActivity.timestamp), { addSuffix: true })}
                      </div>
                    </div>
                    <div className="space-y-1">
                      <span className="text-[9px] text-muted-foreground uppercase tracking-wider block font-bold">Logged Timestamp</span>
                      <div className="flex items-center gap-1.5 text-xs text-foreground font-bold">
                        <Calendar size={13} className="text-primary" />
                        {new Date(selectedActivity.timestamp).toLocaleString()}
                      </div>
                    </div>
                  </div>

                  {/* JSON Payload Explorer */}
                  <div className="space-y-2">
                    <span className="text-[9px] text-muted-foreground uppercase tracking-wider block font-bold">System Audit Payload (JSON)</span>
                    <div className="bg-zinc-950 border border-border/80 rounded-xl p-4 font-mono text-[10px] text-zinc-400 overflow-x-auto select-all relative group/code max-h-[160px]">
                      <div className="absolute top-2 right-2 opacity-0 group-hover/code:opacity-100 transition text-[9px] bg-zinc-900 border border-border px-1.5 py-0.5 rounded text-zinc-400">
                        Double-click to select all
                      </div>
                      <code>{getJsonPayload(selectedActivity)}</code>
                    </div>
                  </div>

                  {/* Context Links */}
                  {selectedActivity.boardName && (
                    <div className="space-y-2 border-t border-border/40 pt-5">
                      <span className="text-[9px] text-muted-foreground uppercase tracking-wider block font-bold">Related Board Workspace</span>
                      <div className="flex items-center justify-between p-3.5 bg-muted/20 border border-border/40 rounded-xl text-xs">
                        <span className="font-bold text-foreground">{selectedActivity.boardName}</span>
                        {(() => {
                          const bId = getAssociatedBoardId(selectedActivity.boardName);
                          return bId ? (
                            <button
                              onClick={() => navigate(`/board/${bId}`)}
                              className="text-xs text-primary hover:underline font-bold flex items-center gap-1"
                            >
                              Open Board Workspace <ArrowRight size={12} />
                            </button>
                          ) : null;
                        })()}
                      </div>
                    </div>
                  )}
                </div>

                {/* Footer System logs info */}
                <div className="border-t border-border/40 pt-4 flex justify-between items-center text-[9px] text-muted-foreground font-mono">
                  <span>Audit Entry ID</span>
                  <span className="text-foreground/75">{selectedActivity.id}</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Detail Modal Dialog */}
      {selectedActivity && isMobileDetailOpen && (
        <div className="fixed inset-0 bg-black/60 z-[100] flex items-end sm:items-center justify-center p-4 backdrop-blur-xs lg:hidden" onClick={() => setIsMobileDetailOpen(false)}>
          <div className="bg-card border border-border rounded-t-2xl sm:rounded-2xl shadow-2xl w-full max-w-md p-6 max-h-[85vh] overflow-y-auto animate-in slide-in-from-bottom duration-200" onClick={e => e.stopPropagation()}>
            {/* Modal Header */}
            <div className="flex justify-between items-start border-b border-border pb-3.5 mb-4">
              <div className="flex items-center gap-2.5">
                <div className={`p-2 rounded-lg ${getActivityIconColor(selectedActivity.type)}`}>
                  {(() => {
                    const Icon = getActivityIcon(selectedActivity.type);
                    return <Icon size={18} />;
                  })()}
                </div>
                <div>
                  <span className="text-[8px] font-bold text-muted-foreground uppercase tracking-wider block">Log Entry Type</span>
                  <h3 className="font-extrabold text-foreground capitalize">{selectedActivity.type.replace("_", " ")}</h3>
                </div>
              </div>
              <button onClick={() => setIsMobileDetailOpen(false)} className="text-muted-foreground hover:text-foreground p-1 hover:bg-accent rounded-lg">
                <X size={18} />
              </button>
            </div>

            {/* Modal Content */}
            <div className="space-y-5">
              <div className="space-y-1">
                <span className="text-[9px] text-muted-foreground uppercase tracking-wider block font-bold">Activity Log message</span>
                <div className="p-3 bg-muted/40 border border-border/60 rounded-xl text-xs leading-relaxed text-foreground font-medium">
                  {formatMessage(selectedActivity.message)}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 border-b border-border/30 pb-4">
                <div>
                  <span className="text-[9px] text-muted-foreground uppercase tracking-wider block font-bold">Relative time</span>
                  <span className="text-xs text-foreground font-bold flex items-center gap-1 mt-1">
                    <Clock size={12} className="text-primary" />
                    {formatDistanceToNow(parseISO(selectedActivity.timestamp), { addSuffix: true })}
                  </span>
                </div>
                <div>
                  <span className="text-[9px] text-muted-foreground uppercase tracking-wider block font-bold">Date Logged</span>
                  <span className="text-xs text-foreground font-bold flex items-center gap-1 mt-1">
                    <Calendar size={12} className="text-primary" />
                    {new Date(selectedActivity.timestamp).toLocaleDateString()}
                  </span>
                </div>
              </div>

              {/* JSON Payload representation */}
              <div className="space-y-2">
                <span className="text-[9px] text-muted-foreground uppercase tracking-wider block font-bold">System Payload (JSON)</span>
                <div className="bg-zinc-950 border border-border/80 rounded-xl p-3.5 font-mono text-[9px] text-zinc-400 overflow-x-auto max-h-[130px]">
                  <code>{getJsonPayload(selectedActivity)}</code>
                </div>
              </div>

              {/* Related Board info */}
              {selectedActivity.boardName && (
                <div className="space-y-1">
                  <span className="text-[9px] text-muted-foreground uppercase tracking-wider block font-bold">Associated Board</span>
                  <div className="flex justify-between items-center p-2.5 bg-muted/20 border border-border/40 rounded-xl text-xs">
                    <span className="font-bold text-foreground truncate max-w-[150px]">{selectedActivity.boardName}</span>
                    {(() => {
                      const bId = getAssociatedBoardId(selectedActivity.boardName);
                      return bId ? (
                        <button
                          onClick={() => {
                            setIsMobileDetailOpen(false);
                            navigate(`/board/${bId}`);
                          }}
                          className="text-xs text-primary hover:underline font-bold"
                        >
                          Open Board
                        </button>
                      ) : null;
                    })()}
                  </div>
                </div>
              )}
            </div>

            {/* Modal Actions */}
            <div className="flex gap-2.5 mt-6 border-t border-border pt-4">
              <button 
                onClick={() => setIsMobileDetailOpen(false)} 
                className="flex-grow py-2 border border-border hover:bg-accent text-foreground text-xs font-semibold rounded-lg transition cursor-pointer"
              >
                Close
              </button>
              <button 
                onClick={() => handleDeleteActivity(selectedActivity.id)}
                className="flex-grow py-2 bg-destructive text-destructive-foreground hover:bg-destructive/95 text-xs font-bold rounded-lg transition flex items-center justify-center gap-1 cursor-pointer"
              >
                <Trash2 size={13} /> Delete Entry
              </button>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}
