# KayWallet

<p align="center">
  <strong>Production-Quality ERC-4337 Smart Contract Wallet Chrome Extension</strong>
</p>

KayWallet is a security-focused, non-custodial Smart Contract Wallet Chrome Extension built on Ethereum Account Abstraction (ERC-4337 v0.7). It provides the seamless user experience of traditional browser wallets like MetaMask while leveraging account abstraction for counterfactual account deployment, atomic batch transactions, guardian-based social recovery, on-chain spending limits, and an EIP-1193 dApp provider bridge.

---

## Key Features

- **ERC-4337 Account Abstraction (v0.7)**:
  - Canonical EntryPoint v0.7 compatibility (`0x0000000071727De22E5E9d8BAf0edAc6f37da032`).
  - Counterfactual address generation using deterministic CREATE2 deployment.
  - Automatic deployment during the first outgoing UserOperation.
  - Gas estimation and optional Paymaster gas sponsorship.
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
- **Modern Browser Extension UI**:
  - Built with WXT Framework, React 18, TypeScript, and Tailwind CSS.
  - Professional dark mode theme with responsive layouts and clear transaction states.

---

## Technology Stack

| Layer | Technology |
|---|---|
| **Smart Contracts** | Solidity `^0.8.28`, Hardhat, Hardhat Ignition, OpenZeppelin v5, ERC-4337 v0.7 |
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
│       └── KayWallet.ts             # Hardhat Ignition deployment module
├── test/
│   ├── helpers/
│   │   └── userOp.ts                # ERC-4337 v0.7 packing and signing helpers
│   ├── unit/
│   │   ├── SmartAccount.test.ts     # Core account & execution tests
│   │   ├── SmartAccountFactory.test.ts # CREATE2 deployment & idempotency tests
│   │   ├── SpendingLimitModule.test.ts # Spending limit enforcement tests
│   │   └── RecoveryModule.test.ts   # Social recovery & timelock tests
│   └── security/
│       └── SecurityAttacks.test.ts  # Reentrancy, replay, and unauthorized access tests
├── extension/
│   ├── entrypoints/
│   │   ├── popup/                   # Main extension popup UI
│   │   ├── background.ts            # Extension background service worker
│   │   ├── content.ts               # Content script bridge
│   │   └── provider.ts              # Injected EIP-1193 window.ethereum provider
│   ├── src/
│   │   ├── components/              # Navbar, Navigation tabs, UI components
│   │   ├── pages/                   # Dashboard, Send, Batch, Recovery, Security, etc.
│   │   ├── services/                # Storage, settings, and transaction services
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

Open **Windows Command Prompt** or **PowerShell**:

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

The test suite contains **44 comprehensive unit and security attack tests** covering account deployment, UserOperation signature validation, EIP-1271, atomic batch execution, social recovery timelocks, daily spending limits, reentrancy attacks, and replay protection:

```cmd
pnpm run test
```

Expected output:
```
  Security & Attack Vectors
    Access Control & Authorization Attacks
      √ should prevent arbitrary attacker from executing transactions
      √ should prevent arbitrary attacker from enabling malicious modules
      √ should prevent arbitrary attacker from hijacking ownership
      √ should prevent execution to zero address target
    Replay Protection & UserOperation Validation Attacks
      √ should reject forged or corrupted UserOp signatures
      √ should reject UserOp with modified nonce when checking signed hash
    Reentrancy Attacks
      √ should prevent reentrant calls into SmartAccount.execute
  ...
  44 passing (3s)
```

---

### Deploying to Ethereum Sepolia

1. Configure `.env` in the root directory:
   ```cmd
   copy .env.example .env
   ```
2. Add your Sepolia RPC URL, deployer private key, and Etherscan API key to `.env`:
   ```ini
   SEPOLIA_RPC_URL=https://sepolia.infura.io/v3/YOUR_INFURA_KEY
   PRIVATE_KEY=0xYOUR_SEPOLIA_DEPLOYER_PRIVATE_KEY
   ETHERSCAN_API_KEY=YOUR_ETHERSCAN_API_KEY
   ENTRYPOINT_V07_ADDRESS=0x0000000071727De22E5E9d8BAf0edAc6f37da032
   BUNDLER_RPC_URL=https://api.pimlico.io/v2/sepolia/rpc?apikey=YOUR_PIMLICO_KEY
   ```
3. Run the deployment script:
   ```cmd
   pnpm exec hardhat run scripts/deploy.ts --network sepolia
   ```
4. Verify contracts on Etherscan:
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
2. Enable **Developer mode** toggle in the top-right corner.
3. Click **Load unpacked** in the top-left corner.
4. Select the directory:
   ```
   D:\Git_Projects\KayWallet\extension\.output\chrome-mv3
   ```
5. The **KayWallet** extension icon will appear in your Chrome toolbar. Click it to create your smart contract wallet!

---

## Security & Audit Notice

KayWallet implements enterprise-grade cryptographic controls, OpenZeppelin v5 security primitives, and canonical ERC-4337 v0.7 interfaces. As with any blockchain software, do not deploy to mainnet without independent third-party security audits.
