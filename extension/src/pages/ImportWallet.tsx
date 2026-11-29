import React, { useState } from "react";
import { ArrowLeft, KeyRound, FileText, AlertCircle, Eye, EyeOff, ShieldCheck } from "lucide-react";

interface ImportWalletProps {
  onBack: () => void;
  onImport: (credential: string, password: string) => void;
}

export const ImportWallet: React.FC<ImportWalletProps> = ({ onBack, onImport }) => {
  const [importType, setImportType] = useState<"mnemonic" | "private_key">("mnemonic");
  const [credential, setCredential] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");

  const wordCount = credential.trim() ? credential.trim().split(/\s+/).length : 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCred = credential.trim();

    if (importType === "mnemonic") {
      const words = cleanCred.split(/\s+/);
      if (words.length !== 12 && words.length !== 24) {
        setError("Recovery phrase must contain exactly 12 or 24 words");
        return;
      }
    } else {
      const hex = cleanCred.startsWith("0x") ? cleanCred.slice(2) : cleanCred;
      if (!/^[0-9a-fA-F]{64}$/.test(hex)) {
        setError("Invalid private key format (must be 64 hexadecimal characters)");
        return;
      }
    }

    if (password.length < 8) {
      setError("Password must be at least 8 characters");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    onImport(cleanCred, password);
  };

  return (
    <div className="flex flex-col h-full p-4 bg-[#1E1A54] text-white select-none overflow-y-auto">
      {/* Header */}
      <div className="flex items-center gap-2 pb-3 border-b border-[#3730AA] mb-4">
        <button
          onClick={onBack}
          className="p-1.5 rounded-lg hover:bg-white/10 text-white/70 hover:text-white transition-all"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div>
          <h2 className="text-sm font-bold text-white">Import Smart Account</h2>
          <p className="text-[10px] text-white/60">Restore via Seed Phrase or Private Key</p>
        </div>
      </div>

      {/* Tab Switcher */}
      <div className="flex rounded-2xl bg-[#221D5E] p-1 mb-4 border border-[#3730AA]">
        <button
          type="button"
          onClick={() => { setImportType("mnemonic"); setError(""); }}
          className={`flex-1 py-2 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 ${
            importType === "mnemonic"
              ? "bg-[#3730AA] text-white shadow-md shadow-[#3730AA]/40"
              : "text-white/60 hover:text-white"
          }`}
        >
          <FileText className="w-3.5 h-3.5 text-[#FFC85C]" />
          Recovery Phrase
        </button>
        <button
          type="button"
          onClick={() => { setImportType("private_key"); setError(""); }}
          className={`flex-1 py-2 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 ${
            importType === "private_key"
              ? "bg-[#3730AA] text-white shadow-md shadow-[#3730AA]/40"
              : "text-white/60 hover:text-white"
          }`}
        >
          <KeyRound className="w-3.5 h-3.5 text-[#FF653F]" />
          Private Key
        </button>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col justify-between flex-1 space-y-3.5">
        <div className="space-y-3">
          <div className="space-y-1.5">
            <div className="flex justify-between items-center">
              <label className="text-xs font-semibold text-white/90">
                {importType === "mnemonic" ? "12 or 24-Word Recovery Phrase" : "Owner Private Key (Hex)"}
              </label>
              {importType === "mnemonic" && (
                <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full border ${
                  wordCount === 12 || wordCount === 24
                    ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40 font-bold"
                    : "bg-white/10 text-white/60 border-white/10"
                }`}>
                  {wordCount} / 12 words
                </span>
              )}
            </div>
            <textarea
              value={credential}
              onChange={(e) => { setCredential(e.target.value); setError(""); }}
              placeholder={
                importType === "mnemonic"
                  ? "Enter your secret recovery words separated by spaces..."
                  : "0x4c0883a69102937d6231471b5dbb6204fe5129617082792ae468d01a07472314"
              }
              rows={3}
              className="w-full px-3.5 py-2.5 rounded-2xl bg-[#221D5E] border border-[#3730AA] focus:border-[#FF653F] focus:outline-none text-xs font-mono text-white resize-none transition-all placeholder:text-white/30"
              required
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-white/90">New Wallet Password</label>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => { setPassword(e.target.value); setError(""); }}
                placeholder="Minimum 8 characters"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#221D5E] border border-[#3730AA] focus:border-[#FF653F] focus:outline-none text-xs text-white pr-10 font-sans transition-all"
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
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-white/90">Confirm Password</label>
            <input
              type={showPassword ? "text" : "password"}
              value={confirmPassword}
              onChange={(e) => { setConfirmPassword(e.target.value); setError(""); }}
              placeholder="Re-enter password"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#221D5E] border border-[#3730AA] focus:border-[#FF653F] focus:outline-none text-xs text-white font-sans transition-all"
              required
            />
          </div>

          {error && (
            <div className="flex items-center gap-2 p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 font-medium">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
        </div>

        <button
          type="submit"
          className="w-full py-3 px-4 rounded-xl bg-[#FF653F] hover:bg-[#E8542F] text-white font-bold text-xs shadow-md shadow-[#FF653F]/20 transition-all active:scale-[0.98] mt-4"
        >
          Import & Unlock Wallet
        </button>
      </form>
    </div>
  );
};
