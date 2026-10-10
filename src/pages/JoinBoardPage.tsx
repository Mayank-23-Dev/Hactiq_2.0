import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router";
import { Users, ArrowRight, Shield, Edit3, Eye, LogIn, UserPlus, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import { useApp } from "../app/store";

export default function JoinBoardPage() {
  const { inviteCode } = useParams<{ inviteCode: string }>();
  const navigate = useNavigate();
  const { isAuthenticated, user } = useAuth();
  const { joinBoardByInviteCode } = useApp();

  const [loading, setLoading] = useState(true);
  const [boardPreview, setBoardPreview] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [isJoining, setIsJoining] = useState(false);

  useEffect(() => {
    if (!inviteCode) {
      setError("No invite code provided");
      setLoading(false);
      return;
    }

    const fetchPreview = async () => {
      try {
        setLoading(true);

        // Try secure RPC function first
        const { data: rpcData, error: rpcErr } = await supabase
          .rpc("get_board_preview_by_invite", { invite_code_param: inviteCode });

        if (!rpcErr && rpcData && rpcData.length > 0) {
          const b = rpcData[0];
          setBoardPreview({
            id: b.id,
            name: b.name,
            description: b.description,
            color: b.color,
            invite_role: b.invite_role,
            user_id: b.user_id,
            profiles: {
              name: b.owner_name,
              avatar: b.owner_avatar
            }
          });
          return;
        }

        // Fallback query
        const { data, error: err } = await supabase
          .from("boards")
          .select(`
            id,
            name,
            description,
            color,
            invite_role,
            user_id,
            owner_name,
            owner_avatar,
            profiles:user_id (name, avatar, avatar_url)
          `)
          .eq("invite_code", inviteCode)
          .maybeSingle();

        if (err || !data) {
          setError("This invite link is invalid or has expired.");
          return;
        }

        setBoardPreview(data);
      } catch (e: any) {
        setError("Failed to load board details.");
      } finally {
        setLoading(false);
      }
    };

    fetchPreview();
  }, [inviteCode]);

  const handleJoin = async () => {
    if (!inviteCode) return;
    setIsJoining(true);
    try {
      const res = await joinBoardByInviteCode(inviteCode);
      if (res.success && res.boardId) {
        navigate(`/board/${res.boardId}`);
      } else {
        toast.error(res.error || "Failed to join board");
      }
    } catch (e: any) {
      toast.error(e.message || "Failed to join board");
    } finally {
      setIsJoining(false);
    }
  };

  const handleAuthRedirect = (destination: "/login" | "/register") => {
    if (inviteCode) {
      sessionStorage.setItem("pending_join_code", inviteCode);
    }
    navigate(destination);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-muted-foreground font-medium">Checking invite link...</p>
        </div>
      </div>
    );
  }

  if (error || !boardPreview) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background text-foreground p-6">
        <div className="max-w-md w-full p-8 rounded-3xl bg-card border border-border text-center space-y-5 shadow-xl">
          <div className="w-14 h-14 rounded-2xl bg-destructive/10 text-destructive flex items-center justify-center mx-auto">
            <Users size={28} />
          </div>
          <h2 className="text-xl font-bold text-foreground">Invite Not Found</h2>
          <p className="text-sm text-muted-foreground">{error || "This invite link is invalid or no longer active."}</p>
          <Button onClick={() => navigate("/")} className="w-full font-bold">
            Back to Dashboard
          </Button>
        </div>
      </div>
    );
  }

  const role = boardPreview.invite_role || "editor";
  const inviterName = boardPreview.profiles?.name || "A teammate";
  const themeColor = boardPreview.color || "#6366f1";

  return (
    <div className="min-h-screen flex items-center justify-center bg-background text-foreground p-6 relative overflow-hidden">
      {/* Glow background accent */}
      <div 
        className="absolute w-[500px] h-[500px] rounded-full blur-3xl opacity-15 pointer-events-none -top-20 -right-20"
        style={{ backgroundColor: themeColor }}
      />

      <div className="max-w-md w-full p-8 rounded-3xl bg-card/90 backdrop-blur-xl border border-border space-y-6 shadow-2xl relative z-10">
        {/* Header Avatar & Badge */}
        <div className="flex flex-col items-center text-center space-y-3">
          <div 
            className="w-16 h-16 rounded-2xl flex items-center justify-center font-black text-xl shadow-lg border border-white/10"
            style={{ 
              backgroundColor: `${themeColor}25`, 
              color: themeColor,
              borderColor: `${themeColor}40`
            }}
          >
            {(boardPreview.name || "WS").trim().slice(0, 2).toUpperCase()}
          </div>
          
          <div className="space-y-1">
            <span className="text-xs font-semibold px-3 py-1 rounded-full bg-primary/10 text-primary border border-primary/20">
              Team Collaboration Invite
            </span>
            <h1 className="text-2xl font-black text-foreground pt-2">
              {boardPreview.name}
            </h1>
            {boardPreview.description && (
              <p className="text-xs text-muted-foreground max-w-sm line-clamp-2">
                {boardPreview.description}
              </p>
            )}
          </div>
        </div>

        {/* Invite details card */}
        <div className="p-4 rounded-2xl bg-muted/40 border border-border/60 space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Invited by:</span>
            <span className="font-bold text-foreground">{inviterName}</span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Your Role:</span>
            <span className="font-bold flex items-center gap-1.5 capitalize text-foreground">
              {role === "editor" ? (
                <>
                  <Edit3 size={13} className="text-primary" /> Editor (Can edit & move tasks)
                </>
              ) : (
                <>
                  <Eye size={13} className="text-amber-500" /> Viewer (Read-only)
                </>
              )}
            </span>
          </div>
        </div>

        {/* Action Button */}
        {isAuthenticated ? (
          <div className="space-y-3">
            <Button
              onClick={handleJoin}
              disabled={isJoining}
              className="w-full h-11 font-bold text-sm gap-2 cursor-pointer shadow-md"
              style={{ backgroundColor: themeColor }}
            >
              {isJoining ? (
                "Joining board..."
              ) : (
                <>
                  Join Board <ArrowRight size={16} />
                </>
              )}
            </Button>
            <p className="text-[11px] text-center text-muted-foreground">
              Logged in as <span className="font-semibold text-foreground">{user?.email}</span>
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            <Button
              onClick={() => handleAuthRedirect("/login")}
              className="w-full h-11 font-bold text-sm gap-2 cursor-pointer"
            >
              <LogIn size={16} /> Sign In to Join
            </Button>
            <Button
              onClick={() => handleAuthRedirect("/register")}
              variant="outline"
              className="w-full h-11 font-bold text-sm gap-2 cursor-pointer border-border"
            >
              <UserPlus size={16} /> Create an Account to Join
            </Button>
            <p className="text-[11px] text-center text-muted-foreground">
              You will automatically join this board after signing in.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
