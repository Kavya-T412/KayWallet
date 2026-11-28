import { expect } from "chai";
import { ethers } from "hardhat";
import { SmartAccountFactory, SmartAccount } from "../../typechain-types";
import { SignerWithAddress } from "@nomicfoundation/hardhat-ethers/signers";

describe("SmartAccountFactory", function () {
  let factory: SmartAccountFactory;
  let owner: SignerWithAddress;
  let user1: SignerWithAddress;
  let mockEntryPoint: SignerWithAddress;

  beforeEach(async function () {
    [owner, user1, mockEntryPoint] = await ethers.getSigners();

    const Factory = await ethers.getContractFactory("SmartAccountFactory");
    factory = await Factory.deploy(mockEntryPoint.address);
    await factory.waitForDeployment();
  });

  it("should deploy with a valid account implementation", async function () {
    const impl = await factory.accountImplementation();
    expect(impl).to.not.equal(ethers.ZeroAddress);
  });

  it("should compute deterministic counterfactual address matching deployment", async function () {
    const salt = 12345n;
    const computedAddr = await factory.getAccountAddress(owner.address, salt);
    expect(computedAddr).to.not.equal(ethers.ZeroAddress);

    // Initial code at counterfactual address is empty
    const codeBefore = await ethers.provider.getCode(computedAddr);
    expect(codeBefore).to.equal("0x");

    // Deploy account
    const tx = await factory.createAccount(owner.address, salt);
    await tx.wait();

    // Verify code exists at computed address
    const codeAfter = await ethers.provider.getCode(computedAddr);
    expect(codeAfter).to.not.equal("0x");

    const account = await ethers.getContractAt("SmartAccount", computedAddr) as SmartAccount;
    expect(await account.owner()).to.equal(owner.address);
    expect(await account.entryPoint()).to.equal(mockEntryPoint.address);
  });

  it("should be idempotent: calling createAccount twice returns existing address without reverting", async function () {
    const salt = 999n;
    const computedAddr = await factory.getAccountAddress(owner.address, salt);

    await factory.createAccount(owner.address, salt);
    const tx2 = await factory.createAccount(owner.address, salt);
    const receipt = await tx2.wait();
    expect(receipt?.status).to.equal(1);

    const code = await ethers.provider.getCode(computedAddr);
    expect(code).to.not.equal("0x");
  });

  it("should support multiple smart accounts per owner using distinct salts", async function () {
    const addr1 = await factory.getAccountAddress(owner.address, 1n);
    const addr2 = await factory.getAccountAddress(owner.address, 2n);
    expect(addr1).to.not.equal(addr2);

    await factory.createAccount(owner.address, 1n);
    await factory.createAccount(owner.address, 2n);

    const acc1 = await ethers.getContractAt("SmartAccount", addr1) as SmartAccount;
    const acc2 = await ethers.getContractAt("SmartAccount", addr2) as SmartAccount;

    expect(await acc1.owner()).to.equal(owner.address);
    expect(await acc2.owner()).to.equal(owner.address);
  });

  it("should revert if owner address is zero", async function () {
    await expect(factory.createAccount(ethers.ZeroAddress, 1n)).to.be.revertedWithCustomError(
      factory,
      "InvalidOwner"
    );
  });
});
