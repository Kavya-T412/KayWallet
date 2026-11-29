import React, { useState } from "react";
import {
  Shield,
  Clock,
  Users,
  AlertTriangle,
  CheckCircle2,
  Lock,
  Plus,
  Trash2,
} from "lucide-react";
import { NetworkConfig } from "../services/storageService";
import { shortenAddress } from "../utils/format";

interface SecurityDashboardProps {
  account: { address: string; ownerAddress: string };
  network: NetworkConfig;
  autoLockMinutes: number;
  onUpdateAutoLock: (minutes: number) => void;
  onSaveSpendingLimit: (params: { token: string; singleLimit: string; dailyLimit: string }) => Promise<void>;
  onSetupGuardians: (params: { guardians: string[]; threshold: number; delaySeconds: number }) => Promise<void>;
  onCancelRecovery: () => Promise<void>;
}

export const SecurityDashboard: React.FC<SecurityDashboardProps> = ({
  account,
  network,
  autoLockMinutes,
  onUpdateAutoLock,
  onSaveSpendingLimit,
  onSetupGuardians,
  onCancelRecovery,
}) => {
  const [activeSection, setActiveSection] = useState<"limits" | "guardians" | "autolock">("limits");

  // Spending Limit state
  const [singleLimit, setSingleLimit] = useState("1.0");
  const [dailyLimit, setDailyLimit] = useState("3.0");
  const [limitSaved, setLimitSaved] = useState(false);
  const [limitLoading, setLimitLoading] = useState(false);

  // Guardian state
  const [guardians, setGuardians] = useState<string[]>([
    "0x70997970C51812dc3A010C7d01b50e0d17dc79C8",
    "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC",
  ]);
  const [threshold, setThreshold] = useState(2);
  const [delayHours, setDelayHours] = useState(48);
  const [guardianSaved, setGuardianSaved] = useState(false);
  const [guardianLoading, setGuardianLoading] = useState(false);

  const [pendingProposal, setPendingProposal] = useState<{
    proposedOwner: string;
    approvals: number;
    threshold: number;
    hoursLeft: number;
  } | null>(null);

  const handleSaveLimits = async (e: React.FormEvent) => {
    e.preventDefault();
    setLimitLoading(true);
    try {
      await onSaveSpendingLimit({
        token: "0x0000000000000000000000000000000000000000",
        singleLimit,
        dailyLimit,
      });
      setLimitSaved(true);
      setTimeout(() => setLimitSaved(false), 2500);
    } finally {
      setLimitLoading(false);
    }
  };

  const handleSaveGuardians = async (e: React.FormEvent) => {
    e.preventDefault();
    setGuardianLoading(true);
    try {
      await onSetupGuardians({
        guardians,
        threshold,
        delaySeconds: delayHours * 3600,
      });
      setGuardianSaved(true);
      setTimeout(() => setGuardianSaved(false), 2500);
    } finally {
      setGuardianLoading(false);
    }
  };

  const handleCancelPending = async () => {
    await onCancelRecovery();
    setPendingProposal(null);
  };

  return (
    <div className="flex flex-col h-full p-4 overflow-hidden pb-20">
      <div className="flex items-center gap-2 mb-3">
        <div className="w-8 h-8 rounded-xl bg-[#FF653F]/20 text-[#FF653F] flex items-center justify-center">
          <Shield className="w-4 h-4" />
        </div>
        <div>
          <h2 className="text-base font-bold text-white">Security & Recovery</h2>
          <p className="text-[10px] text-white/60">Spending limits & social recovery</p>
        </div>
      </div>

      {/* Navigation sub-tabs */}
      <div className="flex rounded-xl bg-[#221D5E] p-1 mb-3 border border-[#3730AA]">
        <button
          onClick={() => setActiveSection("limits")}
          className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-all ${
            activeSection === "limits" ? "bg-[#3730AA] text-white shadow-sm" : "text-white/60 hover:text-white"
          }`}
        >
          Spending Limits
        </button>
        <button
          onClick={() => setActiveSection("guardians")}
          className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-all ${
            activeSection === "guardians" ? "bg-[#3730AA] text-white shadow-sm" : "text-white/60 hover:text-white"
          }`}
        >
          Social Recovery
        </button>
        <button
          onClick={() => setActiveSection("autolock")}
          className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-all ${
            activeSection === "autolock" ? "bg-[#3730AA] text-white shadow-sm" : "text-white/60 hover:text-white"
          }`}
        >
          Auto-Lock
        </button>
      </div>

      <div className="flex-1 overflow-y-auto pr-1">
        {/* SPENDING LIMITS SECTION */}
        {activeSection === "limits" && (
          <form onSubmit={handleSaveLimits} className="space-y-3">
            <p className="text-xs text-white/70 leading-relaxed">
              Enforce per-transaction and rolling 24-hour limits on native ETH and tokens at the smart contract level.
            </p>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-white/80">Single Transaction Limit (ETH)</label>
              <input
                type="text"
                value={singleLimit}
                onChange={(e) => setSingleLimit(e.target.value)}
                placeholder="1.0"
                className="w-full px-3 py-2 rounded-xl bg-[#221D5E] border border-[#3730AA] focus:border-[#FF653F] focus:outline-none text-xs text-white font-bold"
                required
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-white/80">Daily Rolling Limit (ETH)</label>
              <input
                type="text"
                value={dailyLimit}
                onChange={(e) => setDailyLimit(e.target.value)}
                placeholder="3.0"
                className="w-full px-3 py-2 rounded-xl bg-[#221D5E] border border-[#3730AA] focus:border-[#FF653F] focus:outline-none text-xs text-white font-bold"
                required
              />
            </div>

            <button
              type="submit"
              disabled={limitLoading}
              className="w-full py-2.5 px-4 rounded-xl bg-[#FF653F] hover:bg-[#E8542F] text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-all shadow-md mt-2 active:scale-95"
            >
              {limitSaved ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#FFC85C]" />
                  Limits Updated!
                </>
              ) : (
                "Save On-Chain Spending Limits"
              )}
            </button>
          </form>
        )}

        {/* SOCIAL RECOVERY SECTION */}
        {activeSection === "guardians" && (
          <form onSubmit={handleSaveGuardians} className="space-y-3">
            <p className="text-xs text-white/70 leading-relaxed">
              Designate trusted guardian addresses to recover account ownership if your private credentials are lost.
            </p>

            {pendingProposal && (
              <div className="p-3 rounded-2xl bg-red-500/15 border border-red-500/30 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-red-300">
                  <AlertTriangle className="w-4 h-4 text-red-400" />
                  <span>Pending Recovery Proposal</span>
                </div>
                <p className="text-[11px] text-white/80">
                  New Owner: <span className="font-mono text-white">{shortenAddress(pendingProposal.proposedOwner)}</span>
                </p>
                <div className="flex justify-between text-[11px] text-white/70">
                  <span>Approvals: {pendingProposal.approvals}/{pendingProposal.threshold}</span>
                  <span className="text-[#FFC85C]">Timelock: {pendingProposal.hoursLeft}h remaining</span>
                </div>
                <button
                  type="button"
                  onClick={handleCancelPending}
                  className="w-full py-1.5 rounded-xl bg-red-500 hover:bg-red-600 text-white text-xs font-bold"
                >
                  Cancel Unauthorized Recovery
                </button>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-white/80">Guardians ({guardians.length})</label>
              {guardians.map((g, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={g}
                    onChange={(e) => {
                      const updated = [...guardians];
                      updated[idx] = e.target.value;
                      setGuardians(updated);
                    }}
                    className="flex-1 px-2.5 py-1.5 rounded-xl bg-[#221D5E] border border-[#3730AA] text-xs font-mono text-white"
                    placeholder="0x..."
                  />
                  {guardians.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setGuardians(guardians.filter((_, i) => i !== idx))}
                      className="text-white/40 hover:text-red-400 p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}

              <button
                type="button"
                onClick={() => setGuardians([...guardians, ""])}
                className="text-xs text-[#FFC85C] hover:underline flex items-center gap-1 mt-1 font-semibold"
              >
                <Plus className="w-3.5 h-3.5" /> Add Guardian
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-white/80">Threshold</label>
                <input
                  type="number"
                  min={1}
                  max={guardians.length}
                  value={threshold}
                  onChange={(e) => setThreshold(parseInt(e.target.value) || 1)}
                  className="w-full px-2.5 py-1.5 rounded-xl bg-[#221D5E] border border-[#3730AA] text-xs text-white font-bold"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-white/80">Delay (Hours)</label>
                <input
                  type="number"
                  min={1}
                  value={delayHours}
                  onChange={(e) => setDelayHours(parseInt(e.target.value) || 24)}
                  className="w-full px-2.5 py-1.5 rounded-xl bg-[#221D5E] border border-[#3730AA] text-xs text-white font-bold"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={guardianLoading}
              className="w-full py-2.5 px-4 rounded-xl bg-[#FF653F] hover:bg-[#E8542F] text-white font-bold text-xs transition-all shadow-md mt-2 active:scale-95"
            >
              {guardianSaved ? "Guardians Configured!" : "Configure Guardians"}
            </button>
          </form>
        )}

        {/* AUTO-LOCK TIMEOUT SECTION */}
        {activeSection === "autolock" && (
          <div className="space-y-4">
            <p className="text-xs text-white/70 leading-relaxed">
              Configure automatic session lock timeout to protect your wallet from unauthorized local access.
            </p>

            <div className="space-y-2">
              <label className="text-xs font-semibold text-white/80">Auto-Lock Inactivity Timeout</label>
              <div className="grid grid-cols-4 gap-2">
                {[5, 15, 30, 60].map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => onUpdateAutoLock(mins)}
                    className={`py-2 rounded-xl text-xs font-bold border transition-all ${
                      autoLockMinutes === mins
                        ? "bg-[#FF653F] text-white border-[#FF653F] shadow-md shadow-[#FF653F]/20"
                        : "bg-[#221D5E] text-white/70 border-[#3730AA] hover:bg-[#2A2482]"
                    }`}
                  >
                    {mins}m
                  </button>
                ))}
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#221D5E] border border-[#3730AA] space-y-1.5 text-xs">
              <div className="flex items-center gap-2 text-[#FFC85C] font-bold">
                <Lock className="w-3.5 h-3.5" />
                <span>WebCrypto Vault Protection</span>
              </div>
              <p className="text-[11px] text-white/70 leading-relaxed">
                All keys are encrypted at rest with AES-256-GCM and derived via PBKDF2 (100,000 iterations). In-memory secrets are completely zeroized upon lock.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
