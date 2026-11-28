import { defineContentScript } from "wxt/sandbox";

export default defineContentScript({
  matches: ["<all_urls>"],
  runAt: "document_start",
  main() {
    // Inject EIP-1193 provider into webpage DOM
    const script = document.createElement("script");
    script.src = chrome.runtime.getURL("provider.js");
    script.async = false;
    (document.head || document.documentElement).appendChild(script);
    script.onload = () => script.remove();

    // Relay messages from webpage inpage provider to background service worker
    window.addEventListener("message", async (event) => {
      if (event.source !== window || !event.data || event.data.target !== "kaywallet-contentscript") {
        return;
      }

      const { id, payload } = event.data;
      const origin = window.location.origin;

      try {
        const response = await chrome.runtime.sendMessage({
          type: "KAYWALLET_RPC_REQUEST",
          id,
          origin,
          title: document.title,
          payload,
        });

        // Relay response back to inpage provider
        window.postMessage(
          {
            target: "kaywallet-inpage",
            id,
            result: response.result,
            error: response.error,
          },
          "*"
        );
      } catch (err: any) {
        window.postMessage(
          {
            target: "kaywallet-inpage",
            id,
            error: { message: err.message || "Failed to communicate with KayWallet background service" },
          },
          "*"
        );
      }
    });

    // Relay events from background worker (e.g. accountsChanged, chainChanged) to inpage provider
    chrome.runtime.onMessage.addListener((message) => {
      if (message.type === "KAYWALLET_EVENT") {
        window.postMessage(
          {
            target: "kaywallet-inpage",
            event: message.event,
            data: message.data,
          },
          "*"
        );
      }
    });
  },
});
