import { expect } from "chai";
import { ethers } from "hardhat";
import { time } from "@nomicfoundation/hardhat-network-helpers";
import {
  SmartAccount,
  SmartAccountFactory,
  SpendingLimitModule,
  MockERC20,
} from "../../typechain-types";
import { SignerWithAddress } from "@nomicfoundation/hardhat-ethers/signers";

describe("SpendingLimitModule", function () {
  let factory: SmartAccountFactory;
  let account: SmartAccount;
  let spendingModule: SpendingLimitModule;
  let mockToken: MockERC20;
  let owner: SignerWithAddress;
  let mockEntryPoint: SignerWithAddress;
  let recipient: SignerWithAddress;

  beforeEach(async function () {
    [owner, mockEntryPoint, recipient] = await ethers.getSigners();

    const Factory = await ethers.getContractFactory("SmartAccountFactory");
    factory = await Factory.deploy(mockEntryPoint.address);
    await factory.waitForDeployment();

    const tx = await factory.createAccount(owner.address, 200n);
    await tx.wait();
    const accountAddress = await factory.getAccountAddress(owner.address, 200n);
    account = await ethers.getContractAt("SmartAccount", accountAddress) as SmartAccount;

    const SpendingModule = await ethers.getContractFactory("SpendingLimitModule");
    spendingModule = await SpendingModule.deploy();
    await spendingModule.waitForDeployment();

    const Token = await ethers.getContractFactory("MockERC20");
    mockToken = await Token.deploy("USD Coin", "USDC");
    await mockToken.waitForDeployment();

    // Fund account
    await owner.sendTransaction({
      to: accountAddress,
      value: ethers.parseEther("10.0"),
    });
    await mockToken.transfer(accountAddress, ethers.parseUnits("5000", 18));

    // Register module in SmartAccount
    await account.connect(owner).setSpendingLimitModule(await spendingModule.getAddress());
  });

  it("should configure spending limit for native ETH", async function () {
    const singleLimit = ethers.parseEther("1.0");
    const dailyLimit = ethers.parseEther("3.0");

    // Account sets spending limit by calling module directly through execute
    const setLimitData = spendingModule.interface.encodeFunctionData("setSpendingLimit", [
      ethers.ZeroAddress,
      singleLimit,
      dailyLimit,
    ]);

    await account.connect(owner).execute(await spendingModule.getAddress(), 0n, setLimitData);

    const limitInfo = await spendingModule.getSpendingLimit(
      await account.getAddress(),
      ethers.ZeroAddress
    );
    expect(limitInfo.singleTxLimit).to.equal(singleLimit);
    expect(limitInfo.dailyLimit).to.equal(dailyLimit);
    expect(limitInfo.isConfigured).to.be.true;
  });

  it("should allow transfers within limits", async function () {
    const singleLimit = ethers.parseEther("1.0");
    const dailyLimit = ethers.parseEther("3.0");

    const setLimitData = spendingModule.interface.encodeFunctionData("setSpendingLimit", [
      ethers.ZeroAddress,
      singleLimit,
      dailyLimit,
    ]);
    await account.connect(owner).execute(await spendingModule.getAddress(), 0n, setLimitData);

    // Transfer 0.8 ETH (below 1.0 limit)
    await account.connect(owner).execute(recipient.address, ethers.parseEther("0.8"), "0x");

    const limitInfo = await spendingModule.getSpendingLimit(
      await account.getAddress(),
      ethers.ZeroAddress
    );
    expect(limitInfo.spentToday).to.equal(ethers.parseEther("0.8"));
  });

  it("should block transfer exceeding single transaction limit", async function () {
    const singleLimit = ethers.parseEther("1.0");
    const dailyLimit = ethers.parseEther("3.0");

    const setLimitData = spendingModule.interface.encodeFunctionData("setSpendingLimit", [
      ethers.ZeroAddress,
      singleLimit,
      dailyLimit,
    ]);
    await account.connect(owner).execute(await spendingModule.getAddress(), 0n, setLimitData);

    // Attempt transfer of 1.5 ETH (exceeds 1.0 single limit)
    await expect(
      account.connect(owner).execute(recipient.address, ethers.parseEther("1.5"), "0x")
    ).to.be.revertedWithCustomError(spendingModule, "SingleTxLimitExceeded");
  });

  it("should block transfer exceeding cumulative daily limit", async function () {
    const singleLimit = ethers.parseEther("1.0");
    const dailyLimit = ethers.parseEther("2.0");

    const setLimitData = spendingModule.interface.encodeFunctionData("setSpendingLimit", [
      ethers.ZeroAddress,
      singleLimit,
      dailyLimit,
    ]);
    await account.connect(owner).execute(await spendingModule.getAddress(), 0n, setLimitData);

    // Tx 1: 0.9 ETH (accumulated: 0.9)
    await account.connect(owner).execute(recipient.address, ethers.parseEther("0.9"), "0x");
    // Tx 2: 0.9 ETH (accumulated: 1.8)
    await account.connect(owner).execute(recipient.address, ethers.parseEther("0.9"), "0x");

    // Tx 3: 0.5 ETH (would be 2.3 ETH > 2.0 daily limit)
    await expect(
      account.connect(owner).execute(recipient.address, ethers.parseEther("0.5"), "0x")
    ).to.be.revertedWithCustomError(spendingModule, "DailyLimitExceeded");
  });

  it("should reset daily spending after 24 hours", async function () {
    const singleLimit = ethers.parseEther("1.0");
    const dailyLimit = ethers.parseEther("2.0");

    const setLimitData = spendingModule.interface.encodeFunctionData("setSpendingLimit", [
      ethers.ZeroAddress,
      singleLimit,
      dailyLimit,
    ]);
    await account.connect(owner).execute(await spendingModule.getAddress(), 0n, setLimitData);

    // Spend 1.0 ETH
    await account.connect(owner).execute(recipient.address, ethers.parseEther("1.0"), "0x");

    // Fast-forward time by 25 hours (90,000 seconds)
    await time.increase(90000);

    // After reset, 1.0 ETH can be spent again
    await account.connect(owner).execute(recipient.address, ethers.parseEther("1.0"), "0x");

    const limitInfo = await spendingModule.getSpendingLimit(
      await account.getAddress(),
      ethers.ZeroAddress
    );
    expect(limitInfo.spentToday).to.equal(ethers.parseEther("1.0"));
  });

  it("should enforce spending limit for ERC-20 token transfers", async function () {
    const tokenAddr = await mockToken.getAddress();
    const singleLimit = ethers.parseUnits("200", 18);
    const dailyLimit = ethers.parseUnits("500", 18);

    const setLimitData = spendingModule.interface.encodeFunctionData("setSpendingLimit", [
      tokenAddr,
      singleLimit,
      dailyLimit,
    ]);
    await account.connect(owner).execute(await spendingModule.getAddress(), 0n, setLimitData);

    // Transfer within limit (150 tokens)
    const validTransfer = mockToken.interface.encodeFunctionData("transfer", [
      recipient.address,
      ethers.parseUnits("150", 18),
    ]);
    await account.connect(owner).execute(tokenAddr, 0n, validTransfer);

    // Transfer exceeding single limit (300 tokens)
    const invalidTransfer = mockToken.interface.encodeFunctionData("transfer", [
      recipient.address,
      ethers.parseUnits("300", 18),
    ]);
    await expect(
      account.connect(owner).execute(tokenAddr, 0n, invalidTransfer)
    ).to.be.revertedWithCustomError(spendingModule, "SingleTxLimitExceeded");
  });
});
