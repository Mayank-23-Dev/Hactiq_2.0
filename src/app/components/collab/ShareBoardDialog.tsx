import React, { useState, useEffect } from "react";
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogDescription 
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "@/components/ui/select";
import { 
  Copy, 
  Check, 
  UserPlus, 
  Trash2, 
  Shield, 
  Eye, 
  Edit3, 
  Users, 
  Link as LinkIcon,
  Crown,
  Globe,
  Lock,
  Unlock,
  ExternalLink,
  ShieldCheck,
  CheckCircle2,
  Sparkles,
  Info
} from "lucide-react";
import { toast } from "sonner";
import { useApp, Board, BoardMember } from "../../store";
import { useAuth } from "../../../contexts/AuthContext";

interface ShareBoardDialogProps {
  board: Board;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ShareBoardDialog({ board, open, onOpenChange }: ShareBoardDialogProps) {
  const { 
    boardMembers, 
    fetchBoardMembers, 
    inviteMemberToBoard, 
    removeMemberFromBoard, 
    getBoardInviteLink,
    updateBoardInviteRole,
    getBoardRole,
    getBoardPublicShareLink,
    toggleBoardPublicView
  } = useApp();
  
  const { uid, userProfile } = useAuth();

  // Tab state: "collab" = Team Collaboration, "readonly" = Share Without Collaboration
  const [activeTab, setActiveTab] = useState<"collab" | "readonly">("collab");

  // Collaboration tab states
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"editor" | "viewer">(board.inviteRole || "editor");
  const [inviteLinkCopied, setInviteLinkCopied] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Read-only tab states
  const [publicViewEnabled, setPublicViewEnabled] = useState<boolean>(!!board.publicViewEnabled);
  const [publicLinkCopied, setPublicLinkCopied] = useState(false);
  const [isTogglingPublic, setIsTogglingPublic] = useState(false);

  const currentRole = getBoardRole(board.id);
  const isOwner = currentRole === "owner";
  const members = boardMembers[board.id] || [];

  const ownerName = isOwner ? (userProfile?.name || "You") : (board.ownerName || "Board Owner");
  const ownerEmail = isOwner ? (userProfile?.email || "") : (board.ownerEmail || "");
  const ownerAvatar = isOwner 
    ? (userProfile?.avatar || (userProfile?.name ? userProfile.name.slice(0, 2).toUpperCase() : "ME")) 
    : (board.ownerAvatar || (board.ownerName ? board.ownerName.slice(0, 2).toUpperCase() : "OW"));

  useEffect(() => {
    if (open) {
      fetchBoardMembers(board.id);
      setInviteRole(board.inviteRole || "editor");
      setPublicViewEnabled(!!board.publicViewEnabled);
    }
  }, [open, board.id, board.inviteRole, board.publicViewEnabled, fetchBoardMembers]);

  const handleCopyInviteLink = () => {
    const link = getBoardInviteLink(board.id);
    navigator.clipboard.writeText(link);
    setInviteLinkCopied(true);
    toast.success("1-Click collaboration link copied to clipboard!");
    setTimeout(() => setInviteLinkCopied(false), 2500);
  };

  const handleCopyPublicLink = () => {
    const link = getBoardPublicShareLink(board.id);
    navigator.clipboard.writeText(link);
    setPublicLinkCopied(true);
    toast.success("Read-only public link copied to clipboard!");
    setTimeout(() => setPublicLinkCopied(false), 2500);
  };

  const handleTogglePublicView = async () => {
    if (!isOwner) return;
    setIsTogglingPublic(true);
    try {
      const nextState = !publicViewEnabled;
      setPublicViewEnabled(nextState);
      await toggleBoardPublicView(board.id, nextState);
    } finally {
      setIsTogglingPublic(false);
    }
  };

  const handleRoleChange = async (newRole: "editor" | "viewer") => {
    setInviteRole(newRole);
    if (isOwner) {
      await updateBoardInviteRole(board.id, newRole);
    }
  };

  const handleInviteByEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    setIsSubmitting(true);
    try {
      await inviteMemberToBoard(board.id, inviteEmail.trim(), inviteRole);
      setInviteEmail("");
    } finally {
      setIsSubmitting(false);
    }
  };

  const publicLink = getBoardPublicShareLink(board.id);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[95%] sm:max-w-lg bg-card border border-border text-foreground p-6 rounded-3xl shadow-2xl overflow-hidden">
        {/* Header */}
        <DialogHeader className="space-y-2">
          <div className="flex items-center gap-2.5">
            <div 
              className="w-8 h-8 rounded-xl flex items-center justify-center font-bold text-xs"
              style={{ backgroundColor: `${board.color || "#6366f1"}20`, color: board.color || "#6366f1" }}
            >
              <Users size={16} />
            </div>
            <DialogTitle className="text-xl font-black">
              Share "{board.name}"
            </DialogTitle>
          </div>
          <DialogDescription className="text-xs text-muted-foreground">
            Choose whether to invite collaborators to work together, or share a read-only showcase link without collaboration.
          </DialogDescription>
        </DialogHeader>

        {/* Tab Switcher: Collaboration vs No Collaboration */}
        <div className="flex p-1 bg-muted/40 border border-border/50 rounded-2xl gap-1 mt-1">
          <button
            type="button"
            onClick={() => setActiveTab("collab")}
            className={`flex-1 py-2 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === "collab"
                ? "bg-background text-foreground shadow-sm font-black"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Users size={14} className={activeTab === "collab" ? "text-primary" : ""} />
            <span>Team Collaboration</span>
          </button>
          
          <button
            type="button"
            onClick={() => setActiveTab("readonly")}
            className={`flex-1 py-2 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === "readonly"
                ? "bg-background text-foreground shadow-sm font-black"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Eye size={14} className={activeTab === "readonly" ? "text-primary" : ""} />
            <span>View-Only (No Collab)</span>
          </button>
        </div>

        {activeTab === "collab" ? (
          /* TAB 1: TEAM COLLABORATION */
          <div className="space-y-5 pt-1 animate-in fade-in-50 duration-200">
            {/* 1-Click Shareable Link Section */}
            <div className="space-y-2.5 p-4 rounded-2xl bg-muted/40 border border-border/60">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-foreground flex items-center gap-1.5">
                  <LinkIcon size={14} className="text-primary" />
                  1-Click Collaboration Link
                </label>
                
                {isOwner && (
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-muted-foreground">Join as:</span>
                    <Select value={inviteRole} onValueChange={(val: "editor" | "viewer") => handleRoleChange(val)}>
                      <SelectTrigger className="h-7 px-2 text-xs bg-background border-border/60 rounded-lg font-semibold">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="editor" className="text-xs">
                          <span className="flex items-center gap-1.5 font-semibold">
                            <Edit3 size={12} className="text-primary" /> Editor (Full access)
                          </span>
                        </SelectItem>
                        <SelectItem value="viewer" className="text-xs">
                          <span className="flex items-center gap-1.5 font-semibold">
                            <Eye size={12} className="text-amber-500" /> Viewer (Member)
                          </span>
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </div>

              <p className="text-[11px] text-muted-foreground">
                Teammates who join with this link become permanent board members with {inviteRole === "editor" ? "Editor access (can create, edit, move cards, & comment)" : "Viewer access (can view & comment)"}.
              </p>

              <div className="flex gap-2">
                <Input 
                  readOnly 
                  value={getBoardInviteLink(board.id)} 
                  className="bg-background/80 text-xs font-mono h-9 select-all cursor-pointer border-border rounded-xl"
                  onClick={(e) => (e.target as HTMLInputElement).select()}
                />
                <Button 
                  onClick={handleCopyInviteLink} 
                  className="gap-1.5 shrink-0 h-9 font-bold text-xs cursor-pointer rounded-xl"
                  variant={inviteLinkCopied ? "secondary" : "default"}
                >
                  {inviteLinkCopied ? (
                    <>
                      <Check size={14} className="text-emerald-500" /> Copied!
                    </>
                  ) : (
                    <>
                      <Copy size={14} /> Copy Link
                    </>
                  )}
                </Button>
              </div>
            </div>

            {/* Invite by Email */}
            {isOwner && (
              <form onSubmit={handleInviteByEmail} className="space-y-2">
                <label className="text-xs font-bold text-foreground flex items-center gap-1.5">
                  <UserPlus size={14} className="text-primary" />
                  Invite by Email
                </label>
                <div className="flex gap-2">
                  <Input
                    type="email"
                    placeholder="teammate@example.com"
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    className="h-9 text-xs bg-background border-border rounded-xl"
                  />
                  <Button 
                    type="submit" 
                    disabled={isSubmitting || !inviteEmail.trim()} 
                    className="h-9 font-bold text-xs shrink-0 cursor-pointer rounded-xl"
                  >
                    Invite
                  </Button>
                </div>
              </form>
            )}

            {/* Active Collaborators List */}
            <div className="space-y-2.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center justify-between">
                <span>Active Collaborators ({members.length + 1})</span>
              </h4>

              <div className="space-y-2 max-h-44 overflow-y-auto pr-1 [scrollbar-width:thin]">
                {/* Board Owner Entry */}
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-background/60 border border-border/50">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-full bg-primary/20 text-primary flex items-center justify-center font-bold text-xs shrink-0">
                      {ownerAvatar}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-foreground truncate flex items-center gap-1.5">
                        <span>{ownerName}</span>
                        <span className="text-muted-foreground text-[10px] font-normal">({isOwner ? "You" : "Owner"})</span>
                        <Crown size={12} className="text-amber-400" />
                      </p>
                      <p className="text-[10px] text-muted-foreground truncate">
                        {ownerEmail || (isOwner ? "Owner" : "Full administrator")}
                      </p>
                    </div>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-500 border border-amber-500/20">
                    Owner
                  </span>
                </div>

                {/* Invited Members */}
                {members.map((member) => (
                  <div 
                    key={member.id} 
                    className="flex items-center justify-between p-2.5 rounded-xl bg-background/40 border border-border/40 hover:bg-muted/40 transition"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center font-bold text-xs text-foreground shrink-0 border border-border">
                        {member.avatar || "U"}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-foreground truncate">
                          {member.name || member.email}
                        </p>
                        {member.email && (
                          <p className="text-[10px] text-muted-foreground truncate">{member.email}</p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${
                        member.role === "editor" 
                          ? "bg-primary/10 text-primary border-primary/20" 
                          : "bg-muted text-muted-foreground border-border"
                      }`}>
                        {member.role === "editor" ? "Editor" : "Viewer"}
                      </span>

                      {isOwner && (
                        <button
                          onClick={() => removeMemberFromBoard(board.id, member.id)}
                          className="p-1.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-lg transition cursor-pointer"
                          title="Remove member"
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          /* TAB 2: SHARE WITHOUT COLLABORATION (READ-ONLY SHOWCASE LINK) */
          <div className="space-y-4 pt-1 animate-in fade-in-50 duration-200">
            {/* Enable/Disable Toggle Banner */}
            <div className="p-4 rounded-2xl bg-muted/40 border border-border/60 space-y-3">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
                    <Globe size={14} className="text-primary" />
                    Read-Only Public Link
                  </span>
                  <p className="text-[11px] text-muted-foreground">
                    Share a live view of your board without inviting team members or allowing edits.
                  </p>
                </div>

                {isOwner && (
                  <button
                    type="button"
                    onClick={handleTogglePublicView}
                    disabled={isTogglingPublic}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                      publicViewEnabled 
                        ? "bg-emerald-500 text-white shadow-sm hover:bg-emerald-600" 
                        : "bg-muted text-muted-foreground hover:text-foreground border border-border"
                    }`}
                  >
                    {publicViewEnabled ? <Unlock size={12} /> : <Lock size={12} />}
                    <span>{publicViewEnabled ? "Enabled" : "Disabled"}</span>
                  </button>
                )}
              </div>

              {publicViewEnabled ? (
                /* Link when enabled */
                <div className="space-y-2 pt-1">
                  <div className="flex gap-2">
                    <Input 
                      readOnly 
                      value={publicLink} 
                      className="bg-background/80 text-xs font-mono h-9 select-all cursor-pointer border-border rounded-xl"
                      onClick={(e) => (e.target as HTMLInputElement).select()}
                    />
                    <Button 
                      onClick={handleCopyPublicLink} 
                      className="gap-1.5 shrink-0 h-9 font-bold text-xs cursor-pointer rounded-xl"
                      variant={publicLinkCopied ? "secondary" : "default"}
                    >
                      {publicLinkCopied ? (
                        <>
                          <Check size={14} className="text-emerald-500" /> Copied!
                        </>
                      ) : (
                        <>
                          <Copy size={14} /> Copy Link
                        </>
                      )}
                    </Button>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-1">
                    <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
                      <CheckCircle2 size={12} /> Public link is active
                    </span>
                    <a
                      href={publicLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary hover:underline font-bold inline-flex items-center gap-1"
                    >
                      <span>Preview Board</span>
                      <ExternalLink size={11} />
                    </a>
                  </div>
                </div>
              ) : (
                /* Notice when disabled */
                <div className="p-3 rounded-xl bg-background/60 border border-border/40 text-xs text-muted-foreground flex items-center justify-between gap-3">
                  <span>Public link is currently disabled. Toggle it above to share without collaboration.</span>
                  {isOwner && (
                    <Button 
                      size="sm" 
                      onClick={handleTogglePublicView} 
                      className="h-7 text-xs font-bold shrink-0 cursor-pointer"
                    >
                      Enable Link
                    </Button>
                  )}
                </div>
              )}
            </div>

            {/* Feature Comparison Checklist */}
            <div className="p-4 rounded-2xl bg-background/60 border border-border/50 space-y-2.5">
              <h5 className="text-[11px] font-black uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <ShieldCheck size={13} className="text-primary" />
                What happens with this View-Only link?
              </h5>
              
              <ul className="space-y-1.5 text-xs text-muted-foreground">
                <li className="flex items-start gap-2">
                  <Check size={13} className="text-emerald-500 mt-0.5 shrink-0" />
                  <span><strong>No Team Collaboration:</strong> Visitors are not added to your workspace or team members list.</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check size={13} className="text-emerald-500 mt-0.5 shrink-0" />
                  <span><strong>Strictly Read-Only:</strong> Cards and columns cannot be moved, edited, renamed, or deleted.</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check size={13} className="text-emerald-500 mt-0.5 shrink-0" />
                  <span><strong>No Sign-In Required:</strong> Anyone with the URL can view the live board immediately.</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check size={13} className="text-emerald-500 mt-0.5 shrink-0" />
                  <span><strong>Comments Disabled:</strong> Task comments and discussions are hidden from read-only viewers.</span>
                </li>
              </ul>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
