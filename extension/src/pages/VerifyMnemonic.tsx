import React, { useState, useMemo } from "react";
import { ArrowLeft, CheckCircle2, AlertCircle } from "lucide-react";

interface VerifyMnemonicProps {
  mnemonic: string;
  onBack: () => void;
  onVerified: () => void;
}

export const VerifyMnemonic: React.FC<VerifyMnemonicProps> = ({
  mnemonic,
  onBack,
  onVerified,
}) => {
  const words = useMemo(() => mnemonic.trim().split(/\s+/), [mnemonic]);

  // Pick 3 test indices (e.g. indices 2, 6, 10 -> word #3, #7, #11)
  const testIndices = useMemo(() => [2, 6, 10], []);
  const [inputs, setInputs] = useState<Record<number, string>>({
    [testIndices[0]]: "",
    [testIndices[1]]: "",
    [testIndices[2]]: "",
  });
  const [error, setError] = useState("");

  const handleInputChange = (index: number, val: string) => {
    setInputs((prev) => ({ ...prev, [index]: val.trim().toLowerCase() }));
    setError("");
  };

  const handleVerify = (e: React.FormEvent) => {
    e.preventDefault();

    for (const idx of testIndices) {
      if (inputs[idx] !== words[idx].toLowerCase()) {
        setError(`Word #${idx + 1} does not match. Please check your backup.`);
        return;
      }
    }

    onVerified();
  };

  return (
    <div className="flex flex-col h-full p-5 justify-between">
      <div>
        <div className="flex items-center gap-2 mb-4">
          <button onClick={onBack} className="p-1 rounded-lg hover:bg-secondary text-muted-foreground hover:text-foreground">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h2 className="text-base font-bold text-foreground">Verify Backup Phrase</h2>
        </div>

        <p className="text-xs text-muted-foreground leading-relaxed mb-5">
          Enter the requested words from your 12-word recovery phrase to confirm your backup.
        </p>

        <form onSubmit={handleVerify} className="space-y-3.5">
          {testIndices.map((wordIndex) => (
            <div key={wordIndex} className="space-y-1">
              <label className="text-xs font-medium text-foreground">
                Word #{wordIndex + 1}
              </label>
              <input
                type="text"
                value={inputs[wordIndex]}
                onChange={(e) => handleInputChange(wordIndex, e.target.value)}
                placeholder={`Type word #${wordIndex + 1}`}
                className="w-full px-3 py-2 rounded-xl bg-card border border-border focus:border-primary focus:outline-none text-sm font-mono text-foreground"
                autoComplete="off"
                required
              />
            </div>
          ))}

          {error && (
            <div className="flex items-center gap-2 p-2.5 rounded-lg bg-destructive/10 border border-destructive/20 text-xs text-destructive mt-3">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            className="w-full py-3 px-4 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-sm transition-all mt-6"
          >
            Confirm & Initialize Smart Wallet
          </button>
        </form>
      </div>
    </div>
  );
};
