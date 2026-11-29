/**
 * KayWallet Injected EIP-1193 Ethereum Provider
 * Injected into dApp window context as window.ethereum & EIP-6963 discovery
 */

interface RequestArguments {
  readonly method: string;
  readonly params?: readonly unknown[] | object;
}

type ProviderCallback = (...args: any[]) => void;

class KayWalletProvider {
  public readonly isKayWallet = true;
  public readonly isMetaMask = true; // For broad dApp compatibility
  private _events: Record<string, ProviderCallback[]> = {};
  private _requestId = 0;
  private _pendingRequests: Map<number, { resolve: (val: any) => void; reject: (err: any) => void }> = new Map();

  constructor() {
    this._initMessageListener();
  }

  public async request(args: RequestArguments): Promise<any> {
    if (!args || typeof args.method !== "string") {
      throw new Error("Invalid RPC request arguments");
    }

    const id = ++this._requestId;

    return new Promise((resolve, reject) => {
      this._pendingRequests.set(id, { resolve, reject });

      window.postMessage(
        {
          target: "kaywallet-contentscript",
          id,
          payload: {
            method: args.method,
            params: args.params || [],
          },
        },
        "*"
      );
    });
  }

  public async enable(): Promise<string[]> {
    return this.request({ method: "eth_requestAccounts" });
  }

  public isConnected(): boolean {
    return true;
  }

  public sendAsync(payload: any, callback: (err: any, response?: any) => void): void {
    this.request({ method: payload.method, params: payload.params || [] })
      .then((result) => callback(null, { id: payload.id, jsonrpc: "2.0", result }))
      .catch((err) => callback(err, { id: payload.id, jsonrpc: "2.0", error: { message: err.message, code: -32603 } }));
  }

  public send(methodOrPayload: any, paramsOrCallback?: any): any {
    if (typeof methodOrPayload === "string") {
      return this.request({ method: methodOrPayload, params: paramsOrCallback || [] });
    }
    if (typeof paramsOrCallback === "function") {
      return this.sendAsync(methodOrPayload, paramsOrCallback);
    }
    return this.request({ method: methodOrPayload.method, params: methodOrPayload.params || [] });
  }

  public on(event: string, callback: ProviderCallback): this {
    if (!this._events[event]) {
      this._events[event] = [];
    }
    this._events[event].push(callback);
    return this;
  }

  public removeListener(event: string, callback: ProviderCallback): this {
    if (!this._events[event]) return this;
    this._events[event] = this._events[event].filter((cb) => cb !== callback);
    return this;
  }

  public emit(event: string, ...args: any[]): boolean {
    if (!this._events[event]) return false;
    this._events[event].forEach((cb) => cb(...args));
    return true;
  }

  private _initMessageListener() {
    window.addEventListener("message", (event) => {
      if (event.source !== window || !event.data || event.data.target !== "kaywallet-inpage") {
        return;
      }

      const { id, result, error, event: eventName, data } = event.data;

      // Handle event emission from background (e.g. accountsChanged, chainChanged)
      if (eventName) {
        this.emit(eventName, data);
        return;
      }

      // Handle request responses
      if (id && this._pendingRequests.has(id)) {
        const { resolve, reject } = this._pendingRequests.get(id)!;
        this._pendingRequests.delete(id);

        if (error) {
          reject(new Error(error.message || "RPC Request failed"));
        } else {
          resolve(result);
        }
      }
    });
  }
}

import { defineUnlistedScript } from "wxt/sandbox";

export default defineUnlistedScript(() => {
  // Instantiate and announce
  const provider = new KayWalletProvider();
  (window as any).ethereum = provider;

  // EIP-6963 Wallet Discovery announcement
  function announceProvider() {
    try {
      const info = {
        uuid: "98d571ee-b4cc-40a0-b4e6-2132d550884e",
        name: "KayWallet",
        icon: "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><circle cx='50' cy='50' r='45' fill='%232563eb'/><text x='50' y='65' font-size='45' text-anchor='middle' fill='white' font-family='sans-serif'>K</text></svg>",
        rdns: "io.kaywallet.extension",
      };

      window.dispatchEvent(
        new CustomEvent("eip6963:announceProvider", {
          detail: Object.freeze({ info, provider }),
        })
      );
    } catch {
      // Ignore during mock SSR/build execution
    }
  }

  window.addEventListener("eip6963:requestProvider", () => {
    announceProvider();
  });

  announceProvider();
});
