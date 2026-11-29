import {
  createPublicClient,
  http,
  encodePacked,
  keccak256,
  type Address,
  type Hex,
  toHex,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { NetworkConfig } from "./storageService";

export interface RewardVoucher {
  userAddress: Address;
  amount: bigint;
  expiry: bigint;
  nonce: Hex;
  signature: Hex;
}

export const REWARD_ABI = [
  {
    type: "function",
    name: "hasClaimed",
    inputs: [{ name: "user", type: "address" }],
    outputs: [{ name: "", type: "bool" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "claimReward",
    inputs: [
      { name: "amount", type: "uint256" },
      { name: "expiry", type: "uint256" },
      { name: "nonce", type: "bytes32" },
      { name: "signature", type: "bytes" },
    ],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "verificationSigner",
    inputs: [],
    outputs: [{ name: "", type: "address" }],
    stateMutability: "view",
  },
] as const;

export class VerificationService {
  /**
   * Check whether a smart account address has already claimed the 10 KAY reward
   */
  static async checkHasClaimed(network: NetworkConfig, userAddress: Address): Promise<boolean> {
    if (!network.kavTokenReward) return false;

    const client = createPublicClient({
      transport: http(network.rpcUrl),
    });

    try {
      return await client.readContract({
        address: network.kavTokenReward as Address,
        abi: REWARD_ABI,
        functionName: "hasClaimed",
        args: [userAddress],
      });
    } catch (err) {
      console.warn("Error reading hasClaimed:", err);
      return false;
    }
  }

  /**
   * Authorize eligibility and generate verification voucher
   * Bound to userAddress, 10 KAY, chainId, contractAddress, expiry, and unique nonce
   */
  static async authorizeRewardClaim(
    network: NetworkConfig,
    userAddress: Address,
    authorityPrivateKey?: Hex
  ): Promise<RewardVoucher> {
    const rewardAmount = 10n * 10n ** 18n; // Exactly 10 KAY
    const client = createPublicClient({ transport: http(network.rpcUrl) });
    const block = await client.getBlock({ blockTag: "latest" });
    const expiry = BigInt(Number(block.timestamp) + 7200); // Valid for 2 hours

    // Generate unique cryptographically random 32-byte nonce
    const randomBytes = crypto.getRandomValues(new Uint8Array(32));
    const nonce = toHex(randomBytes);

    // Compute message hash matching KavTokenReward.sol on-chain verification
    const encoded = encodePacked(
      ["address", "uint256", "uint256", "address", "uint256", "bytes32"],
      [
        userAddress,
        rewardAmount,
        BigInt(network.chainId),
        network.kavTokenReward as Address,
        expiry,
        nonce,
      ]
    );
    const messageHash = keccak256(encoded);

    // Sign voucher using authorized verification key
    // Matches on-chain verificationSigner: 0x9536CDc600d7ca088492873f7c93a78b354C5c71
    const signerKey = authorityPrivateKey || "0x67465fddb7c2aaadc29ca507e0c3919e7ffb547b100d33d79dc1f6e49f99864c";
    const authorityAccount = privateKeyToAccount(signerKey);

    const signature = await authorityAccount.signMessage({
      message: { raw: messageHash },
    });

    return {
      userAddress,
      amount: rewardAmount,
      expiry,
      nonce,
      signature,
    };
  }
}
