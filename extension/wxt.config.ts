import { defineConfig } from "wxt";
import react from "@vitejs/plugin-react";

// See https://wxt.dev/api/config.html
export default defineConfig({
  vite: () => ({
    plugins: [react()],
    resolve: {
      alias: {
        "@": "/src",
      },
    },
  }),
  manifest: {
    name: "KayWallet - Smart Contract Wallet",
    description: "Production-Quality ERC-4337 Account Abstraction Smart Contract Wallet",
    version: "1.0.0",
    permissions: ["storage", "unlimitedStorage", "activeTab"],
    host_permissions: ["<all_urls>"],
    action: {
      default_title: "KayWallet",
    },
    web_accessible_resources: [
      {
        resources: ["provider.js"],
        matches: ["<all_urls>"],
      },
    ],
  },
});
