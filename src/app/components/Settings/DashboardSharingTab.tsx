// src/app/components/Settings/DashboardSharingTab.tsx
import React, { useState } from "react";
import { useNavigate } from "react-router";
import { 
  Users, UserPlus, Trash2, Mail, Eye, ShieldCheck, 
  Clock, AlertCircle, ArrowRight, CheckCircle2, X 
} from "lucide-react";
import { toast } from "sonner";
import { useApp, DashboardShare } from "../../store";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { format } from "date-fns";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter
} from "@/components/ui/dialog";

export function DashboardSharingTab() {
  const { 
    dashboardShares, 
    sharedWithMeDashboards, 
    shareDashboardWithEmail, 
    revokeDashboardShare, 
    switchToFriendDashboard,
    userProfile 
  } = useApp();
  
  const navigate = useNavigate();
  const [emailInput, setEmailInput] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Revoke confirmation dialog state
  const [shareToRevoke, setShareToRevoke] = useState<DashboardShare | null>(null);

  const handleGrantAccess = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailInput.trim()) {
      toast.error("Please enter a friend's email address");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await shareDashboardWithEmail(emailInput);
      if (res.success) {
        toast.success(res.message);
        setEmailInput("");
      } else {
        toast.error(res.message);
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to grant dashboard access");
    } finally {
      setIsSubmitting(false);
    }
  };

  const confirmRevoke = async () => {
    if (!shareToRevoke) return;
    try {
      await revokeDashboardShare(shareToRevoke.id);
      toast.success(`Revoked dashboard access for ${shareToRevoke.sharedWithEmail}`);
    } catch (err) {
      toast.error("Failed to revoke access");
    } finally {
      setShareToRevoke(null);
    }
  };

  const handleViewFriendDashboard = async (share: DashboardShare) => {
    await switchToFriendDashboard(share);
    navigate("/");
  };

  return (
    <div className="bg-card border border-border rounded-2xl p-4 sm:p-8 shadow-sm space-y-8 relative overflow-hidden">
      {/* Header */}
      <div className="flex flex-col gap-2 border-b border-border/40 pb-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-bold">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-foreground">
              Dashboard Sharing
            </h2>
            <p className="text-sm text-muted-foreground">
              Grant view access to friends or accountability partners by email, and view dashboards shared with you.
            </p>
          </div>
        </div>
      </div>

      {/* SECTION 1: SHARE YOUR DASHBOARD */}
      <div className="space-y-5">
        <div>
          <h3 className="text-base font-bold text-foreground flex items-center gap-2">
            <UserPlus size={18} className="text-primary" />
            Share Your Dashboard
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Enter a friend's Gmail or email. They will receive read-only view access to your goals, streaks, tasks, and productivity metrics.
          </p>
        </div>

        {/* Input Form */}
        <form onSubmit={handleGrantAccess} className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground w-4 h-4" />
            <Input
              type="email"
              placeholder="friend@gmail.com"
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              className="pl-10 h-11 rounded-xl bg-muted/20 border-border text-sm"
              disabled={isSubmitting}
            />
          </div>
          <Button
            type="submit"
            disabled={isSubmitting || !emailInput.trim()}
            className="h-11 px-6 rounded-xl font-bold gap-2 cursor-pointer shrink-0"
          >
            <UserPlus size={16} />
            {isSubmitting ? "Granting..." : "Grant View Access"}
          </Button>
        </form>

        {/* Informational Callout */}
        <div className="p-3.5 bg-primary/5 border border-primary/20 rounded-2xl flex items-start gap-3 text-xs text-muted-foreground">
          <ShieldCheck size={18} className="text-primary shrink-0 mt-0.5" />
          <div>
            <strong className="text-foreground font-semibold">Security & Privacy: </strong>
            Sharing is completely <span className="font-semibold text-primary">Read-Only</span>. 
            Your friends cannot edit, delete, or modify your tasks or goals. You can revoke access at any time.
          </div>
        </div>

        {/* Currently Shared List */}
        <div className="space-y-3 pt-2">
          <h4 className="text-xs font-black uppercase tracking-wider text-muted-foreground">
            People Who Can View Your Dashboard ({dashboardShares.length})
          </h4>

          {dashboardShares.length === 0 ? (
            <div className="p-6 rounded-2xl border border-dashed border-border/70 text-center bg-muted/10">
              <Users size={28} className="mx-auto text-muted-foreground/40 mb-2" />
              <p className="text-xs font-semibold text-muted-foreground">
                You haven't shared your dashboard with anyone yet.
              </p>
              <p className="text-[11px] text-muted-foreground/70 mt-0.5">
                Add a friend's email above to allow them to view your daily progress.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2.5">
              {dashboardShares.map((share) => (
                <div
                  key={share.id}
                  className="p-3.5 sm:p-4 rounded-2xl border border-border/70 bg-card hover:bg-muted/20 transition flex items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary font-bold flex items-center justify-center text-xs shrink-0">
                      {share.sharedWithEmail.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-sm text-foreground truncate">
                          {share.sharedWithEmail}
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                          Viewer (Read-Only)
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground mt-0.5">
                        <Clock size={12} />
                        <span>Access granted {format(new Date(share.createdAt), "MMM d, yyyy")}</span>
                      </div>
                    </div>
                  </div>

                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setShareToRevoke(share)}
                    className="text-destructive hover:bg-destructive/10 hover:text-destructive h-9 px-3 rounded-xl gap-1.5 text-xs font-bold cursor-pointer shrink-0"
                  >
                    <Trash2 size={14} />
                    <span className="hidden sm:inline">Revoke</span>
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="border-t border-border/50 pt-8 space-y-5">
        {/* SECTION 2: DASHBOARDS SHARED WITH YOU */}
        <div>
          <h3 className="text-base font-bold text-foreground flex items-center gap-2">
            <Eye size={18} className="text-primary" />
            Dashboards Shared With You
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Friends who have granted you permission to view their productivity dashboards.
          </p>
        </div>

        {sharedWithMeDashboards.length === 0 ? (
          <div className="p-8 rounded-2xl border border-dashed border-border/70 text-center bg-muted/10 space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-muted/40 text-muted-foreground flex items-center justify-center mx-auto">
              <Mail size={22} />
            </div>
            <h4 className="text-sm font-bold text-foreground">No shared dashboards yet</h4>
            <p className="text-xs text-muted-foreground max-w-md mx-auto">
              When a friend adds your email (<span className="font-semibold text-primary">{userProfile?.email || "your email"}</span>) to their dashboard sharing settings, their dashboard will appear here.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {sharedWithMeDashboards.map((share) => (
              <div
                key={share.id}
                className="p-5 rounded-2xl border border-border/80 bg-linear-to-b from-card to-muted/20 hover:border-primary/40 transition shadow-sm flex flex-col justify-between gap-4"
              >
                <div className="flex items-start gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-linear-to-br from-primary to-accent text-white font-black flex items-center justify-center text-sm shadow-md shrink-0">
                    {share.ownerAvatar || share.ownerName.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h4 className="font-bold text-foreground text-sm truncate">
                      {share.ownerName}'s Dashboard
                    </h4>
                    <p className="text-xs text-muted-foreground truncate">
                      {share.ownerEmail}
                    </p>
                    <div className="inline-flex items-center gap-1.5 mt-2 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-primary/10 text-primary border border-primary/20">
                      <CheckCircle2 size={11} /> View Access Granted
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-border/40 flex items-center justify-between">
                  <span className="text-[11px] text-muted-foreground">
                    Shared on {format(new Date(share.createdAt), "MMM d, yyyy")}
                  </span>
                  <Button
                    onClick={() => handleViewFriendDashboard(share)}
                    size="sm"
                    className="rounded-xl font-bold gap-1.5 h-8 text-xs cursor-pointer shadow-xs"
                  >
                    <Eye size={13} />
                    View Dashboard
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* REVOKE CONFIRMATION DIALOG */}
      <Dialog open={!!shareToRevoke} onOpenChange={(open) => !open && setShareToRevoke(null)}>
        <DialogContent className="sm:max-w-[420px] bg-card border-border p-6 rounded-3xl flex flex-col gap-4 shadow-xl">
          <DialogHeader>
            <DialogTitle className="text-lg font-black text-foreground">
              Revoke Dashboard Access?
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground leading-relaxed">
              Are you sure you want to revoke access for <strong className="text-foreground">{shareToRevoke?.sharedWithEmail}</strong>? They will no longer be able to view your dashboard.
            </DialogDescription>
          </DialogHeader>

          <DialogFooter className="flex gap-2.5 mt-2">
            <Button
              variant="outline"
              onClick={() => setShareToRevoke(null)}
              className="flex-1 rounded-xl h-10 font-bold cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={confirmRevoke}
              className="flex-1 rounded-xl h-10 font-bold gap-1.5 cursor-pointer shadow-md"
            >
              <Trash2 size={14} />
              Revoke Access
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
