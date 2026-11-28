import React, { useState } from "react";
import { ArrowLeft, KeyRound, FileText, AlertCircle, Eye, EyeOff } from "lucide-react";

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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCred = credential.trim();

    if (importType === "mnemonic") {
      const words = cleanCred.split(/\s+/);
      if (words.length !== 12 && words.length !== 24) {
        setError("Recovery phrase must be 12 or 24 words");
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
    <div className="flex flex-col h-full p-5">
      <div className="flex items-center gap-2 mb-4">
        <button onClick={onBack} className="p-1 rounded-lg hover:bg-secondary text-muted-foreground hover:text-foreground">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h2 className="text-base font-bold text-foreground">Import Smart Account</h2>
      </div>

      <div className="flex rounded-xl bg-secondary/80 p-1 mb-4 border border-border/60">
        <button
          type="button"
          onClick={() => { setImportType("mnemonic"); setError(""); }}
          className={`flex-1 py-1.5 text-xs font-medium rounded-lg transition-all flex items-center justify-center gap-1.5 ${
            importType === "mnemonic" ? "bg-card text-foreground shadow-sm font-semibold" : "text-muted-foreground"
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          Recovery Phrase
        </button>
        <button
          type="button"
          onClick={() => { setImportType("private_key"); setError(""); }}
          className={`flex-1 py-1.5 text-xs font-medium rounded-lg transition-all flex items-center justify-center gap-1.5 ${
            importType === "private_key" ? "bg-card text-foreground shadow-sm font-semibold" : "text-muted-foreground"
          }`}
        >
          <KeyRound className="w-3.5 h-3.5" />
          Private Key
        </button>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col justify-between flex-1">
        <div className="space-y-3.5">
          <div className="space-y-1">
            <label className="text-xs font-medium text-foreground">
              {importType === "mnemonic" ? "12 or 24-Word Recovery Phrase" : "Owner Private Key (Hex)"}
            </label>
            <textarea
              value={credential}
              onChange={(e) => { setCredential(e.target.value); setError(""); }}
              placeholder={
                importType === "mnemonic"
                  ? "Enter words separated by space..."
                  : "0x..."
              }
              rows={3}
              className="w-full px-3 py-2 rounded-xl bg-card border border-border focus:border-primary focus:outline-none text-xs font-mono text-foreground resize-none"
              required
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-foreground">New Wallet Password</label>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                className="w-full px-3 py-2 rounded-xl bg-card border border-border focus:border-primary focus:outline-none text-xs text-foreground pr-10"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-2 text-muted-foreground hover:text-foreground"
              >
                {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-foreground">Confirm Password</label>
            <input
              type={showPassword ? "text" : "password"}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter password"
              className="w-full px-3 py-2 rounded-xl bg-card border border-border focus:border-primary focus:outline-none text-xs text-foreground"
              required
            />
          </div>

          {error && (
            <div className="flex items-center gap-1.5 p-2 rounded-lg bg-destructive/10 border border-destructive/20 text-xs text-destructive">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}
        </div>

        <button
          type="submit"
          className="w-full py-3 px-4 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-sm transition-all mt-4"
        >
          Import & Unlock
        </button>
      </form>
    </div>
  );
};
