import { expect } from "chai";
import { ethers } from "hardhat";
import {
  SmartAccount,
  SmartAccountFactory,
  MockERC20,
  MockTarget,
} from "../../typechain-types";
import { SignerWithAddress } from "@nomicfoundation/hardhat-ethers/signers";
import { packGasLimits, packGasFees, signUserOp, PackedUserOperation } from "../helpers/userOp";

describe("SmartAccount", function () {
  let factory: SmartAccountFactory;
  let account: SmartAccount;
  let mockToken: MockERC20;
  let mockTarget: MockTarget;
  let owner: SignerWithAddress;
  let nonOwner: SignerWithAddress;
  let mockEntryPoint: SignerWithAddress;
  let recipient: SignerWithAddress;

  beforeEach(async function () {
    [owner, nonOwner, mockEntryPoint, recipient] = await ethers.getSigners();

    const Factory = await ethers.getContractFactory("SmartAccountFactory");
    factory = await Factory.deploy(mockEntryPoint.address);
    await factory.waitForDeployment();

    const tx = await factory.createAccount(owner.address, 100n);
    await tx.wait();
    const accountAddress = await factory.getAccountAddress(owner.address, 100n);
    account = await ethers.getContractAt("SmartAccount", accountAddress) as SmartAccount;

    const Token = await ethers.getContractFactory("MockERC20");
    mockToken = await Token.deploy("Kay Token", "KAY");
    await mockToken.waitForDeployment();

    const Target = await ethers.getContractFactory("MockTarget");
    mockTarget = await Target.deploy();
    await mockTarget.waitForDeployment();

    // Fund smart account with ETH and ERC-20
    await owner.sendTransaction({
      to: accountAddress,
      value: ethers.parseEther("5.0"),
    });
    await mockToken.transfer(accountAddress, ethers.parseUnits("1000", 18));
  });

  describe("Initialization & Ownership", function () {
    it("should initialize with the designated owner and EntryPoint", async function () {
      expect(await account.owner()).to.equal(owner.address);
      expect(await account.entryPoint()).to.equal(mockEntryPoint.address);
    });

    it("should reject re-initialization", async function () {
      await expect(account.initialize(nonOwner.address)).to.be.revertedWithCustomError(
        account,
        "InvalidInitialization"
      );
    });

    it("should allow owner to transfer ownership", async function () {
      await account.connect(owner).transferOwnership(nonOwner.address);
      expect(await account.owner()).to.equal(nonOwner.address);
    });

    it("should reject ownership transfer to zero address", async function () {
      await expect(account.connect(owner).transferOwnership(ethers.ZeroAddress)).to.be.revertedWithCustomError(
        account,
        "InvalidOwner"
      );
    });

    it("should reject unauthorized ownership transfer", async function () {
      await expect(account.connect(nonOwner).transferOwnership(nonOwner.address)).to.be.revertedWithCustomError(
        account,
        "OnlyOwner"
      );
    });
  });

  describe("Direct Execution", function () {
    it("should allow owner to execute an ETH transfer", async function () {
      const initialRecipientBal = await ethers.provider.getBalance(recipient.address);
      const sendAmount = ethers.parseEther("1.0");

      await account.connect(owner).execute(recipient.address, sendAmount, "0x");

      const finalRecipientBal = await ethers.provider.getBalance(recipient.address);
      expect(finalRecipientBal - initialRecipientBal).to.equal(sendAmount);
    });

    it("should allow owner to execute an ERC-20 transfer", async function () {
      const sendAmount = ethers.parseUnits("100", 18);
      const transferData = mockToken.interface.encodeFunctionData("transfer", [
        recipient.address,
        sendAmount,
      ]);

      await account.connect(owner).execute(await mockToken.getAddress(), 0n, transferData);

      const bal = await mockToken.balanceOf(recipient.address);
      expect(bal).to.equal(sendAmount);
    });

    it("should allow owner to execute a contract call that mutates target state", async function () {
      const callData = mockTarget.interface.encodeFunctionData("setValue", [42n]);
      await account.connect(owner).execute(await mockTarget.getAddress(), 0n, callData);

      expect(await mockTarget.value()).to.equal(42n);
    });

    it("should revert if execution target reverts", async function () {
      const callData = mockTarget.interface.encodeFunctionData("willRevert");
      await expect(
        account.connect(owner).execute(await mockTarget.getAddress(), 0n, callData)
      ).to.be.revertedWithCustomError(account, "ExecutionFailed");
    });

    it("should reject execution by non-owner and non-EntryPoint", async function () {
      await expect(
        account.connect(nonOwner).execute(recipient.address, ethers.parseEther("0.1"), "0x")
      ).to.be.revertedWithCustomError(account, "OnlyEntryPointOrOwner");
    });
  });

  describe("Batch Execution", function () {
    it("should execute multiple transactions in one atomic batch", async function () {
      const sendAmount = ethers.parseEther("0.5");
      const targetData1 = mockTarget.interface.encodeFunctionData("setValue", [100n]);
      const targetData2 = mockTarget.interface.encodeFunctionData("setMessage", ["Batch Test"]);

      const dests = [recipient.address, await mockTarget.getAddress(), await mockTarget.getAddress()];
      const values = [sendAmount, 0n, 0n];
      const funcs = ["0x", targetData1, targetData2];

      const initialBal = await ethers.provider.getBalance(recipient.address);
      await account.connect(owner).executeBatch(dests, values, funcs);

      const finalBal = await ethers.provider.getBalance(recipient.address);
      expect(finalBal - initialBal).to.equal(sendAmount);
      expect(await mockTarget.value()).to.equal(100n);
      expect(await mockTarget.message()).to.equal("Batch Test");
    });

    it("should revert entire batch atomically if one call fails", async function () {
      const validCall = mockTarget.interface.encodeFunctionData("setValue", [777n]);
      const invalidCall = mockTarget.interface.encodeFunctionData("willRevert");

      const dests = [await mockTarget.getAddress(), await mockTarget.getAddress()];
      const values = [0n, 0n];
      const funcs = [validCall, invalidCall];

      await expect(account.connect(owner).executeBatch(dests, values, funcs)).to.be.reverted;

      // State of target must NOT change due to atomic rollback
      expect(await mockTarget.value()).to.equal(0n);
    });

    it("should revert if array lengths do not match", async function () {
      const dests = [recipient.address];
      const values = [0n, 0n];
      const funcs = ["0x"];

      await expect(account.connect(owner).executeBatch(dests, values, funcs)).to.be.revertedWithCustomError(
        account,
        "ArrayLengthMismatch"
      );
    });
  });

  describe("Module Management", function () {
    let mockModule: SignerWithAddress;

    beforeEach(async function () {
      [, , , , mockModule] = await ethers.getSigners();
    });

    it("should enable and disable an authorization module", async function () {
      expect(await account.isModuleEnabled(mockModule.address)).to.be.false;

      await account.connect(owner).enableModule(mockModule.address);
      expect(await account.isModuleEnabled(mockModule.address)).to.be.true;

      await account.connect(owner).disableModule(mockModule.address);
      expect(await account.isModuleEnabled(mockModule.address)).to.be.false;
    });

    it("should allow enabled module to execute transactions on behalf of account", async function () {
      await account.connect(owner).enableModule(mockModule.address);

      const initialRecipientBal = await ethers.provider.getBalance(recipient.address);
      const sendAmount = ethers.parseEther("0.2");

      await account.connect(mockModule).executeFromModule(recipient.address, sendAmount, "0x");

      const finalRecipientBal = await ethers.provider.getBalance(recipient.address);
      expect(finalRecipientBal - initialRecipientBal).to.equal(sendAmount);
    });

    it("should reject executeFromModule if module is disabled", async function () {
      await expect(
        account.connect(mockModule).executeFromModule(recipient.address, ethers.parseEther("0.1"), "0x")
      ).to.be.revertedWithCustomError(account, "OnlyModule");
    });
  });

  describe("EIP-1271 & Signature Verification", function () {
    it("should validate valid owner signature via EIP-1271 isValidSignature", async function () {
      const message = "KayWallet Authentication Challenge";
      const messageHash = ethers.keccak256(ethers.toUtf8Bytes(message));
      const signature = await owner.signMessage(ethers.getBytes(messageHash));

      const magicValue = await account.isValidSignature(messageHash, signature);
      expect(magicValue).to.equal("0x1626ba7e");
    });

    it("should return invalid magic value for signature by unauthorized key", async function () {
      const message = "KayWallet Authentication Challenge";
      const messageHash = ethers.keccak256(ethers.toUtf8Bytes(message));
      const invalidSignature = await nonOwner.signMessage(ethers.getBytes(messageHash));

      const result = await account.isValidSignature(messageHash, invalidSignature);
      expect(result).to.equal("0xffffffff");
    });
  });

  describe("ERC-4337 UserOperation Validation", function () {
    it("should validate UserOp signed by owner", async function () {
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

      const signature = await signUserOp(userOp, mockEntryPoint.address, network.chainId, owner);
      userOp.signature = signature;

      // Hash to simulate EntryPoint call to validateUserOp
      const enc = ethers.AbiCoder.defaultAbiCoder().encode(
        [
          "address", "uint256", "bytes32", "bytes32", "bytes32", "uint256", "bytes32", "bytes32"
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
      );
      const innerHash = ethers.keccak256(enc);
      const userOpHash = ethers.keccak256(
        ethers.AbiCoder.defaultAbiCoder().encode(
          ["bytes32", "address", "uint256"],
          [innerHash, mockEntryPoint.address, network.chainId]
        )
      );

      // Caller must be mockEntryPoint
      const validationData = await account.connect(mockEntryPoint).validateUserOp.staticCall(
        userOp,
        userOpHash,
        0n
      );
      expect(validationData).to.equal(0n); // 0 indicates SIG_VALIDATION_SUCCESS
    });

    it("should return SIG_VALIDATION_FAILED (1) if UserOp signed by non-owner", async function () {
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

      const invalidSig = await signUserOp(userOp, mockEntryPoint.address, network.chainId, nonOwner);
      userOp.signature = invalidSig;

      const enc = ethers.AbiCoder.defaultAbiCoder().encode(
        [
          "address", "uint256", "bytes32", "bytes32", "bytes32", "uint256", "bytes32", "bytes32"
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
      expect(validationData).to.equal(1n); // 1 indicates SIG_VALIDATION_FAILED
    });
  });
});
