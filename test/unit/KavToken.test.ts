import { expect } from "chai";
import { ethers } from "hardhat";
import { KavToken } from "../../typechain-types";
import { SignerWithAddress } from "@nomicfoundation/hardhat-ethers/signers";

describe("KavToken", function () {
  let token: KavToken;
  let owner: SignerWithAddress;
  let rewardContract: SignerWithAddress;
  let user1: SignerWithAddress;
  let user2: SignerWithAddress;
  let attacker: SignerWithAddress;

  const INITIAL_SUPPLY = ethers.parseUnits("1000000", 18); // 1,000,000 KAY

  beforeEach(async function () {
    [owner, rewardContract, user1, user2, attacker] = await ethers.getSigners();

    const KavTokenFactory = await ethers.getContractFactory("KavToken");
    token = await KavTokenFactory.deploy(owner.address, INITIAL_SUPPLY);
    await token.waitForDeployment();
  });

  describe("Deployment & Metadata", function () {
    it("should deploy with correct name, symbol, and decimals", async function () {
      expect(await token.name()).to.equal("KavToken");
      expect(await token.symbol()).to.equal("KAY");
      expect(await token.decimals()).to.equal(18n);
    });

    it("should mint initial supply to owner", async function () {
      expect(await token.balanceOf(owner.address)).to.equal(INITIAL_SUPPLY);
      expect(await token.totalSupply()).to.equal(INITIAL_SUPPLY);
    });

    it("should set the deployer as owner", async function () {
      expect(await token.owner()).to.equal(owner.address);
    });
  });

  describe("ERC-20 Standard Functions", function () {
    it("should execute transfer between accounts", async function () {
      const sendAmount = ethers.parseUnits("500", 18);
      await token.connect(owner).transfer(user1.address, sendAmount);

      expect(await token.balanceOf(user1.address)).to.equal(sendAmount);
      expect(await token.balanceOf(owner.address)).to.equal(INITIAL_SUPPLY - sendAmount);
    });

    it("should revert if transfer exceeds balance", async function () {
      const excessAmount = ethers.parseUnits("100", 18);
      await expect(
        token.connect(user1).transfer(user2.address, excessAmount)
      ).to.be.revertedWithCustomError(token, "ERC20InsufficientBalance");
    });

    it("should support approve, allowance, and transferFrom", async function () {
      const approveAmount = ethers.parseUnits("250", 18);
      await token.connect(owner).approve(user1.address, approveAmount);

      expect(await token.allowance(owner.address, user1.address)).to.equal(approveAmount);

      await token.connect(user1).transferFrom(owner.address, user2.address, approveAmount);
      expect(await token.balanceOf(user2.address)).to.equal(approveAmount);
      expect(await token.allowance(owner.address, user1.address)).to.equal(0n);
    });
  });

  describe("Controlled Minting & Access Control", function () {
    it("should allow owner to set reward contract", async function () {
      await token.connect(owner).setRewardContract(rewardContract.address);
      expect(await token.rewardContract()).to.equal(rewardContract.address);
    });

    it("should reject setting reward contract by non-owner", async function () {
      await expect(
        token.connect(attacker).setRewardContract(attacker.address)
      ).to.be.revertedWithCustomError(token, "OwnableUnauthorizedAccount");
    });

    it("should allow owner to mint tokens", async function () {
      const mintAmount = ethers.parseUnits("1000", 18);
      await token.connect(owner).mint(user1.address, mintAmount);
      expect(await token.balanceOf(user1.address)).to.equal(mintAmount);
    });

    it("should allow authorized reward contract to mint tokens", async function () {
      await token.connect(owner).setRewardContract(rewardContract.address);

      const rewardAmount = ethers.parseUnits("10", 18); // 10 KAY reward
      await token.connect(rewardContract).mint(user1.address, rewardAmount);
      expect(await token.balanceOf(user1.address)).to.equal(rewardAmount);
    });

    it("should reject unauthorized minting attempts by arbitrary users", async function () {
      const exploitAmount = ethers.parseUnits("1000000", 18);
      await expect(
        token.connect(attacker).mint(attacker.address, exploitAmount)
      ).to.be.revertedWithCustomError(token, "UnauthorizedMinter");
    });

    it("should reject minting to zero address", async function () {
      await expect(
        token.connect(owner).mint(ethers.ZeroAddress, ethers.parseUnits("10", 18))
      ).to.be.revertedWithCustomError(token, "InvalidAddress");
    });

    it("should reject minting 0 tokens", async function () {
      await expect(
        token.connect(owner).mint(user1.address, 0n)
      ).to.be.revertedWithCustomError(token, "ZeroAmount");
    });
  });
});
