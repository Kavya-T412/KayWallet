import React, { useState } from "react";
import { ArrowLeft, Eye, EyeOff, Copy, Check, ShieldAlert } from "lucide-react";
import { generateNewMnemonic } from "../security/cryptoVault";

interface CreateWalletProps {
  onBack: () => void;
  onProceedToVerify: (mnemonic: string, password: string) => void;
}

export const CreateWallet: React.FC<CreateWalletProps> = ({ onBack, onProceedToVerify }) => {
  const [step, setStep] = useState<"password" | "mnemonic">("password");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [mnemonic, setMnemonic] = useState("");
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      setError("Password must be at least 8 characters");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    const words = generateNewMnemonic();
    setMnemonic(words);
    setError("");
    setStep("mnemonic");
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(mnemonic);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="flex flex-col h-full p-5">
      <div className="flex items-center gap-2 mb-4">
        <button
          onClick={step === "mnemonic" ? () => setStep("password") : onBack}
          className="p-1 rounded-lg hover:bg-secondary text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h2 className="text-base font-bold text-foreground">
          {step === "password" ? "Secure Your Wallet" : "Backup Secret Phrase"}
        </h2>
      </div>

      {step === "password" ? (
        <form onSubmit={handlePasswordSubmit} className="flex flex-col justify-between flex-1">
          <div className="space-y-4">
            <p className="text-xs text-muted-foreground leading-relaxed">
              This password encrypts your smart wallet keys on this device using AES-256-GCM. KayWallet cannot recover it for you.
            </p>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">New Password</label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  className="w-full px-3 py-2.5 rounded-xl bg-card border border-border focus:border-primary focus:outline-none text-sm text-foreground pr-10"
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
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Confirm Password</label>
              <input
                type={showPassword ? "text" : "password"}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                className="w-full px-3 py-2.5 rounded-xl bg-card border border-border focus:border-primary focus:outline-none text-sm text-foreground"
                required
              />
            </div>

            {error && (
              <div className="p-2.5 rounded-lg bg-destructive/10 border border-destructive/20 text-xs text-destructive">
                {error}
              </div>
            )}
          </div>

          <button
            type="submit"
            className="w-full py-3 px-4 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-sm transition-all"
          >
            Generate Recovery Phrase
          </button>
        </form>
      ) : (
        <div className="flex flex-col justify-between flex-1">
          <div className="space-y-3">
            <div className="flex items-start gap-2 p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400">
              <ShieldAlert className="w-4 h-4 mt-0.5 shrink-0" />
              <p className="text-xs leading-relaxed">
                Write down these 12 words in order and store them in a secure offline location. Never share them.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2 p-3 rounded-2xl bg-card border border-border">
              {mnemonic.split(" ").map((word, idx) => (
                <div
                  key={idx}
                  className="flex items-center gap-1.5 py-1.5 px-2 rounded-lg bg-secondary/60 text-xs"
                >
                  <span className="text-[10px] text-muted-foreground w-4">{idx + 1}.</span>
                  <span className="font-mono font-medium text-foreground">{word}</span>
                </div>
              ))}
            </div>

            <button
              onClick={handleCopy}
              className="w-full py-2 px-3 rounded-xl bg-secondary hover:bg-secondary/80 text-xs text-foreground font-medium flex items-center justify-center gap-1.5 border border-border transition-all"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? "Copied to clipboard" : "Copy to clipboard"}</span>
            </button>
          </div>

          <button
            onClick={() => onProceedToVerify(mnemonic, password)}
            className="w-full py-3 px-4 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-sm transition-all mt-4"
          >
            I have backed it up
          </button>
        </div>
      )}
    </div>
  );
};
