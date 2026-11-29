import React, { useState, useMemo } from "react";
import { ArrowLeft, CheckCircle2, AlertCircle, ShieldCheck } from "lucide-react";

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
        setError(`Word #${idx + 1} does not match. Please verify your handwritten backup.`);
        return;
      }
    }

    onVerified();
  };

  return (
    <div className="flex flex-col h-full p-4 bg-[#1E1A54] text-white select-none justify-between">
      <div>
        {/* Header with Navigation & Step Indicator */}
        <div className="flex items-center justify-between pb-3 border-b border-[#3730AA] mb-4">
          <div className="flex items-center gap-2">
            <button
              onClick={onBack}
              className="p-1.5 rounded-lg hover:bg-white/10 text-white/70 hover:text-white transition-all"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <h2 className="text-sm font-bold text-white">Step 3: Confirm Backup</h2>
              <p className="text-[10px] text-white/60">Verify Secret Recovery Words</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="w-6 h-1.5 rounded-full bg-emerald-400" />
            <span className="w-6 h-1.5 rounded-full bg-emerald-400" />
            <span className="w-6 h-1.5 rounded-full bg-[#FF653F]" />
          </div>
        </div>

        <p className="text-xs text-white/70 leading-relaxed mb-4">
          Enter the 3 requested words from your 12-word backup phrase to activate your smart account.
        </p>

        <form onSubmit={handleVerify} className="space-y-3">
          {testIndices.map((wordIndex) => (
            <div key={wordIndex} className="p-3 rounded-2xl bg-[#221D5E] border border-[#3730AA] space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-white flex items-center gap-1.5">
                  <span className="w-5 h-5 rounded-full bg-[#FFC85C]/20 text-[#FFC85C] flex items-center justify-center text-[10px] font-mono font-bold">
                    #{wordIndex + 1}
                  </span>
                  <span>Word #{wordIndex + 1}</span>
                </label>
                {inputs[wordIndex] && inputs[wordIndex] === words[wordIndex].toLowerCase() && (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                )}
              </div>
              <input
                type="text"
                value={inputs[wordIndex]}
                onChange={(e) => handleInputChange(wordIndex, e.target.value)}
                placeholder={`Enter word #${wordIndex + 1}`}
                className="w-full px-3 py-2 rounded-xl bg-[#1E1A54] border border-[#3730AA] focus:border-[#FF653F] focus:outline-none text-xs font-mono text-white tracking-wide"
                autoComplete="off"
                required
              />
            </div>
          ))}

          {error && (
            <div className="flex items-center gap-2 p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 font-medium">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            className="w-full py-3 px-4 rounded-xl bg-[#FF653F] hover:bg-[#E8542F] text-white font-bold text-xs shadow-md shadow-[#FF653F]/20 transition-all active:scale-[0.98] mt-4"
          >
            Confirm & Initialize Smart Wallet
          </button>
        </form>
      </div>
    </div>
  );
};
