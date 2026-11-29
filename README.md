# KayWallet

<p align="center">
  <strong>Production-Quality ERC-4337 Smart Contract Wallet Chrome Extension</strong><br>
  <em>Ethereum Sepolia Native Account Abstraction with KavToken (KAY) Rewards & KaySwap Integration</em>
</p>

KayWallet is a security-focused, non-custodial Smart Contract Wallet Chrome Extension built on Ethereum Account Abstraction (ERC-4337 v0.7) and Ethereum Sepolia. It provides the smooth experience of traditional browser wallets like MetaMask while offering advanced smart account capabilities, deterministic CREATE2 deployments, atomic batch transactions, guardian-based social recovery, daily spending limits, native KAY token rewards, custom ERC-20 token imports, and an EIP-1193 dApp provider bridge.

---

## Brand Theme & Styling

KayWallet is designed with a modern, high-contrast visual identity:
- **Base / Card Background**: `#3730AA` (Deep Indigo)
- **Primary / Action Elements**: `#FF653F` (Vibrant Coral)
- **Secondary / Accents & Badges**: `#FFC85C` (Warm Amber)
- **Page Background**: `#1A163B` (Dark Obsidian)

---

## Key Features

- **Ethereum Sepolia Original Testnet**:
  - Target Chain ID: `11155111`
  - Native Currency: Sepolia `ETH`
  - Canonical ERC-4337 v0.7 EntryPoint: `0x0000000071727De22E5E9d8BAf0edAc6f37da032`
  - Block Explorer: [https://sepolia.etherscan.io](https://sepolia.etherscan.io)
  - Strict network validation preventing mismatched submissions.
- **KavToken (KAY) - Native ERC-20 Token**:
  - Standard ERC-20 implementation deployed on Ethereum Sepolia.
  - Decimals: `18`, Symbol: `KAY`, Name: `KavToken`.
  - Controlled minting strictly restricted to the contract owner and authorized reward distributor.
- **10 KAY Welcome Reward System**:
  - Distributes 10 KAY tokens upon account creation and verification.
  - Cryptographic voucher verification using EIP-191 / ECDSA message signing.
  - Vouchers cryptographically bound to `(userAddress, amount, chainId, contract, expiry, nonce)`.
  - Built-in replay protection via `isNonceUsed` and single-claim tracking via `hasClaimed`.
- **Add Custom ERC-20 Tokens**:
  - Users can import any compatible ERC-20 token deployed on Ethereum Sepolia.
  - Automatic on-chain metadata retrieval (`symbol`, `name`, `decimals`) and contract bytecode verification.
  - Token management allowing adding, hiding/removing tokens without affecting user balances.
- **KaySwap Integration**:
  - One-click launch to [KaySwap](https://kayswapp.netlify.app/) in a secure new tab.
  - KayWallet's injected EIP-1193 provider seamlessly connects to external dApps.
- **ERC-4337 Account Abstraction (v0.7)**:
  - Canonical EntryPoint v0.7 compatibility (`0x0000000071727De22E5E9d8BAf0edAc6f37da032`).
  - Counterfactual address generation using deterministic CREATE2 deployment.
  - Automatic deployment during the first outgoing UserOperation.
- **Wallet Creation & Restoration**:
  - BIP-39 mnemonic phrase generation (12 words) with mandatory verification of selected words.
  - Mnemonic phrase and raw private key import.
  - Multi-account management under a single seed phrase using incremental salts.
- **Advanced Cryptography & Vault Security**:
  - Native Web Crypto API integration.
  - AES-256-GCM encryption with unique 96-bit IV per encryption.
  - PBKDF2 key derivation with HMAC-SHA256 and 100,000 iterations.
  - Inactivity auto-lock timer with memory zeroization.
- **Smart Contract Modules**:
  - `SpendingLimitModule`: Per-transaction and rolling 24-hour spending limits for native ETH and ERC-20 tokens.
  - `RecoveryModule`: $M$-of-$N$ social guardian recovery with time-lock delay and owner veto/cancellation mechanism.
  - `BatchExecutionModule`: Multicall execution for bundling approvals, transfers, and contract calls in a single atomic transaction.
- **Full EIP-1193 dApp Provider Bridge**:
  - Injected `window.ethereum` with EIP-6963 provider announcement.
  - Background service worker, content script, and popup approval flow.
  - Support for `eth_requestAccounts`, `eth_sendTransaction`, `personal_sign`, `eth_signTypedData_v4`, and `wallet_switchEthereumChain`.

---

## Technology Stack

| Layer | Technology |
|---|---|
| **Smart Contracts** | Solidity `^0.8.28`, Hardhat 3, Hardhat Ignition, OpenZeppelin v5, ERC-4337 v0.7 |
| **Frontend** | React 18, TypeScript, WXT Framework, Vite, Tailwind CSS, Lucide Icons |
| **Blockchain** | Viem, Permissionless.js, Ethereum JSON-RPC, ERC-4337 Bundlers |
| **Security** | Web Crypto API (AES-GCM, PBKDF2), ReentrancyGuard, EIP-1271 |

---

## Project Structure

```
KayWallet/
├── contracts/
│   ├── SmartAccount.sol             # Core ERC-4337 smart contract account
│   ├── SmartAccountFactory.sol      # Deterministic CREATE2 proxy factory
│   ├── KavToken.sol                 # Native KAY ERC-20 token with controlled minting
│   ├── KavTokenReward.sol           # 10 KAY reward contract with cryptographic voucher validation
│   ├── modules/
│   │   ├── RecoveryModule.sol       # Multi-guardian social recovery with timelock
│   │   ├── SpendingLimitModule.sol  # Rolling 24h & per-tx spending limits
│   │   └── BatchExecutionModule.sol # Atomic batch multicall executor
│   ├── interfaces/
│   │   ├── ISmartAccount.sol
│   │   ├── IModule.sol
│   │   ├── IRecoveryModule.sol
│   │   └── ISpendingLimitModule.sol
│   └── test/                        # Mocks for testing (ERC20, Target, Reentrancy)
├── ignition/
│   └── modules/
│       ├── KayWallet.ts             # Hardhat Ignition core wallet module
│       └── KavToken.ts              # Hardhat Ignition token & reward module
├── test/
│   ├── helpers/
│   │   └── userOp.ts                # ERC-4337 v0.7 packing and signing helpers
│   ├── unit/
│   │   ├── SmartAccount.test.ts     # Core account & execution tests
│   │   ├── SmartAccountFactory.test.ts # CREATE2 deployment & idempotency tests
│   │   ├── SpendingLimitModule.test.ts # Spending limit enforcement tests
│   │   ├── RecoveryModule.test.ts   # Social recovery & timelock tests
│   │   ├── KavToken.test.ts         # KavToken ERC-20 & minting tests
│   │   └── KavTokenReward.test.ts   # 10 KAY voucher claim & replay tests
│   └── security/
│       └── SecurityAttacks.test.ts  # Reentrancy, replay, and unauthorized access tests
├── extension/
│   ├── entrypoints/
│   │   ├── popup/                   # Main extension popup UI (App.tsx)
│   │   ├── background.ts            # Extension background service worker
│   │   ├── content.ts               # Content script bridge
│   │   └── provider.ts              # Injected EIP-1193 window.ethereum provider
│   ├── src/
│   │   ├── components/              # Navbar, Navigation tabs, UI components
│   │   ├── pages/                   # Dashboard, Send, Receive, Batch, AddToken, Activity, etc.
│   │   ├── services/                # Storage, settings, verification, and transaction services
│   │   ├── security/                # WebCrypto AES-GCM vault & PBKDF2 KDF
│   │   └── wallet/                  # AccountManager, UserOpService, Bundler client
│   ├── wxt.config.ts                # WXT build configuration
│   └── package.json                 # Extension dependencies
├── scripts/
│   ├── deploy.ts                    # Sepolia & Local deployment script
│   └── verify.ts                    # Etherscan verification script
├── docs/
│   ├── ARCHITECTURE.md              # System architecture & data flow
│   ├── SMART_CONTRACTS.md           # Smart contract reference & API
│   └── SECURITY.md                  # Security model & threat analysis
├── hardhat.config.ts                # Hardhat Cancun compiler configuration
└── package.json                     # Root workspace configuration
```

---

## Getting Started

### Prerequisites
- **Node.js**: v20 or v22 (LTS recommended)
- **pnpm**: v9 or v10
- **Google Chrome** or any Chromium-based browser (Brave, Edge)

---

### Installation & Setup

```cmd
:: Clone repository
git clone https://github.com/your-username/KayWallet.git
cd KayWallet

:: Install smart contract root dependencies
pnpm install

:: Install browser extension dependencies
pnpm --dir extension install
```

---

### Compiling Smart Contracts

The contracts use Solidity `^0.8.28` targeted for the Cancun EVM.

```cmd
pnpm run compile
```

---

### Running Contract Tests

The test suite contains **64 comprehensive unit and security attack tests** covering account deployment, UserOperation signature validation, EIP-1271, atomic batch execution, social recovery timelocks, daily spending limits, reentrancy attacks, KavToken minting controls, and cryptographic voucher reward claims:

```cmd
pnpm run test
```

Expected output:
```
  Security & Attack Vectors
    ... 7 passing
  KavToken
    ... 10 passing
  KavTokenReward
    ... 7 passing
  RecoveryModule
    ... 6 passing
  SmartAccount
    ... 23 passing
  SmartAccountFactory
    ... 5 passing
  SpendingLimitModule
    ... 6 passing

  64 passing (4s)
```

---

### Deploying to Ethereum Sepolia

1. Configure `.env` in the root directory:
   ```ini
   SEPOLIA_RPC_URL=https://sepolia.infura.io/v3/YOUR_INFURA_KEY
   PRIVATE_KEY=0xYOUR_SEPOLIA_DEPLOYER_PRIVATE_KEY
   ETHERSCAN_API_KEY=YOUR_ETHERSCAN_API_KEY
   ENTRYPOINT_V07_ADDRESS=0x0000000071727De22E5E9d8BAf0edAc6f37da032
   BUNDLER_RPC_URL=https://api.pimlico.io/v2/sepolia/rpc?apikey=YOUR_PIMLICO_KEY
   ```
2. Run the deployment pipeline:
   ```cmd
   pnpm exec hardhat run scripts/deploy.ts --network sepolia
   ```
   This deploys `SmartAccountFactory`, `SpendingLimitModule`, `RecoveryModule`, `BatchExecutionModule`, `KavToken`, and `KavTokenReward`, authorizes the reward contract on `KavToken`, and automatically syncs deployed addresses to `extension/src/constants/contracts.json`.

3. Verify contracts on Etherscan:
   ```cmd
   pnpm exec hardhat run scripts/verify.ts --network sepolia
   ```

---

### Building the Chrome Extension

To produce a production build of the Chrome Extension:

```cmd
pnpm --dir extension run build
```

This compiles all TypeScript, React, Tailwind CSS, service workers, and injected scripts into:
```
KayWallet/extension/.output/chrome-mv3/
```

---

### Loading into Google Chrome

1. Open **Google Chrome** and navigate to:
   ```
   chrome://extensions
   ```
2. Enable the **Developer mode** toggle in the top-right corner.
3. Click **Load unpacked** in the top-left corner.
4. Select the directory:
   ```
   D:\Git_Projects\KayWallet\extension\.output\chrome-mv3
   ```
5. The **KayWallet** extension icon will appear in your Chrome toolbar. Click it to create your smart contract wallet!
