import React from "react";
import { ExternalLink, ArrowUpRight, CheckCircle2, Clock, XCircle, Sparkles } from "lucide-react";
import { StoredTransaction, NetworkConfig } from "../services/storageService";
import { shortenAddress, formatDate, formatBalance } from "../utils/format";

interface ActivityProps {
  transactions: StoredTransaction[];
  network: NetworkConfig;
}

export const Activity: React.FC<ActivityProps> = ({ transactions, network }) => {
  return (
    <div className="flex flex-col h-full p-4 overflow-hidden">
      <h2 className="text-base font-bold text-foreground mb-3">Transaction History</h2>

      {transactions.length === 0 ? (
        <div className="flex flex-col items-center justify-center flex-1 text-center p-6">
          <div className="w-12 h-12 rounded-full bg-secondary/80 flex items-center justify-center mb-3 text-muted-foreground">
            <Clock className="w-6 h-6" />
          </div>
          <p className="text-xs font-medium text-foreground">No transactions yet</p>
          <p className="text-[11px] text-muted-foreground mt-1 max-w-[200px]">
            Your sent transactions, batch executions, and smart contract operations will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-2 overflow-y-auto pr-1 flex-1">
          {transactions.map((tx) => (
            <div
              key={tx.hash}
              className="p-3 rounded-xl bg-card border border-border/70 hover:border-border transition-all space-y-1.5"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-full bg-primary/10 text-primary flex items-center justify-center">
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <span className="text-xs font-semibold text-foreground capitalize">
                      {tx.type.replace("_", " ")}
                    </span>
                    <p className="text-[10px] text-muted-foreground font-mono">
                      To: {shortenAddress(tx.to)}
                    </p>
                  </div>
                </div>

                <div className="text-right">
                  <span className="text-xs font-bold text-foreground">
                    {tx.value ? formatBalance(tx.value, 4) : "0"} {tx.tokenSymbol || network.nativeCurrency.symbol}
                  </span>
                  <div className="flex items-center justify-end gap-1 mt-0.5">
                    {tx.status === "success" && (
                      <span className="text-[10px] text-emerald-400 flex items-center gap-0.5">
                        <CheckCircle2 className="w-2.5 h-2.5" /> Confirmed
                      </span>
                    )}
                    {tx.status === "pending" && (
                      <span className="text-[10px] text-amber-400 flex items-center gap-0.5">
                        <Clock className="w-2.5 h-2.5 animate-spin" /> Pending
                      </span>
                    )}
                    {tx.status === "reverted" && (
                      <span className="text-[10px] text-destructive flex items-center gap-0.5">
                        <XCircle className="w-2.5 h-2.5" /> Failed
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between text-[10px] text-muted-foreground pt-1 border-t border-border/40">
                <span>{formatDate(tx.timestamp)}</span>

                {network.explorerUrl && (
                  <a
                    href={`${network.explorerUrl}/tx/${tx.hash}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1 hover:text-primary transition-all font-mono"
                  >
                    <span>{shortenAddress(tx.hash, 3)}</span>
                    <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
