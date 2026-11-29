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
  {
    type: "function",
    name: "name",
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
  factory?: Address;
  factoryData?: Hex;
  verificationGasLimit?: bigint;
  callGasLimit?: bigint;
  maxPriorityFeePerGas?: bigint;
  maxFeePerGas?: bigint;
  paymaster?: Address;
  paymasterVerificationGasLimit?: bigint;
  paymasterPostOpGasLimit?: bigint;
  paymasterData?: Hex;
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
   * Unpack gas limits for EntryPoint v0.7
   */
  static unpackGasLimits(accountGasLimits: Hex): { verificationGasLimit: bigint; callGasLimit: bigint } {
    const raw = accountGasLimits.startsWith("0x") ? accountGasLimits.slice(2) : accountGasLimits;
    const vglHex = "0x" + (raw.slice(0, 32) || "0");
    const cglHex = "0x" + (raw.slice(32, 64) || "0");
    return {
      verificationGasLimit: BigInt(vglHex),
      callGasLimit: BigInt(cglHex),
    };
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
   * Unpack gas fees for EntryPoint v0.7
   */
  static unpackGasFees(gasFees: Hex): { maxPriorityFeePerGas: bigint; maxFeePerGas: bigint } {
    const raw = gasFees.startsWith("0x") ? gasFees.slice(2) : gasFees;
    const mpfHex = "0x" + (raw.slice(0, 32) || "0");
    const mfHex = "0x" + (raw.slice(32, 64) || "0");
    return {
      maxPriorityFeePerGas: BigInt(mpfHex),
      maxFeePerGas: BigInt(mfHex),
    };
  }

  /**
   * Query live gas prices from Bundler
   */
  async getUserOpGasPrice(): Promise<{ maxFeePerGas: bigint; maxPriorityFeePerGas: bigint }> {
    if (this.network.bundlerUrl) {
      try {
        const res = await fetch(this.network.bundlerUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            jsonrpc: "2.0",
            id: 1,
            method: "pimlico_getUserOperationGasPrice",
            params: [],
          }),
        });
        const data = await res.json();
        if (data.result?.standard) {
          return {
            maxFeePerGas: BigInt(data.result.standard.maxFeePerGas),
            maxPriorityFeePerGas: BigInt(data.result.standard.maxPriorityFeePerGas),
          };
        }
      } catch (err) {
        console.warn("Could not query bundler gas prices:", err);
      }
    }
    return {
      maxFeePerGas: 2000000000n, // 2 gwei fallback
      maxPriorityFeePerGas: 1000000000n, // 1 gwei fallback
    };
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
    let initCode: Hex = "0x";
    let factory: Address | undefined;
    let factoryData: Hex | undefined;

    if (!isDeployed) {
      factory = (this.network.factory || "") as Address;
      const FACTORY_ABI = [
        {
          type: "function",
          name: "createAccount",
          inputs: [
            { name: "owner", type: "address" },
            { name: "salt", type: "uint256" },
          ],
          outputs: [{ name: "ret", type: "address" }],
          stateMutability: "nonpayable",
        },
      ] as const;

      factoryData = encodeFunctionData({
        abi: FACTORY_ABI,
        functionName: "createAccount",
        args: [ownerAddress, salt],
      });
      initCode = concat([factory, factoryData]);
    }

    const callData = encodeFunctionData({
      abi: SMART_ACCOUNT_ABI,
      functionName: "execute",
      args: [dest, value, funcData],
    });

    const nonce = await this.getNonce(accountAddress);
    const gasPrices = await this.getUserOpGasPrice();

    const verificationGasLimit = isDeployed ? 100000n : 250000n;
    const callGasLimit = 150000n;
    const preVerificationGas = 65000n;

    return {
      sender: accountAddress,
      nonce,
      initCode,
      callData,
      accountGasLimits: UserOpService.packGasLimits(verificationGasLimit, callGasLimit),
      preVerificationGas,
      gasFees: UserOpService.packGasFees(gasPrices.maxPriorityFeePerGas, gasPrices.maxFeePerGas),
      paymasterAndData: "0x",
      signature: "0x",
      factory,
      factoryData,
      verificationGasLimit,
      callGasLimit,
      maxPriorityFeePerGas: gasPrices.maxPriorityFeePerGas,
      maxFeePerGas: gasPrices.maxFeePerGas,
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
    let initCode: Hex = "0x";
    let factory: Address | undefined;
    let factoryData: Hex | undefined;

    if (!isDeployed) {
      factory = (this.network.factory || "") as Address;
      const FACTORY_ABI = [
        {
          type: "function",
          name: "createAccount",
          inputs: [
            { name: "owner", type: "address" },
            { name: "salt", type: "uint256" },
          ],
          outputs: [{ name: "ret", type: "address" }],
          stateMutability: "nonpayable",
        },
      ] as const;

      factoryData = encodeFunctionData({
        abi: FACTORY_ABI,
        functionName: "createAccount",
        args: [ownerAddress, salt],
      });
      initCode = concat([factory, factoryData]);
    }

    const callData = encodeFunctionData({
      abi: SMART_ACCOUNT_ABI,
      functionName: "executeBatch",
      args: [dests, values, funcs],
    });

    const nonce = await this.getNonce(accountAddress);
    const gasMultiplier = BigInt(Math.max(1, dests.length));
    const gasPrices = await this.getUserOpGasPrice();

    const verificationGasLimit = isDeployed ? 120000n * gasMultiplier : 250000n + (50000n * gasMultiplier);
    const callGasLimit = 150000n * gasMultiplier;
    const preVerificationGas = 80000n;

    return {
      sender: accountAddress,
      nonce,
      initCode,
      callData,
      accountGasLimits: UserOpService.packGasLimits(verificationGasLimit, callGasLimit),
      preVerificationGas,
      gasFees: UserOpService.packGasFees(gasPrices.maxPriorityFeePerGas, gasPrices.maxFeePerGas),
      paymasterAndData: "0x",
      signature: "0x",
      factory,
      factoryData,
      verificationGasLimit,
      callGasLimit,
      maxPriorityFeePerGas: gasPrices.maxPriorityFeePerGas,
      maxFeePerGas: gasPrices.maxFeePerGas,
    };
  }

  /**
   * Request paymaster sponsorship from Pimlico / Paymaster service
   */
  async sponsorUserOperation(userOp: PackedUserOp): Promise<PackedUserOp> {
    if (!this.network.paymasterUrl) return userOp;
    try {
      const gasLimits = UserOpService.unpackGasLimits(userOp.accountGasLimits);
      const gasFees = UserOpService.unpackGasFees(userOp.gasFees);

      const dummySignature = "0xfffffffffffffffffffffffffffffff0000000000000000000000000000000007aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa1c" as Hex;

      const rpcOp: any = {
        sender: userOp.sender,
        nonce: toHex(userOp.nonce),
        callData: userOp.callData,
        callGasLimit: toHex(userOp.callGasLimit ?? gasLimits.callGasLimit),
        verificationGasLimit: toHex(userOp.verificationGasLimit ?? gasLimits.verificationGasLimit),
        preVerificationGas: toHex(userOp.preVerificationGas),
        maxFeePerGas: toHex(userOp.maxFeePerGas ?? gasFees.maxFeePerGas),
        maxPriorityFeePerGas: toHex(userOp.maxPriorityFeePerGas ?? gasFees.maxPriorityFeePerGas),
        signature: dummySignature,
      };

      if (userOp.factory && userOp.factoryData) {
        rpcOp.factory = userOp.factory;
        rpcOp.factoryData = userOp.factoryData;
      } else if (userOp.initCode && userOp.initCode !== "0x" && userOp.initCode.length >= 42) {
        rpcOp.factory = userOp.initCode.slice(0, 42) as Address;
        rpcOp.factoryData = ("0x" + userOp.initCode.slice(42)) as Hex;
      }

      const res = await fetch(this.network.paymasterUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "pm_sponsorUserOperation",
          params: [rpcOp, this.network.entryPoint],
        }),
      });

      const data = await res.json();
      if (data.result) {
        const s = data.result;
        const verificationGasLimit = BigInt(s.verificationGasLimit);
        const callGasLimit = BigInt(s.callGasLimit);
        const preVerificationGas = BigInt(s.preVerificationGas);

        const paymaster = s.paymaster as Address;
        const paymasterVerificationGasLimit = BigInt(s.paymasterVerificationGasLimit || "0");
        const paymasterPostOpGasLimit = BigInt(s.paymasterPostOpGasLimit || "0");
        const paymasterData = (s.paymasterData || "0x") as Hex;

        const paymasterAndData = concat([
          paymaster,
          pad(toHex(paymasterVerificationGasLimit), { size: 16 }),
          pad(toHex(paymasterPostOpGasLimit), { size: 16 }),
          paymasterData,
        ]);

        return {
          ...userOp,
          paymasterAndData,
          preVerificationGas,
          accountGasLimits: UserOpService.packGasLimits(verificationGasLimit, callGasLimit),
          verificationGasLimit,
          callGasLimit,
          paymaster,
          paymasterVerificationGasLimit,
          paymasterPostOpGasLimit,
          paymasterData,
        };
      } else if (data.error) {
        console.warn("Paymaster response error:", data.error);
      }
    } catch (e) {
      console.warn("Paymaster sponsorship not applied, proceeding with default limits:", e);
    }
    return userOp;
  }

  /**
   * Compute EntryPoint v0.7 canonical UserOp Hash
   */
  async computeUserOpHash(userOp: PackedUserOp): Promise<Hash> {
    try {
      const onChainHash = await this.client.readContract({
        address: this.network.entryPoint as Address,
        abi: ENTRYPOINT_ABI,
        functionName: "getUserOpHash",
        args: [
          {
            sender: userOp.sender,
            nonce: userOp.nonce,
            initCode: userOp.initCode,
            callData: userOp.callData,
            accountGasLimits: userOp.accountGasLimits,
            preVerificationGas: userOp.preVerificationGas,
            gasFees: userOp.gasFees,
            paymasterAndData: userOp.paymasterAndData,
            signature: "0x",
          },
        ],
      });
      return onChainHash as Hash;
    } catch (err) {
      console.warn("Could not read getUserOpHash from EntryPoint, computing locally:", err);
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
  }

  /**
   * Estimate UserOp Gas via Bundler
   */
  async estimateUserOpGas(userOp: PackedUserOp): Promise<{
    preVerificationGas: bigint;
    verificationGasLimit: bigint;
    callGasLimit: bigint;
  }> {
    if (this.network.bundlerUrl) {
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
    }

    const limits = UserOpService.unpackGasLimits(userOp.accountGasLimits);
    return {
      preVerificationGas: userOp.preVerificationGas,
      verificationGasLimit: limits.verificationGasLimit,
      callGasLimit: limits.callGasLimit,
    };
  }

  /**
   * Submit UserOperation to Bundler
   */
  async sendUserOperation(userOp: PackedUserOp): Promise<Hash> {
    if (!this.network.bundlerUrl) {
      throw new Error("Bundler not configured for this network");
    }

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
      const errMsg = data.error.message || data.error.data || "Bundler rejected UserOperation";
      throw new Error(errMsg);
    }

    return data.result as Hash;
  }

  /**
   * Poll bundler for UserOp receipt
   */
  async waitForUserOpReceipt(userOpHash: Hash, timeoutMs = 60000): Promise<UserOpReceipt> {
    if (!this.network.bundlerUrl) {
      throw new Error("Bundler not configured for this network");
    }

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

  formatUserOpForRpc(op: PackedUserOp) {
    const limits = UserOpService.unpackGasLimits(op.accountGasLimits);
    const fees = UserOpService.unpackGasFees(op.gasFees);

    const rpcOp: any = {
      sender: op.sender,
      nonce: toHex(op.nonce),
      callData: op.callData,
      callGasLimit: toHex(op.callGasLimit ?? limits.callGasLimit),
      verificationGasLimit: toHex(op.verificationGasLimit ?? limits.verificationGasLimit),
      preVerificationGas: toHex(op.preVerificationGas),
      maxFeePerGas: toHex(op.maxFeePerGas ?? fees.maxFeePerGas),
      maxPriorityFeePerGas: toHex(op.maxPriorityFeePerGas ?? fees.maxPriorityFeePerGas),
      signature: op.signature,
    };

    if (op.factory && op.factoryData) {
      rpcOp.factory = op.factory;
      rpcOp.factoryData = op.factoryData;
    } else if (op.initCode && op.initCode !== "0x" && op.initCode.length >= 42) {
      rpcOp.factory = op.initCode.slice(0, 42) as Address;
      rpcOp.factoryData = ("0x" + op.initCode.slice(42)) as Hex;
    }

    if (op.paymaster) {
      rpcOp.paymaster = op.paymaster;
      rpcOp.paymasterVerificationGasLimit = toHex(op.paymasterVerificationGasLimit ?? 0n);
      rpcOp.paymasterPostOpGasLimit = toHex(op.paymasterPostOpGasLimit ?? 0n);
      rpcOp.paymasterData = op.paymasterData ?? "0x";
    } else if (op.paymasterAndData && op.paymasterAndData !== "0x" && op.paymasterAndData.length >= 106) {
      const raw = op.paymasterAndData;
      rpcOp.paymaster = raw.slice(0, 42) as Address;
      rpcOp.paymasterVerificationGasLimit = "0x" + raw.slice(42, 74);
      rpcOp.paymasterPostOpGasLimit = "0x" + raw.slice(74, 106);
      rpcOp.paymasterData = ("0x" + raw.slice(106)) as Hex;
    }

    return rpcOp;
  }
}
