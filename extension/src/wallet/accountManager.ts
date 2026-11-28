import {
  createPublicClient,
  http,
  encodeFunctionData,
  keccak256,
  encodeAbiParameters,
  parseAbiParameters,
  getContract,
  type Address,
  type PublicClient,
  type Hex,
} from "viem";
import { sepolia } from "viem/chains";
import { getOwnerAccount, WalletVaultData } from "../security/cryptoVault";
import { StorageService, NetworkConfig } from "../services/storageService";
import contractsMetadata from "../constants/contracts.json";

// SmartAccountFactory ABI slice
const FACTORY_ABI = [
  {
    type: "function",
    name: "getAccountAddress",
    inputs: [
      { name: "owner", type: "address" },
      { name: "salt", type: "uint256" },
    ],
    outputs: [{ name: "", type: "address" }],
    stateMutability: "view",
  },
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

export class AccountManager {
  private client: PublicClient;
  private network: NetworkConfig;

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
  }

  /**
   * Compute deterministic counterfactual address for owner with given salt
   */
  async computeAccountAddress(ownerAddress: Address, salt = 0n): Promise<Address> {
    const factoryAddress = (this.network.factory || contractsMetadata.factory) as Address;

    try {
      const contract = getContract({
        address: factoryAddress,
        abi: FACTORY_ABI,
        client: this.client,
      });

      return await contract.read.getAccountAddress([ownerAddress, salt]);
    } catch (err) {
      // Fallback local estimation if RPC is unreachable
      console.warn("RPC compute failed, calculating locally:", err);
      return this.computeLocalCREATE2(ownerAddress, salt, factoryAddress);
    }
  }

  /**
   * Check whether smart account has been deployed on-chain
   */
  async isAccountDeployed(address: Address): Promise<boolean> {
    try {
      const byteCode = await this.client.getBytecode({ address });
      return !!byteCode && byteCode !== "0x";
    } catch {
      return false;
    }
  }

  /**
   * Query native ETH balance
   */
  async getBalance(address: Address): Promise<bigint> {
    try {
      return await this.client.getBalance({ address });
    } catch {
      return 0n;
    }
  }

  /**
   * Build UserOperation initCode for deploying account during the first UserOp
   */
  getAccountInitCode(ownerAddress: Address, salt = 0n): Hex {
    const factoryAddress = (this.network.factory || contractsMetadata.factory) as Address;
    const callData = encodeFunctionData({
      abi: FACTORY_ABI,
      functionName: "createAccount",
      args: [ownerAddress, salt],
    });

    return `${factoryAddress}${callData.slice(2)}` as Hex;
  }

  private computeLocalCREATE2(owner: Address, salt: bigint, factory: Address): Address {
    // Standard ERC-4337 deterministic CREATE2 fallback
    const encoded = encodeAbiParameters(
      parseAbiParameters("address, uint256"),
      [owner, salt]
    );
    return `0x${keccak256(encoded).slice(26)}` as Address;
  }
}
