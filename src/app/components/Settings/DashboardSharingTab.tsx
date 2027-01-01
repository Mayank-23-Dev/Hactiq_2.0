// src/app/components/Settings/DashboardSharingTab.tsx
import React, { useState } from "react";
import { useNavigate } from "react-router";
import { Trash2, Eye } from "lucide-react";
import { toast } from "sonner";
import { useApp, DashboardShare } from "../../store";
import { format } from "date-fns";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";

export function DashboardSharingTab() {
  const {
    dashboardShares,
    sharedWithMeDashboards,
    shareDashboardWithEmail,
    revokeDashboardShare,
    switchToFriendDashboard,
    userProfile,
  } = useApp();

  const navigate = useNavigate();
  const [emailInput, setEmailInput] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [shareToRevoke, setShareToRevoke] = useState<DashboardShare | null>(null);

  const handleGrantAccess = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailInput.trim()) {
      toast.error("Enter an email address");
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
      toast.error(err?.message || "Failed to grant access");
    } finally {
      setIsSubmitting(false);
    }
  };

  const confirmRevoke = async () => {
    if (!shareToRevoke) return;
    try {
      await revokeDashboardShare(shareToRevoke.id);
      toast.success(`Revoked access for ${shareToRevoke.sharedWithEmail}`);
    } catch {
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
    <div className="space-y-6">
      <div>
        <h1 className="font-display-heading text-[26px] leading-[1.2] text-foreground">
          Team &amp; Sharing
        </h1>
        <p className="text-[13px] text-muted-foreground mt-1">
          Grant read-only view access to friends or open dashboards shared with you.
        </p>
      </div>

      {/* Invite Row */}
      <form onSubmit={handleGrantAccess} className="border-t border-b border-border py-4.5 space-y-2.5">
        <div>
          <p className="text-[14px] font-medium text-foreground">Share dashboard</p>
          <p className="text-[12px] text-muted-foreground mt-0.5">
            Access is strictly read-only. You can revoke it at any time.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="email"
            placeholder="friend@gmail.com"
            value={emailInput}
            onChange={(e) => setEmailInput(e.target.value)}
            disabled={isSubmitting}
            className="flex-1 min-w-0 h-8 px-3 rounded-[8px] border border-border bg-background text-[13px] text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-foreground/50"
          />
          <button
            type="submit"
            disabled={isSubmitting || !emailInput.trim()}
            className="h-8 px-3.5 rounded-[8px] bg-foreground hover:opacity-90 text-background text-[12px] font-medium transition-opacity cursor-pointer shrink-0 disabled:opacity-40"
          >
            {isSubmitting ? "Sharing..." : "Grant access"}
          </button>
        </div>
      </form>

      {/* People who can view */}
      <div className="space-y-2">
        <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground">
          Shared by you ({dashboardShares.length})
        </p>
        <div className="divide-y divide-border border-t border-b border-border">
          {dashboardShares.length === 0 ? (
            <p className="py-4 text-[12px] text-muted-foreground">
              You haven&apos;t shared your dashboard with anyone yet.
            </p>
          ) : (
            dashboardShares.map((share) => (
              <div key={share.id} className="py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[13px] font-medium text-foreground truncate">
                    {share.sharedWithEmail}
                  </p>
                  <p className="text-[11px] font-mono text-muted-foreground mt-0.5">
                    Read-only · {format(new Date(share.createdAt), "MMM d, yyyy")}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShareToRevoke(share)}
                  className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-[6px] border border-border bg-card hover:bg-destructive/10 hover:text-destructive text-[12px] font-medium text-muted-foreground transition-colors cursor-pointer shrink-0"
                >
                  <Trash2 size={12} strokeWidth={1.6} /> Revoke
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Shared with you */}
      <div className="space-y-2">
        <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground">
          Shared with you ({sharedWithMeDashboards.length})
        </p>
        <div className="divide-y divide-border border-t border-b border-border">
          {sharedWithMeDashboards.length === 0 ? (
            <p className="py-4 text-[12px] text-muted-foreground">
              Dashboards shared with <span className="font-mono text-foreground">{userProfile?.email || "your email"}</span> will appear here.
            </p>
          ) : (
            sharedWithMeDashboards.map((share) => (
              <div key={share.id} className="py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[13px] font-medium text-foreground truncate">
                    {share.ownerName}&apos;s dashboard
                  </p>
                  <p className="text-[11px] font-mono text-muted-foreground truncate mt-0.5">
                    {share.ownerEmail} · {format(new Date(share.createdAt), "MMM d, yyyy")}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleViewFriendDashboard(share)}
                  className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-[6px] border border-border bg-card hover:bg-muted text-[12px] font-medium text-foreground transition-colors cursor-pointer shrink-0"
                >
                  <Eye size={12} strokeWidth={1.6} /> View
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Revoke confirmation dialog */}
      <Dialog open={!!shareToRevoke} onOpenChange={(open) => !open && setShareToRevoke(null)}>
        <DialogContent className="sm:max-w-[400px] p-0 rounded-[12px] bg-card border border-border overflow-hidden">
          <DialogHeader className="px-6 pt-5 pb-3 text-left space-y-1">
            <DialogTitle className="text-[16px] font-medium text-foreground">
              Revoke access?
            </DialogTitle>
            <DialogDescription className="text-[12px] text-muted-foreground leading-relaxed">
              <strong className="text-foreground font-medium">{shareToRevoke?.sharedWithEmail}</strong> will no longer be able to view your dashboard.
            </DialogDescription>
          </DialogHeader>

          <DialogFooter className="px-6 py-3.5 border-t border-border bg-muted/20 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShareToRevoke(null)}
              className="h-8 px-3.5 rounded-[8px] border border-border bg-card hover:bg-muted text-[12px] font-medium text-foreground transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={confirmRevoke}
              className="h-8 px-4 rounded-[8px] bg-destructive hover:opacity-90 text-white text-[12px] font-medium transition-opacity cursor-pointer"
            >
              Revoke
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
