import React from "react";
import { Wallet, History, Shield, Settings, ExternalLink } from "lucide-react";

export type TabType = "wallet" | "activity" | "security" | "swap" | "settings" | "dapps";

interface NavigationProps {
  currentTab: TabType;
  onChangeTab: (tab: TabType) => void;
}

export const Navigation: React.FC<NavigationProps> = ({ currentTab, onChangeTab }) => {
  const tabs = [
    { id: "wallet", label: "Wallet", icon: Wallet },
    { id: "activity", label: "Activity", icon: History },
    { id: "security", label: "Security", icon: Shield },
    { id: "settings", label: "Settings", icon: Settings },
  ] as const;

  return (
    <nav className="flex items-center justify-around py-2 border-t border-[#3730AA] bg-[#1E1A54] sticky bottom-0 z-50">
      {tabs.map(({ id, label, icon: Icon }) => {
        const isActive = currentTab === id;
        return (
          <button
            key={id}
            onClick={() => onChangeTab(id)}
            className={`flex flex-col items-center gap-1 py-1 px-3 rounded-xl text-[10px] font-semibold transition-all ${
              isActive
                ? "text-[#FF653F]"
                : "text-white/60 hover:text-white"
            }`}
          >
            <Icon className={`w-4 h-4 ${isActive ? "text-[#FF653F] scale-110" : ""}`} />
            <span>{label}</span>
          </button>
        );
      })}
    </nav>
  );
};
