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
    define: {
      "process.env": {},
      global: "globalThis",
    },
    build: {
      rollupOptions: {
        output: {
          banner: "var process = globalThis.process || { env: {} }; globalThis.process = process;\n",
        },
      },
    },
  }),
  manifest: {
    name: "KayWallet - Smart Contract Wallet",
    description: "Production-Quality ERC-4337 Account Abstraction Smart Contract Wallet",
    version: "1.0.1",
    permissions: ["storage", "unlimitedStorage", "activeTab"],
    host_permissions: ["<all_urls>"],
    action: {
      default_title: "KayWallet",
      default_popup: "popup.html",
      default_icon: {
        "16": "kay-icon-16.png",
        "32": "kay-icon-32.png",
        "48": "kay-icon-48.png",
        "128": "kay-icon-128.png",
      },
    },
    icons: {
      "16": "kay-icon-16.png",
      "32": "kay-icon-32.png",
      "48": "kay-icon-48.png",
      "128": "kay-icon-128.png",
    },
    web_accessible_resources: [
      {
        resources: ["provider.js"],
        matches: ["<all_urls>"],
      },
    ],
  },
});
