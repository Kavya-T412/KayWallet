import React from "react";
import { Wallet, History, Shield, Settings, Link } from "lucide-react";

export type TabType = "wallet" | "activity" | "security" | "dapps" | "settings";

interface NavigationProps {
  currentTab: TabType;
  onChangeTab: (tab: TabType) => void;
}

export const Navigation: React.FC<NavigationProps> = ({ currentTab, onChangeTab }) => {
  const tabs = [
    { id: "wallet", label: "Wallet", icon: Wallet },
    { id: "activity", label: "Activity", icon: History },
    { id: "security", label: "Security", icon: Shield },
    { id: "dapps", label: "dApps", icon: Link },
    { id: "settings", label: "Settings", icon: Settings },
  ] as const;

  return (
    <nav className="flex items-center justify-around py-2 border-t border-border bg-card/90 backdrop-blur sticky bottom-0 z-50">
      {tabs.map(({ id, label, icon: Icon }) => {
        const isActive = currentTab === id;
        return (
          <button
            key={id}
            onClick={() => onChangeTab(id)}
            className={`flex flex-col items-center gap-1 py-1 px-3 rounded-lg text-[10px] font-medium transition-all ${
              isActive
                ? "text-primary font-semibold"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Icon className={`w-4 h-4 ${isActive ? "text-primary scale-110" : ""}`} />
            <span>{label}</span>
          </button>
        );
      })}
    </nav>
  );
};
