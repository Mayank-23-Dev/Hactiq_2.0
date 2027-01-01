// src/app/components/Settings/ProfileTab.tsx
import { useState, useRef, useEffect } from "react";
import { useAuth } from "../../../contexts/AuthContext";
import { Avatar, AvatarFallback, AvatarImage } from "@/app/components/ui/avatar";
import { toast } from "sonner";
import { EmailVerificationDialog } from "./EmailVerificationDialog";
import { supabase } from "@/lib/supabase";

export function ProfileTab() {
  const { userProfile, updateUserProfile } = useAuth();
  const [name, setName] = useState(userProfile.name);
  const [email, setEmail] = useState(userProfile.email);
  const [bio, setBio] = useState(userProfile.bio || "");
  const [avatarUrl, setAvatarUrl] = useState(userProfile.avatarUrl || "");
  const [isEmailDialogOpen, setIsEmailDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setName(userProfile.name);
    setEmail(userProfile.email);
    setBio(userProfile.bio || "");
    setAvatarUrl(userProfile.avatarUrl || "");
  }, [userProfile.name, userProfile.email, userProfile.bio, userProfile.avatarUrl]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error("File size must be under 5MB");
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => {
      setAvatarUrl(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveAvatar = () => {
    setAvatarUrl("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleSave = async () => {
    if (!name.trim()) {
      toast.error("Name cannot be empty");
      return;
    }
    setSaving(true);
    try {
      await updateUserProfile({
        name: name.trim(),
        email: email.trim(),
        bio: bio.trim(),
        avatarUrl,
      });
      toast.success("Profile updated");
    } catch (err: any) {
      toast.error(err.message || "Failed to save profile changes.");
    } finally {
      setSaving(false);
    }
  };

  const handleSendCode = async (newEmail: string) => {
    const { data } = await supabase.auth.getUser();
    if (!data?.user) throw new Error("No authenticated user found.");
    const { error } = await supabase.auth.updateUser({ email: newEmail.trim() });
    if (error) throw error;
  };

  const handleVerify = async (newEmail: string, _code: string) => {
    const { data } = await supabase.auth.getUser();
    const updatedUser = data?.user;
    if (updatedUser && updatedUser.email?.toLowerCase() === newEmail.trim().toLowerCase()) {
      await updateUserProfile({
        name: name.trim(),
        email: newEmail.trim(),
        bio: bio.trim(),
        avatarUrl,
      });
      setEmail(newEmail.trim());
    } else {
      throw new Error("Please click the verification link sent to your new email inbox first, then click Verify & Save.");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display-heading text-[26px] leading-[1.2] text-foreground">
          Profile
        </h1>
        <p className="text-[13px] text-muted-foreground mt-1">
          Update your display name, avatar, email, and bio.
        </p>
      </div>

      <div className="divide-y divide-border border-t border-b border-border">
        {/* Avatar row */}
        <div className="py-4.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <Avatar className="w-12 h-12 border border-border shrink-0">
              {avatarUrl ? (
                <AvatarImage src={avatarUrl} alt={name} referrerPolicy="no-referrer" className="object-cover" />
              ) : null}
              <AvatarFallback className="text-[14px] font-medium bg-muted text-foreground">
                {userProfile.avatar}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <p className="text-[14px] font-medium text-foreground">Photo</p>
              <p className="text-[12px] text-muted-foreground mt-0.5">JPG, PNG or GIF · Max 5MB</p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="h-8 px-3 rounded-[8px] border border-border bg-card hover:bg-muted text-[12px] font-medium text-foreground transition-colors cursor-pointer"
            >
              Change
            </button>
            {avatarUrl && (
              <button
                type="button"
                onClick={handleRemoveAvatar}
                className="h-8 px-3 rounded-[8px] border border-border bg-card hover:bg-destructive/10 hover:text-destructive text-[12px] font-medium text-muted-foreground transition-colors cursor-pointer"
              >
                Remove
              </button>
            )}
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              accept="image/*"
              className="hidden"
            />
          </div>
        </div>

        {/* Full name */}
        <div className="py-4.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-[14px] font-medium text-foreground">Full name</p>
            <p className="text-[12px] text-muted-foreground mt-0.5">Shown on your profile and shared boards.</p>
          </div>
          <input
            id="profile-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your name"
            className="w-full sm:w-64 h-8 px-3 bg-background border border-border rounded-[8px] text-[13px] text-foreground focus:outline-none focus:border-foreground/50 shrink-0"
          />
        </div>

        {/* Email */}
        <div className="py-4.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[14px] font-medium text-foreground">Email</p>
            <p className="text-[12px] font-mono text-muted-foreground truncate mt-0.5">{email}</p>
          </div>
          <button
            type="button"
            onClick={() => setIsEmailDialogOpen(true)}
            className="h-8 px-3 rounded-[8px] border border-border bg-card hover:bg-muted text-[12px] font-medium text-foreground transition-colors cursor-pointer shrink-0 self-start sm:self-center"
          >
            Change email
          </button>
        </div>

        {/* Bio */}
        <div className="py-4.5 space-y-2">
          <div>
            <p className="text-[14px] font-medium text-foreground">Bio</p>
            <p className="text-[12px] text-muted-foreground mt-0.5">Optional short note about what you are working on.</p>
          </div>
          <textarea
            id="profile-bio"
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Write a short bio..."
            rows={3}
            className="w-full px-3 py-2 bg-background border border-border rounded-[8px] text-[13px] text-foreground focus:outline-none focus:border-foreground/50 resize-none"
          />
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="h-8 px-4 rounded-[8px] bg-foreground hover:opacity-90 text-background text-[12px] font-medium transition-opacity cursor-pointer disabled:opacity-50"
        >
          {saving ? "Saving..." : "Save changes"}
        </button>
      </div>

      <EmailVerificationDialog
        open={isEmailDialogOpen}
        onOpenChange={setIsEmailDialogOpen}
        currentEmail={email}
        onSendCode={handleSendCode}
        onVerify={handleVerify}
      />
    </div>
  );
}
