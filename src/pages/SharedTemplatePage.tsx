import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router";
import { 
  Target, 
  Calendar, 
  Clock, 
  AlertCircle, 
  CheckCircle2, 
  Download, 
  PlusCircle, 
  ArrowLeft, 
  Tag, 
  ShieldAlert, 
  Sliders, 
  Gauge 
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { format, isPast, parseISO } from "date-fns";
import { useApp, GoalTemplate } from "../app/store";
import { useAuth } from "../contexts/AuthContext";
import { PriorityBadge } from "../app/components/goals/Shared";

export default function SharedTemplatePage() {
  const { shareCode } = useParams<{ shareCode: string }>();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const { getSharedTemplate, importSharedTemplate, customConfig } = useApp();

  const [loading, setLoading] = useState(true);
  const [template, setTemplate] = useState<GoalTemplate | null>(null);
  const [isImporting, setIsImporting] = useState(false);

  useEffect(() => {
    if (!shareCode) {
      setLoading(false);
      return;
    }

    const loadTemplate = async () => {
      setLoading(true);
      try {
        const t = await getSharedTemplate(shareCode);
        setTemplate(t);
      } catch (err) {
        console.error("Failed to load shared template:", err);
      } finally {
        setLoading(false);
      }
    };

    loadTemplate();
  }, [shareCode, getSharedTemplate]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-muted-foreground">Loading template...</p>
        </div>
      </div>
    );
  }

  if (!template) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background text-foreground p-6">
        <div className="max-w-md w-full p-8 rounded-3xl bg-card border border-border text-center space-y-5 shadow-xl">
          <div className="w-14 h-14 rounded-2xl bg-destructive/10 text-destructive flex items-center justify-center mx-auto">
            <AlertCircle size={28} />
          </div>
          <h2 className="text-xl font-bold text-foreground">Template Not Found</h2>
          <p className="text-sm text-muted-foreground">This template link is invalid or no longer exists.</p>
          <Button onClick={() => navigate("/templates")} className="w-full font-bold">
            Explore Templates
          </Button>
        </div>
      </div>
    );
  }

  const isExpired = template.dueDate 
    ? new Date(`${template.dueDate}T23:59:59`).getTime() < Date.now()
    : false;

  const handleSaveToGoals = async () => {
    if (isExpired) {
      toast.error("This goal has expired and cannot be added.");
      return;
    }
    setIsImporting(true);
    try {
      await importSharedTemplate(template);
      navigate("/goals");
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground p-4 sm:p-8 flex flex-col items-center justify-center">
      <div className="max-w-4xl w-full p-6 sm:p-10 rounded-3xl bg-card border border-border shadow-2xl space-y-6">
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <Target size={24} />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-muted text-muted-foreground border border-border">
                  Shared Goal
                </span>
                {template.dueDate && (
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded border flex items-center gap-1 ${
                    isExpired 
                      ? "bg-destructive/10 text-destructive border-destructive/20" 
                      : "bg-primary/10 text-primary border-primary/20"
                  }`}>
                    <Clock size={11} />
                    {isExpired ? `Expired: ${template.dueDate}` : `Due: ${template.dueDate}`}
                  </span>
                )}
              </div>
              <h1 className="text-2xl sm:text-3xl font-black text-foreground mt-1 tracking-tight">{template.name}</h1>
              {template.description && (
                <p className="text-xs sm:text-sm text-muted-foreground mt-1">{template.description}</p>
              )}
            </div>
          </div>

          <Button 
            variant="ghost" 
            size="sm" 
            onClick={() => navigate("/goals")}
            className="text-xs font-semibold gap-1 text-muted-foreground hover:text-foreground shrink-0"
          >
            <ArrowLeft size={14} /> Back
          </Button>
        </div>

        {/* Expiration Notice if expired */}
        {isExpired && (
          <div className="p-4 rounded-2xl bg-destructive/10 border border-destructive/20 text-destructive flex items-center gap-3 text-xs">
            <ShieldAlert size={20} className="shrink-0" />
            <p className="font-semibold">
              This goal expired on <strong>{template.dueDate}</strong>. It is read-only and can no longer be imported.
            </p>
          </div>
        )}

        {/* Items List */}
        <div className="space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            Targets & Milestones in this Goal ({template.items?.length || 0})
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[55vh] overflow-y-auto pr-1 [scrollbar-width:thin]">
            {(template.items || []).map((item, idx) => {
              const hasMetric = item.targetValue !== undefined && item.targetValue > (item.startValue ?? 0);
              return (
                <div 
                  key={item.id || idx}
                  className="p-3.5 rounded-2xl bg-background border border-border/60 flex flex-col gap-2"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-foreground truncate">{item.title}</p>
                      {item.notes && (
                        <p className="text-[10px] text-muted-foreground truncate">{item.notes}</p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-muted/60 text-muted-foreground border border-border/40">
                        {item.category}
                      </span>
                      <PriorityBadge priorityId={item.priority as any} customConfig={customConfig} />
                    </div>
                  </div>

                  {hasMetric && (
                    <div className="flex items-center justify-between text-[11px] pt-1.5 border-t border-border/40 text-muted-foreground">
                      <span className="flex items-center gap-1 font-semibold text-primary">
                        <Sliders size={12} /> Target: {item.targetValue} {item.unit}
                      </span>
                      <span>
                        Start: {item.startValue ?? 0} {item.unit} (Step: ±{item.precision ?? 1})
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row items-center gap-3 pt-2">
          <Button
            onClick={handleSaveToGoals}
            disabled={isExpired || isImporting}
            className="w-full h-11 font-bold text-xs gap-2 cursor-pointer"
          >
            <Download size={15} />
            {isExpired ? "Goal Expired" : "Save to My Goals"}
          </Button>
        </div>
      </div>
    </div>
  );
}
