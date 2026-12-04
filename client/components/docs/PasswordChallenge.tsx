import { useState } from "react";
import { Lock, Loader2, AlertCircle, Eye, EyeOff } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useVerifyDoc } from "@/hooks/useDocs";

interface PasswordChallengeProps {
  docId: string;
  onVerified: () => void;
  title: string;
}

export function PasswordChallenge({ docId, onVerified, title }: PasswordChallengeProps) {
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const verifyDoc = useVerifyDoc();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!password) return;

    try {
      await verifyDoc.mutateAsync({ id: docId, password });
      onVerified();
    } catch (err: any) {
      setError(err.message || "Something went wrong. Please try again.");
      setPassword("");
    }
  };

  return (
    <div className="flex flex-1 items-center justify-center p-6">
      <div className="relative w-full max-w-md overflow-hidden rounded-lg border border-border/40 bg-card/90 p-8 text-center shadow-[0_24px_60px_rgba(15,23,42,0.12)] backdrop-blur-md">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-amber-500/50 via-amber-500/15 to-transparent" />
        <div className="mx-auto mb-6 flex size-16 items-center justify-center rounded-lg bg-amber-500/10">
          <Lock className="text-amber-600" size={32} />
        </div>

        <h2 className="mb-2 text-2xl font-extrabold text-foreground">Private Document</h2>
        <p className="mb-8 text-muted-foreground">
          "{title}" is protected. Please verify your identity by entering your password.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="relative">
            <Input
              type={showPassword ? "text" : "password"}
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="h-12 border-border/60 bg-muted/30 pr-10 text-lg focus-visible:ring-amber-500/30"
              autoFocus
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
            </button>
          </div>

          {error && (
            <div className="flex items-center gap-2 rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive">
              <AlertCircle size={16} />
              <span>{error}</span>
            </div>
          )}

          <Button
            type="submit"
            className="h-12 w-full bg-amber-600 text-lg font-semibold text-white shadow-lg shadow-amber-600/20 transition-all hover:bg-amber-700 active:scale-[0.98]"
            disabled={verifyDoc.isPending || !password}
          >
            {verifyDoc.isPending ? (
              <>
                <Loader2 size={20} className="mr-2 animate-spin" />
                Verifying...
              </>
            ) : (
              "Unlock Document"
            )}
          </Button>
        </form>

        <p className="mt-8 text-sm text-muted-foreground">
          Verification is valid for this document until you navigate away.
        </p>
      </div>
    </div>
  );
}
