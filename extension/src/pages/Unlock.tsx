import React, { useState } from "react";
import { Lock, Eye, EyeOff, AlertCircle, Zap } from "lucide-react";

interface UnlockProps {
  onUnlock: (password: string) => Promise<boolean>;
  onReset: () => void;
}

export const Unlock: React.FC<UnlockProps> = ({ onUnlock, onReset }) => {
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password) return;

    setLoading(true);
    setError("");

    try {
      const success = await onUnlock(password);
      if (!success) {
        setError("Incorrect password");
      }
    } catch (err: any) {
      setError(err.message || "Failed to unlock vault");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-between h-full p-6 text-center select-none">
      <div className="flex flex-col items-center mt-12 w-full">
        <div className="w-20 h-20 rounded-full overflow-hidden p-1 flex items-center justify-center mb-4 shadow-xl border-2 border-[#FF653F] shadow-[#FF653F]/25 bg-white/5">
          <img
            src="/logo.jpg"
            alt="KayWallet Logo"
            className="w-full h-full object-cover rounded-full"
          />
        </div>

        <h1 className="text-xl font-bold text-foreground">Welcome Back</h1>
        <p className="text-xs text-muted-foreground mt-1.5">
          Enter your password to unlock KayWallet
        </p>

        <form onSubmit={handleSubmit} className="w-full mt-6 space-y-3.5">
          <div className="relative">
            <input
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => { setPassword(e.target.value); setError(""); }}
              placeholder="Enter password"
              className="w-full px-3 py-2.5 rounded-xl bg-card border border-border focus:border-primary focus:outline-none text-sm text-foreground pr-10 text-center"
              autoFocus
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-2.5 text-muted-foreground hover:text-foreground"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>

          {error && (
            <div className="flex items-center justify-center gap-1.5 p-2 rounded-lg bg-destructive/10 border border-destructive/20 text-xs text-destructive">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 px-4 rounded-xl bg-primary hover:bg-primary/90 disabled:opacity-50 text-primary-foreground font-semibold text-sm transition-all shadow-md shadow-primary/20"
          >
            {loading ? "Decrypting Vault..." : "Unlock Wallet"}
          </button>
        </form>
      </div>

      <button
        onClick={onReset}
        className="text-[11px] text-muted-foreground hover:text-foreground underline underline-offset-4 mb-2"
      >
        Forgot password? Restore from secret phrase
      </button>
    </div>
  );
};
