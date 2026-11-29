# KayWallet Smart Contracts & ERC-4337 Architecture

## Overview
KayWallet implements an ERC-4337 (v0.7) Account Abstraction smart contract wallet architecture on Ethereum Sepolia. The contracts are written in Solidity `^0.8.28`, compiled for the `cancun` EVM target, and use OpenZeppelin Contracts v5.x along with canonical `@account-abstraction/contracts` v0.7.

---

## 1. Smart Contract Catalog

### 1.1 `SmartAccount.sol`
The core smart contract wallet acting as the user's on-chain identity.
- **Inheritance**:
  - `BaseAccount` (ERC-4337 v0.7): Implements `validateUserOp(PackedUserOperation, bytes32, uint256)` and `entryPoint()`.
  - `TokenCallbackHandler`: Handles safe reception of ERC-721 and ERC-1155 tokens.
  - `UUPSUpgradeable`: Allows upgradeability via UUPS pattern authorized only by the account owner.
  - `ReentrancyGuard`: Protects against reentrancy across `execute`, `executeBatch`, and module calls.
  - `IERC1271`: Standard off-chain signature validation (`isValidSignature`).
  - `ISmartAccount`: Custom interface with module and spending limit hooks.
- **Key Functions**:
  - `initialize(address anOwner)`: Initializes owner and prevents re-initialization.
  - `execute(address dest, uint256 value, bytes calldata func)`: Single call execution. Callable by EntryPoint, Owner, or Self.
  - `executeBatch(address[] calldata dests, uint256[] calldata values, bytes[] calldata funcs)`: Atomic multicall. If any individual operation fails, the entire batch reverts atomically.
  - `enableModule(address module)` / `disableModule(address module)`: Modular extension system.
  - `executeFromModule(...)` / `executeBatchFromModule(...)`: Enables authorized active modules (such as `RecoveryModule`) to execute state-changing operations.
  - `setSpendingLimitModule(address module)`: Configures a dedicated spending limit validation hook.
  - `transferOwnership(address newOwner)`: Transfer ownership callable by current owner or authorized recovery module.

### 1.2 `SmartAccountFactory.sol`
Factory for deterministic, counterfactual account address generation and CREATE2 deployment.
- **Deterministic CREATE2**:
  Uses `Create2.deploy(0, bytes32(salt), proxyBytecode)` where `proxyBytecode` contains `ERC1967Proxy` bytecode pointing to the immutable `accountImplementation`.
- **Functions**:
  - `getAccountAddress(address owner, uint256 salt) external view returns (address)`: Calculates counterfactual address before deployment.
  - `createAccount(address owner, uint256 salt) external returns (SmartAccount)`: Deploys the proxy if not yet deployed, or returns the existing instance if already deployed (idempotent).

### 1.3 `RecoveryModule.sol`
Decentralized guardian-based social recovery with security delay timelock and owner veto protection.
- **Features**:
  - Configurable $M$-of-$N$ guardian threshold.
  - Security delay timelock (e.g. 48 hours).
  - Owner veto: During the delay window, the legitimate owner can call `cancelRecovery(account)` to abort malicious recovery attempts.
- **Functions**:
  - `setupGuardians(address[] calldata guardians, uint256 threshold, uint256 recoveryDelay)`
  - `proposeRecovery(address account, address newOwner)`
  - `approveRecovery(address account, address newOwner)`
  - `executeRecovery(address account)`
  - `cancelRecovery(address account)`

### 1.4 `SpendingLimitModule.sol`
Enforces limits on transfers of native ETH (`address(0)`) and ERC-20 tokens.
- **Features**:
  - Per-transaction limit.
  - Rolling 24-hour daily limit.
  - Automatic daily reset upon period expiration.
- **Functions**:
  - `setSpendingLimit(address token, uint256 singleTxLimit, uint256 dailyLimit)`
  - `checkAndUpdateSpend(address account, address token, uint256 amount)`
  - `getSpendingLimit(address account, address token)`

### 1.5 `BatchExecutionModule.sol`
Helper module for executing validated atomic multi-target transactions on behalf of the smart account.

### 1.6 `KavToken.sol` (KAY)
Native project ERC-20 token deployed on Ethereum Sepolia.
- **Token Specifications**:
  - Name: `KavToken`
  - Symbol: `KAY`
  - Decimals: `18`
  - Standard: OpenZeppelin ERC-20 + Ownable
- **Controlled Minting**:
  - Token minting is restricted strictly to the contract owner and the authorized `rewardContract`.
  - Functions:
    - `setRewardContract(address _rewardContract)`: Restricted to token owner.
    - `mint(address to, uint256 amount)`: Restricted to owner or `rewardContract`.

### 1.7 `KavTokenReward.sol`
Verified welcome reward distributor issuing 10 KAY tokens to eligible smart contract wallets.
- **Voucher Verification**:
  - Requires an authorized off-chain ECDSA signature from the trusted `verificationSigner`.
  - Cryptographically binds:
    - `userAddress`: The calling smart account address.
    - `amount`: Exactly $10 \times 10^{18}$ wei (10 KAY).
    - `chainId`: Sepolia (`11155111`).
    - `contractAddress`: `KavTokenReward` address.
    - `expiry`: Timestamp after which voucher becomes invalid.
    - `nonce`: Unique 32-byte cryptographic random nonce.
- **Security Protections**:
  - `isNonceUsed[nonce]`: Replay attack protection preventing reuse of vouchers.
  - `hasClaimed[user]`: One-time claim guarantee per smart wallet address.
  - Sender binding: Reverts if the caller is not the user specified in the voucher.

---

## 2. Canonical ERC-4337 EntryPoint v0.7
KayWallet operates on the canonical ERC-4337 v0.7 EntryPoint:
- **Canonical Address**: `0x0000000071727De22E5E9d8BAf0edAc6f37da032` (Ethereum Mainnet & Sepolia)
- **PackedUserOperation Schema**:
  ```solidity
  struct PackedUserOperation {
      address sender;
      uint256 nonce;
      bytes initCode;
      bytes callData;
      bytes32 accountGasLimits; // verificationGasLimit (16 bytes) || callGasLimit (16 bytes)
      uint256 preVerificationGas;
      bytes32 gasFees;          // maxPriorityFeePerGas (16 bytes) || maxFeePerGas (16 bytes)
      bytes paymasterAndData;
      bytes signature;
  }
  ```
- **Nonce Management**: Managed natively by EntryPoint v0.7 with sequential nonces and custom key support.
- **Account Deployment**: On the account's first UserOp, `initCode` contains `factoryAddress || createAccount(owner, salt)`. EntryPoint deploys the account and executes the call in the same atomic transaction.
