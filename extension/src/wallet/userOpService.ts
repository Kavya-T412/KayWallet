import {
  createPublicClient,
  http,
  encodeFunctionData,
  keccak256,
  encodeAbiParameters,
  parseAbiParameters,
  concat,
  pad,
  toHex,
  type Address,
  type Hex,
  type Hash,
  type PublicClient,
} from "viem";
import { NetworkConfig } from "../services/storageService";
import { AccountManager } from "./accountManager";

// EntryPoint v0.7 Nonce Manager ABI
const ENTRYPOINT_ABI = [
  {
    type: "function",
    name: "getNonce",
    inputs: [
      { name: "sender", type: "address" },
      { name: "key", type: "uint192" },
    ],
    outputs: [{ name: "nonce", type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getUserOpHash",
    inputs: [
      {
        name: "userOp",
        type: "tuple",
        components: [
          { name: "sender", type: "address" },
          { name: "nonce", type: "uint256" },
          { name: "initCode", type: "bytes" },
          { name: "callData", type: "bytes" },
          { name: "accountGasLimits", type: "bytes32" },
          { name: "preVerificationGas", type: "uint256" },
          { name: "gasFees", type: "bytes32" },
          { name: "paymasterAndData", type: "bytes" },
          { name: "signature", type: "bytes" },
        ],
      },
    ],
    outputs: [{ name: "", type: "bytes32" }],
    stateMutability: "view",
  },
] as const;

// SmartAccount execution ABI
const SMART_ACCOUNT_ABI = [
  {
    type: "function",
    name: "execute",
    inputs: [
      { name: "dest", type: "address" },
      { name: "value", type: "uint256" },
      { name: "func", type: "bytes" },
    ],
    outputs: [{ name: "result", type: "bytes" }],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "executeBatch",
    inputs: [
      { name: "dests", type: "address[]" },
      { name: "values", type: "uint256[]" },
      { name: "funcs", type: "bytes[]" },
    ],
    outputs: [{ name: "results", type: "bytes[]" }],
    stateMutability: "nonpayable",
  },
] as const;

// ERC-20 ABI slice for transfers and approvals
export const ERC20_ABI = [
  {
    type: "function",
    name: "transfer",
    inputs: [
      { name: "to", type: "address" },
      { name: "amount", type: "uint256" },
    ],
    outputs: [{ name: "", type: "bool" }],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "approve",
    inputs: [
      { name: "spender", type: "address" },
      { name: "amount", type: "uint256" },
    ],
    outputs: [{ name: "", type: "bool" }],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "balanceOf",
    inputs: [{ name: "account", type: "address" }],
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "decimals",
    inputs: [],
    outputs: [{ name: "", type: "uint8" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "symbol",
    inputs: [],
    outputs: [{ name: "", type: "string" }],
    stateMutability: "view",
  },
] as const;

export interface PackedUserOp {
  sender: Address;
  nonce: bigint;
  initCode: Hex;
  callData: Hex;
  accountGasLimits: Hex;
  preVerificationGas: bigint;
  gasFees: Hex;
  paymasterAndData: Hex;
  signature: Hex;
}

export interface UserOpReceipt {
  userOpHash: Hash;
  transactionHash: Hash;
  success: boolean;
  actualGasUsed: bigint;
  actualGasCost: bigint;
}

export class UserOpService {
  private network: NetworkConfig;
  private client: PublicClient;
  private accountManager: AccountManager;

  constructor(network: NetworkConfig) {
    this.network = network;
    this.client = createPublicClient({
      chain: {
        id: network.chainId,
        name: network.name,
        nativeCurrency: network.nativeCurrency,
        rpcUrls: {
          default: { http: [network.rpcUrl] },
        },
      },
      transport: http(network.rpcUrl),
    });
    this.accountManager = new AccountManager(network);
  }

  /**
   * Pack gas limits for EntryPoint v0.7 (verificationGasLimit 16 bytes || callGasLimit 16 bytes)
   */
  static packGasLimits(verificationGasLimit: bigint, callGasLimit: bigint): Hex {
    return concat([
      pad(toHex(verificationGasLimit), { size: 16 }),
      pad(toHex(callGasLimit), { size: 16 }),
    ]);
  }

  /**
   * Pack gas fees for EntryPoint v0.7 (maxPriorityFeePerGas 16 bytes || maxFeePerGas 16 bytes)
   */
  static packGasFees(maxPriorityFeePerGas: bigint, maxFeePerGas: bigint): Hex {
    return concat([
      pad(toHex(maxPriorityFeePerGas), { size: 16 }),
      pad(toHex(maxFeePerGas), { size: 16 }),
    ]);
  }

  /**
   * Fetch nonce from EntryPoint
   */
  async getNonce(accountAddress: Address): Promise<bigint> {
    try {
      const res = await this.client.readContract({
        address: this.network.entryPoint as Address,
        abi: ENTRYPOINT_ABI,
        functionName: "getNonce",
        args: [accountAddress, 0n],
      });
      return res;
    } catch {
      return 0n;
    }
  }

  /**
   * Build UserOp for native ETH transfer or contract call
   */
  async buildUserOp(
    accountAddress: Address,
    ownerAddress: Address,
    dest: Address,
    value: bigint,
    funcData: Hex = "0x",
    salt = 0n
  ): Promise<PackedUserOp> {
    const isDeployed = await this.accountManager.isAccountDeployed(accountAddress);
    const initCode = isDeployed
      ? "0x"
      : this.accountManager.getAccountInitCode(ownerAddress, salt);

    const callData = encodeFunctionData({
      abi: SMART_ACCOUNT_ABI,
      functionName: "execute",
      args: [dest, value, funcData],
    });

    const nonce = await this.getNonce(accountAddress);

    // Default safe gas limits
    const verificationGasLimit = 150000n;
    const callGasLimit = 150000n;
    const preVerificationGas = 60000n;
    const maxFeePerGas = 2000000000n; // 2 gwei
    const maxPriorityFeePerGas = 1000000000n; // 1 gwei

    return {
      sender: accountAddress,
      nonce,
      initCode,
      callData,
      accountGasLimits: UserOpService.packGasLimits(verificationGasLimit, callGasLimit),
      preVerificationGas,
      gasFees: UserOpService.packGasFees(maxPriorityFeePerGas, maxFeePerGas),
      paymasterAndData: "0x",
      signature: "0x",
    };
  }

  /**
   * Build UserOp for batch transactions
   */
  async buildBatchUserOp(
    accountAddress: Address,
    ownerAddress: Address,
    dests: Address[],
    values: bigint[],
    funcs: Hex[],
    salt = 0n
  ): Promise<PackedUserOp> {
    const isDeployed = await this.accountManager.isAccountDeployed(accountAddress);
    const initCode = isDeployed
      ? "0x"
      : this.accountManager.getAccountInitCode(ownerAddress, salt);

    const callData = encodeFunctionData({
      abi: SMART_ACCOUNT_ABI,
      functionName: "executeBatch",
      args: [dests, values, funcs],
    });

    const nonce = await this.getNonce(accountAddress);
    const gasMultiplier = BigInt(Math.max(1, dests.length));

    return {
      sender: accountAddress,
      nonce,
      initCode,
      callData,
      accountGasLimits: UserOpService.packGasLimits(150000n * gasMultiplier, 150000n * gasMultiplier),
      preVerificationGas: 80000n,
      gasFees: UserOpService.packGasFees(1000000000n, 2000000000n),
      paymasterAndData: "0x",
      signature: "0x",
    };
  }

  /**
   * Compute EntryPoint v0.7 canonical UserOp Hash
   */
  computeUserOpHash(userOp: PackedUserOp): Hash {
    const packed = encodeAbiParameters(
      parseAbiParameters("address, uint256, bytes32, bytes32, bytes32, uint256, bytes32, bytes32"),
      [
        userOp.sender,
        userOp.nonce,
        keccak256(userOp.initCode),
        keccak256(userOp.callData),
        userOp.accountGasLimits,
        userOp.preVerificationGas,
        userOp.gasFees,
        keccak256(userOp.paymasterAndData),
      ]
    );

    const enc = encodeAbiParameters(
      parseAbiParameters("bytes32, address, uint256"),
      [keccak256(packed), this.network.entryPoint as Address, BigInt(this.network.chainId)]
    );

    return keccak256(enc);
  }

  /**
   * Estimate UserOp Gas via Bundler
   */
  async estimateUserOpGas(userOp: PackedUserOp): Promise<{
    preVerificationGas: bigint;
    verificationGasLimit: bigint;
    callGasLimit: bigint;
  }> {
    try {
      const res = await fetch(this.network.bundlerUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "eth_estimateUserOperationGas",
          params: [this.formatUserOpForRpc(userOp), this.network.entryPoint],
        }),
      });

      const data = await res.json();
      if (data.result) {
        return {
          preVerificationGas: BigInt(data.result.preVerificationGas),
          verificationGasLimit: BigInt(data.result.verificationGasLimit),
          callGasLimit: BigInt(data.result.callGasLimit),
        };
      }
    } catch (err) {
      console.warn("Bundler gas estimation failed, using calibrated defaults:", err);
    }

    return {
      preVerificationGas: userOp.preVerificationGas,
      verificationGasLimit: 150000n,
      callGasLimit: 150000n,
    };
  }

  /**
   * Submit UserOperation to Bundler
   */
  async sendUserOperation(userOp: PackedUserOp): Promise<Hash> {
    const rpcPayload = {
      jsonrpc: "2.0",
      id: Date.now(),
      method: "eth_sendUserOperation",
      params: [this.formatUserOpForRpc(userOp), this.network.entryPoint],
    };

    const res = await fetch(this.network.bundlerUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(rpcPayload),
    });

    const data = await res.json();
    if (data.error) {
      throw new Error(data.error.message || "Bundler rejected UserOperation");
    }

    return data.result as Hash;
  }

  /**
   * Poll bundler for UserOp receipt
   */
  async waitForUserOpReceipt(userOpHash: Hash, timeoutMs = 60000): Promise<UserOpReceipt> {
    const start = Date.now();

    while (Date.now() - start < timeoutMs) {
      try {
        const res = await fetch(this.network.bundlerUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            jsonrpc: "2.0",
            id: 2,
            method: "eth_getUserOperationReceipt",
            params: [userOpHash],
          }),
        });

        const data = await res.json();
        if (data.result) {
          return {
            userOpHash,
            transactionHash: data.result.receipt.transactionHash,
            success: data.result.success,
            actualGasUsed: BigInt(data.result.actualGasUsed),
            actualGasCost: BigInt(data.result.actualGasCost),
          };
        }
      } catch {
        // Continue polling
      }

      await new Promise((r) => setTimeout(r, 2000));
    }

    throw new Error("Timed out waiting for UserOperation inclusion");
  }

  private formatUserOpForRpc(op: PackedUserOp) {
    return {
      sender: op.sender,
      nonce: toHex(op.nonce),
      initCode: op.initCode,
      callData: op.callData,
      accountGasLimits: op.accountGasLimits,
      preVerificationGas: toHex(op.preVerificationGas),
      gasFees: op.gasFees,
      paymasterAndData: op.paymasterAndData,
      signature: op.signature,
    };
  }
}
