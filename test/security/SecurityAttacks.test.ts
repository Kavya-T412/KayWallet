import { expect } from "chai";
import { ethers } from "hardhat";
import {
  SmartAccount,
  SmartAccountFactory,
  ReentrancyAttacker,
} from "../../typechain-types";
import { SignerWithAddress } from "@nomicfoundation/hardhat-ethers/signers";
import { packGasLimits, packGasFees, signUserOp, PackedUserOperation } from "../helpers/userOp";

describe("Security & Attack Vectors", function () {
  let factory: SmartAccountFactory;
  let account: SmartAccount;
  let owner: SignerWithAddress;
  let attacker: SignerWithAddress;
  let mockEntryPoint: SignerWithAddress;
  let victimRecipient: SignerWithAddress;

  beforeEach(async function () {
    [owner, attacker, mockEntryPoint, victimRecipient] = await ethers.getSigners();

    const Factory = await ethers.getContractFactory("SmartAccountFactory");
    factory = await Factory.deploy(mockEntryPoint.address);
    await factory.waitForDeployment();

    const tx = await factory.createAccount(owner.address, 500n);
    await tx.wait();
    const accountAddress = await factory.getAccountAddress(owner.address, 500n);
    account = await ethers.getContractAt("SmartAccount", accountAddress) as SmartAccount;

    // Fund account
    await owner.sendTransaction({
      to: accountAddress,
      value: ethers.parseEther("5.0"),
    });
  });

  describe("Access Control & Authorization Attacks", function () {
    it("should prevent arbitrary attacker from executing transactions", async function () {
      await expect(
        account.connect(attacker).execute(attacker.address, ethers.parseEther("1.0"), "0x")
      ).to.be.revertedWithCustomError(account, "OnlyEntryPointOrOwner");
    });

    it("should prevent arbitrary attacker from enabling malicious modules", async function () {
      await expect(
        account.connect(attacker).enableModule(attacker.address)
      ).to.be.revertedWithCustomError(account, "OnlyOwner");
    });

    it("should prevent arbitrary attacker from hijacking ownership", async function () {
      await expect(
        account.connect(attacker).transferOwnership(attacker.address)
      ).to.be.revertedWithCustomError(account, "OnlyOwner");
    });

    it("should prevent execution to zero address target", async function () {
      await expect(
        account.connect(owner).execute(ethers.ZeroAddress, ethers.parseEther("0.1"), "0x")
      ).to.be.revertedWithCustomError(account, "TargetZeroAddress");
    });
  });

  describe("Replay Protection & UserOperation Validation Attacks", function () {
    it("should reject forged or corrupted UserOp signatures", async function () {
      const network = await ethers.provider.getNetwork();
      const accountAddress = await account.getAddress();

      const userOp: PackedUserOperation = {
        sender: accountAddress,
        nonce: 0n,
        initCode: "0x",
        callData: "0x",
        accountGasLimits: packGasLimits(100000n, 100000n),
        preVerificationGas: 50000n,
        gasFees: packGasFees(ethers.parseUnits("1", "gwei"), ethers.parseUnits("2", "gwei")),
        paymasterAndData: "0x",
        signature: "0x",
      };

      // Attacker signs userOp
      const forgedSignature = await signUserOp(userOp, mockEntryPoint.address, network.chainId, attacker);
      userOp.signature = forgedSignature;

      const enc = ethers.AbiCoder.defaultAbiCoder().encode(
        ["address", "uint256", "bytes32", "bytes32", "bytes32", "uint256", "bytes32", "bytes32"],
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
      );
      const innerHash = ethers.keccak256(enc);
      const userOpHash = ethers.keccak256(
        ethers.AbiCoder.defaultAbiCoder().encode(
          ["bytes32", "address", "uint256"],
          [innerHash, mockEntryPoint.address, network.chainId]
        )
      );

      const validationData = await account.connect(mockEntryPoint).validateUserOp.staticCall(
        userOp,
        userOpHash,
        0n
      );
      expect(validationData).to.equal(1n); // SIG_VALIDATION_FAILED
    });

    it("should reject UserOp with modified nonce when checking signed hash", async function () {
      const network = await ethers.provider.getNetwork();
      const accountAddress = await account.getAddress();

      const originalUserOp: PackedUserOperation = {
        sender: accountAddress,
        nonce: 0n,
        initCode: "0x",
        callData: "0x",
        accountGasLimits: packGasLimits(100000n, 100000n),
        preVerificationGas: 50000n,
        gasFees: packGasFees(ethers.parseUnits("1", "gwei"), ethers.parseUnits("2", "gwei")),
        paymasterAndData: "0x",
        signature: "0x",
      };

      const validSig = await signUserOp(originalUserOp, mockEntryPoint.address, network.chainId, owner);

      // Attacker tries to replay valid signature with tampered nonce = 1n
      const tamperedUserOp: PackedUserOperation = {
        ...originalUserOp,
        nonce: 1n,
        signature: validSig,
      };

      const enc = ethers.AbiCoder.defaultAbiCoder().encode(
        ["address", "uint256", "bytes32", "bytes32", "bytes32", "uint256", "bytes32", "bytes32"],
        [
          tamperedUserOp.sender,
          tamperedUserOp.nonce,
          ethers.keccak256(tamperedUserOp.initCode),
          ethers.keccak256(tamperedUserOp.callData),
          tamperedUserOp.accountGasLimits,
          tamperedUserOp.preVerificationGas,
          tamperedUserOp.gasFees,
          ethers.keccak256(tamperedUserOp.paymasterAndData),
        ]
      );
      const innerHash = ethers.keccak256(enc);
      const userOpHash = ethers.keccak256(
        ethers.AbiCoder.defaultAbiCoder().encode(
          ["bytes32", "address", "uint256"],
          [innerHash, mockEntryPoint.address, network.chainId]
        )
      );

      const validationData = await account.connect(mockEntryPoint).validateUserOp.staticCall(
        tamperedUserOp,
        userOpHash,
        0n
      );
      expect(validationData).to.equal(1n); // Replayed signature fails validation on changed hash
    });
  });

  describe("Reentrancy Attacks", function () {
    it("should prevent reentrant calls into SmartAccount.execute", async function () {
      const accountAddress = await account.getAddress();
      const AttackerContract = await ethers.getContractFactory("ReentrancyAttacker");
      const reentrancyAttacker = await AttackerContract.deploy(accountAddress);
      await reentrancyAttacker.waitForDeployment();

      // Owner executes call sending ETH to attacker contract which attempts reentrancy
      const sendTx = account.connect(owner).execute(
        await reentrancyAttacker.getAddress(),
        ethers.parseEther("0.1"),
        "0x"
      );

      // Reentrancy is blocked by nonReentrant / execution revert
      await expect(sendTx).to.be.reverted;
    });
  });
});
