import React, { useState } from "react";
import { ArrowLeft, Plus, Trash2, Layers, AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { isAddress, parseEther } from "viem";
import { NetworkConfig } from "../services/storageService";

interface BatchItem {
  id: number;
  recipient: string;
  amount: string;
}

interface BatchSendProps {
  network: NetworkConfig;
  ethBalance: bigint;
  onBack: () => void;
  onExecuteBatch: (items: { recipient: string; amount: string }[]) => Promise<{ txHash: string }>;
}

export const BatchSend: React.FC<BatchSendProps> = ({
  network,
  ethBalance,
  onBack,
  onExecuteBatch,
}) => {
  const [items, setItems] = useState<BatchItem[]>([
    { id: 1, recipient: "", amount: "" },
    { id: 2, recipient: "", amount: "" },
  ]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [txSuccess, setTxSuccess] = useState<string | null>(null);

  const addItem = () => {
    setItems((prev) => [...prev, { id: Date.now(), recipient: "", amount: "" }]);
  };

  const removeItem = (id: number) => {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((item) => item.id !== id));
  };

  const updateItem = (id: number, field: "recipient" | "amount", val: string) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, [field]: val } : item))
    );
    setError("");
  };

  const totalAmount = items.reduce((acc, curr) => {
    const val = parseFloat(curr.amount);
    return acc + (isNaN(val) ? 0 : val);
  }, 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (!isAddress(it.recipient)) {
        setError(`Item #${i + 1}: Invalid recipient address`);
        return;
      }
      const num = parseFloat(it.amount);
      if (isNaN(num) || num <= 0) {
        setError(`Item #${i + 1}: Invalid amount`);
        return;
      }
    }

    setLoading(true);
    try {
      const res = await onExecuteBatch(
        items.map((it) => ({ recipient: it.recipient, amount: it.amount }))
      );
      setTxSuccess(res.txHash);
    } catch (err: any) {
      setError(err.message || "Batch UserOperation failed");
    } finally {
      setLoading(false);
    }
  };

  if (txSuccess) {
    return (
      <div className="flex flex-col items-center justify-between h-full p-6 text-center">
        <div className="flex flex-col items-center mt-12">
          <div className="w-16 h-16 rounded-full bg-purple-500/20 text-purple-400 flex items-center justify-center mb-4">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <h2 className="text-lg font-bold text-foreground">Atomic Batch Broadcast!</h2>
          <p className="text-xs text-muted-foreground mt-1 max-w-[240px]">
            {items.length} transactions executed atomically in a single ERC-4337 UserOperation.
          </p>

          <div className="mt-4 p-3 rounded-xl bg-secondary/60 border border-border text-left w-full">
            <p className="text-[10px] text-muted-foreground">UserOp / Tx Hash:</p>
            <p className="text-xs font-mono text-foreground break-all">{txSuccess}</p>
          </div>
        </div>

        <button
          onClick={onBack}
          className="w-full py-3 px-4 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-sm transition-all"
        >
          Back to Dashboard
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full p-4">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <button onClick={onBack} className="p-1 rounded-lg hover:bg-secondary text-muted-foreground hover:text-foreground">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h2 className="text-base font-bold text-foreground">Batch Transactions</h2>
        </div>
        <button
          type="button"
          onClick={addItem}
          className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-secondary hover:bg-secondary/80 text-xs font-medium text-foreground border border-border transition-all"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Tx</span>
        </button>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col justify-between flex-1 overflow-hidden">
        <div className="space-y-3 overflow-y-auto pr-1">
          {items.map((item, idx) => (
            <div
              key={item.id}
              className="p-3 rounded-xl bg-card border border-border/70 space-y-2 relative"
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
                  Tx #{idx + 1}
                </span>
                {items.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeItem(item.id)}
                    className="text-muted-foreground hover:text-destructive p-0.5"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <input
                type="text"
                value={item.recipient}
                onChange={(e) => updateItem(item.id, "recipient", e.target.value)}
                placeholder="Recipient address (0x...)"
                className="w-full px-2.5 py-1.5 rounded-lg bg-secondary/60 border border-border focus:border-primary focus:outline-none text-xs font-mono text-foreground"
                required
              />

              <div className="relative">
                <input
                  type="text"
                  value={item.amount}
                  onChange={(e) => updateItem(item.id, "amount", e.target.value)}
                  placeholder="0.0"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-secondary/60 border border-border focus:border-primary focus:outline-none text-xs font-semibold text-foreground pr-10"
                  required
                />
                <span className="absolute right-2.5 top-1.5 text-xs text-muted-foreground font-bold">
                  ETH
                </span>
              </div>
            </div>
          ))}

          <div className="p-2.5 rounded-xl bg-secondary/30 border border-border flex justify-between items-center text-xs">
            <span className="text-muted-foreground">Total Batch Value:</span>
            <span className="font-bold text-foreground">{totalAmount.toFixed(4)} ETH</span>
          </div>

          {error && (
            <div className="flex items-center gap-1.5 p-2 rounded-lg bg-destructive/10 border border-destructive/20 text-xs text-destructive">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full py-3 px-4 rounded-xl bg-primary hover:bg-primary/90 disabled:opacity-50 text-primary-foreground font-semibold text-sm flex items-center justify-center gap-2 transition-all mt-4"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Executing Atomic Batch...
            </>
          ) : (
            <>
              <Layers className="w-4 h-4" />
              Execute Batch ({items.length} Txs)
            </>
          )}
        </button>
      </form>
    </div>
  );
};
