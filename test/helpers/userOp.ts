import { ethers } from "hardhat";
import { BigNumberish, BytesLike } from "ethers";

export interface PackedUserOperation {
  sender: string;
  nonce: BigNumberish;
  initCode: BytesLike;
  callData: BytesLike;
  accountGasLimits: BytesLike;
  preVerificationGas: BigNumberish;
  gasFees: BytesLike;
  paymasterAndData: BytesLike;
  signature: BytesLike;
}

export function packGasLimits(verificationGasLimit: BigNumberish, callGasLimit: BigNumberish): string {
  return ethers.concat([
    ethers.zeroPadValue(ethers.toBeHex(verificationGasLimit), 16),
    ethers.zeroPadValue(ethers.toBeHex(callGasLimit), 16),
  ]);
}

export function packPaymasterData(
  paymaster: string,
  paymasterVerificationGasLimit: BigNumberish,
  postOpGasLimit: BigNumberish,
  paymasterData: BytesLike = "0x"
): string {
  return ethers.concat([
    paymaster,
    ethers.zeroPadValue(ethers.toBeHex(paymasterVerificationGasLimit), 16),
    ethers.zeroPadValue(ethers.toBeHex(postOpGasLimit), 16),
    paymasterData,
  ]);
}

export function packGasFees(maxPriorityFeePerGas: BigNumberish, maxFeePerGas: BigNumberish): string {
  return ethers.concat([
    ethers.zeroPadValue(ethers.toBeHex(maxPriorityFeePerGas), 16),
    ethers.zeroPadValue(ethers.toBeHex(maxFeePerGas), 16),
  ]);
}

export async function signUserOp(
  userOp: PackedUserOperation,
  entryPointAddress: string,
  chainId: bigint,
  signer: ethers.Signer
): Promise<string> {
  // EntryPoint v0.7 userOpHash calculation
  const packedUserOpHash = ethers.keccak256(
    ethers.AbiCoder.defaultAbiCoder().encode(
      [
        "address",
        "uint256",
        "bytes32",
        "bytes32",
        "bytes32",
        "uint256",
        "bytes32",
        "bytes32",
      ],
      [
        userOp.sender,
        userOp.nonce,
        ethers.keccak256(userOp.initCode),
        ethers.keccak256(userOp.callData),
        userOp.accountGasLimits,
        userOp.preVerificationGas,
        userOp.gasFees,
        ethers.keccak256(userOp.paymasterAndData),
      ]
    )
  );

  const enc = ethers.AbiCoder.defaultAbiCoder().encode(
    ["bytes32", "address", "uint256"],
    [packedUserOpHash, entryPointAddress, chainId]
  );
  const userOpHash = ethers.keccak256(enc);

  // Sign with Ethereum Signed Message prefix (as per SmartAccount._validateSignature)
  return await signer.signMessage(ethers.getBytes(userOpHash));
}
