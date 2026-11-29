import React, { useState } from "react";
import { ArrowLeft, Eye, EyeOff, Copy, Check, ShieldAlert, ShieldCheck, Lock, Sparkles, KeyRound } from "lucide-react";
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
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [revealed, setRevealed] = useState(true);
  const [mnemonic, setMnemonic] = useState("");
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");

  // Simple password strength calculation
  const getPasswordStrength = (pwd: string) => {
    if (!pwd) return { score: 0, label: "Empty", color: "bg-white/20" };
    let score = 0;
    if (pwd.length >= 8) score++;
    if (pwd.length >= 12) score++;
    if (/[0-9]/.test(pwd)) score++;
    if (/[^A-Za-z0-9]/.test(pwd)) score++;

    if (score <= 1) return { score: 1, label: "Weak", color: "bg-rose-500" };
    if (score === 2) return { score: 2, label: "Fair", color: "bg-[#FF653F]" };
    if (score === 3) return { score: 3, label: "Good", color: "bg-[#FFC85C]" };
    return { score: 4, label: "Strong", color: "bg-emerald-400" };
  };

  const strength = getPasswordStrength(password);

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
    <div className="flex flex-col h-full p-4 bg-[#1E1A54] text-white select-none">
      {/* Header with Navigation and Progress */}
      <div className="flex items-center justify-between pb-3 border-b border-[#3730AA] mb-4">
        <div className="flex items-center gap-2">
          <button
            onClick={step === "mnemonic" ? () => setStep("password") : onBack}
            className="p-1.5 rounded-lg hover:bg-white/10 text-white/70 hover:text-white transition-all"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h2 className="text-sm font-bold text-white">
              {step === "password" ? "Step 1: Set Password" : "Step 2: Seed Phrase"}
            </h2>
            <p className="text-[10px] text-white/60">
              {step === "password" ? "Create AES-256 Vault Encryption" : "Secure Offline Backup"}
            </p>
          </div>
        </div>

        {/* Step indicator pills */}
        <div className="flex items-center gap-1.5">
          <span className={`w-6 h-1.5 rounded-full transition-all ${step === "password" ? "bg-[#FF653F]" : "bg-emerald-400"}`} />
          <span className={`w-6 h-1.5 rounded-full transition-all ${step === "mnemonic" ? "bg-[#FF653F]" : "bg-white/20"}`} />
          <span className="w-6 h-1.5 rounded-full bg-white/20" />
        </div>
      </div>

      {step === "password" ? (
        <form onSubmit={handlePasswordSubmit} className="flex flex-col justify-between flex-1 overflow-y-auto">
          <div className="space-y-3.5">
            <div className="p-3 rounded-2xl bg-[#221D5E] border border-[#3730AA] flex items-start gap-2.5">
              <Lock className="w-4 h-4 text-[#FFC85C] mt-0.5 shrink-0" />
              <p className="text-[11px] text-white/80 leading-relaxed">
                This password encrypts your smart contract credentials locally on this device using AES-256-GCM. KayWallet cannot restore your password if lost.
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-white/90">New Wallet Password</label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => { setPassword(e.target.value); setError(""); }}
                  placeholder="Minimum 8 characters"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#221D5E] border border-[#3730AA] focus:border-[#FF653F] focus:outline-none text-xs text-white pr-10 transition-all font-sans"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-2.5 text-white/50 hover:text-white"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              {/* Password strength meter */}
              {password && (
                <div className="space-y-1 pt-1">
                  <div className="flex justify-between text-[10px]">
                    <span className="text-white/60">Strength</span>
                    <span className="font-semibold text-white/90">{strength.label}</span>
                  </div>
                  <div className="h-1 w-full bg-white/10 rounded-full overflow-hidden flex gap-0.5">
                    <div className={`h-full flex-1 rounded-full ${strength.score >= 1 ? strength.color : "bg-transparent"}`} />
                    <div className={`h-full flex-1 rounded-full ${strength.score >= 2 ? strength.color : "bg-transparent"}`} />
                    <div className={`h-full flex-1 rounded-full ${strength.score >= 3 ? strength.color : "bg-transparent"}`} />
                    <div className={`h-full flex-1 rounded-full ${strength.score >= 4 ? strength.color : "bg-transparent"}`} />
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-white/90">Confirm Password</label>
              <div className="relative">
                <input
                  type={showConfirmPassword ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => { setConfirmPassword(e.target.value); setError(""); }}
                  placeholder="Re-enter password"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#221D5E] border border-[#3730AA] focus:border-[#FF653F] focus:outline-none text-xs text-white pr-10 transition-all font-sans"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute right-3 top-2.5 text-white/50 hover:text-white"
                >
                  {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 font-medium">
                {error}
              </div>
            )}
          </div>

          <button
            type="submit"
            className="w-full py-3 px-4 rounded-xl bg-[#FF653F] hover:bg-[#E8542F] text-white font-bold text-xs tracking-wide shadow-md shadow-[#FF653F]/20 transition-all active:scale-[0.98] mt-4"
          >
            Continue to Secret Phrase
          </button>
        </form>
      ) : (
        <div className="flex flex-col justify-between flex-1 overflow-y-auto">
          <div className="space-y-3">
            <div className="flex items-start gap-2 p-3 rounded-2xl bg-[#FFC85C]/10 border border-[#FFC85C]/30 text-[#FFC85C]">
              <ShieldAlert className="w-4 h-4 mt-0.5 shrink-0" />
              <p className="text-[11px] leading-relaxed text-white/90">
                Write down these 12 secret words in exact order. Store them in a secure physical location. Anyone with this phrase can access your smart wallet.
              </p>
            </div>

            {/* Mnemonic Grid with Reveal / Hide Toggle */}
            <div className="relative">
              <div className="flex items-center justify-between mb-1.5 px-1">
                <span className="text-[11px] font-semibold text-white/80">12-Word Recovery Phrase</span>
                <button
                  type="button"
                  onClick={() => setRevealed(!revealed)}
                  className="text-[10px] text-[#FFC85C] hover:underline flex items-center gap-1 font-semibold"
                >
                  {revealed ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                  <span>{revealed ? "Hide Words" : "Reveal Words"}</span>
                </button>
              </div>

              <div className={`grid grid-cols-3 gap-2 p-3 rounded-2xl bg-[#221D5E] border border-[#3730AA] shadow-inner transition-all ${!revealed ? "blur-sm select-none" : ""}`}>
                {mnemonic.split(" ").map((word, idx) => (
                  <div
                    key={idx}
                    className="flex items-center gap-1.5 py-1.5 px-2 rounded-xl bg-[#2A2482]/80 border border-white/5 text-xs shadow-sm"
                  >
                    <span className="text-[10px] font-mono text-[#FFC85C] w-4">{idx + 1}.</span>
                    <span className="font-mono font-bold text-white tracking-wide">{word}</span>
                  </div>
                ))}
              </div>
            </div>

            <button
              onClick={handleCopy}
              className="w-full py-2.5 px-3 rounded-xl bg-[#221D5E] hover:bg-[#2A2482] text-xs text-white font-semibold flex items-center justify-center gap-2 border border-[#3730AA] transition-all shadow-sm"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-[#FFC85C]" />}
              <span>{copied ? "Copied 12 words to clipboard!" : "Copy Secret Phrase"}</span>
            </button>
          </div>

          <button
            onClick={() => onProceedToVerify(mnemonic, password)}
            className="w-full py-3 px-4 rounded-xl bg-[#FF653F] hover:bg-[#E8542F] text-white font-bold text-xs shadow-md shadow-[#FF653F]/20 transition-all active:scale-[0.98] mt-4"
          >
            I have backed it up
          </button>
        </div>
      )}
    </div>
  );
};
