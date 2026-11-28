import React from "react";
import { Link2, Trash2, Globe, ShieldCheck } from "lucide-react";
import { DAppPermission } from "../services/storageService";
import { formatDate, shortenAddress } from "../utils/format";

interface DAppsProps {
  permissions: DAppPermission[];
  onRevoke: (origin: string) => void;
}

export const DApps: React.FC<DAppsProps> = ({ permissions, onRevoke }) => {
  return (
    <div className="flex flex-col h-full p-4 overflow-hidden">
      <div className="flex items-center gap-2 mb-3">
        <div className="w-7 h-7 rounded-lg bg-blue-500/10 text-blue-400 flex items-center justify-center">
          <Link2 className="w-4 h-4" />
        </div>
        <div>
          <h2 className="text-base font-bold text-foreground">Connected dApps</h2>
          <p className="text-[10px] text-muted-foreground">Manage authorized external websites</p>
        </div>
      </div>

      {permissions.length === 0 ? (
        <div className="flex flex-col items-center justify-center flex-1 text-center p-6">
          <div className="w-12 h-12 rounded-full bg-secondary/80 flex items-center justify-center mb-3 text-muted-foreground">
            <Globe className="w-6 h-6" />
          </div>
          <p className="text-xs font-medium text-foreground">No dApps connected</p>
          <p className="text-[11px] text-muted-foreground mt-1 max-w-[200px]">
            When you connect to decentralized applications using window.ethereum, they will be listed here.
          </p>
        </div>
      ) : (
        <div className="space-y-2 overflow-y-auto pr-1 flex-1">
          {permissions.map((perm) => (
            <div
              key={perm.origin}
              className="p-3 rounded-xl bg-card border border-border/70 flex items-center justify-between"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-secondary flex items-center justify-center text-muted-foreground">
                  <Globe className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-foreground truncate max-w-[170px]">
                    {perm.title || perm.origin}
                  </p>
                  <p className="text-[10px] text-muted-foreground truncate max-w-[170px]">
                    {perm.origin}
                  </p>
                  <p className="text-[9px] text-muted-foreground/80 mt-0.5">
                    Connected: {formatDate(perm.grantedAt)}
                  </p>
                </div>
              </div>

              <button
                onClick={() => onRevoke(perm.origin)}
                className="p-2 rounded-lg hover:bg-destructive/15 text-muted-foreground hover:text-destructive transition-all"
                title="Disconnect dApp"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
