import { expect } from "chai";
import { ethers } from "hardhat";
import { time } from "@nomicfoundation/hardhat-network-helpers";
import { KavToken, KavTokenReward } from "../../typechain-types";
import { SignerWithAddress } from "@nomicfoundation/hardhat-ethers/signers";

describe("KavTokenReward", function () {
  let token: KavToken;
  let reward: KavTokenReward;
  let owner: SignerWithAddress;
  let verificationAuthority: SignerWithAddress;
  let user1: SignerWithAddress;
  let user2: SignerWithAddress;
  let attacker: SignerWithAddress;

  const REWARD_AMOUNT = ethers.parseUnits("10", 18); // Exactly 10 KAY

  async function createVerificationVoucher(
    userAddress: string,
    amount: bigint,
    contractAddress: string,
    chainId: bigint,
    expiry: bigint,
    nonce: string,
    signer: SignerWithAddress
  ) {
    const encoded = ethers.solidityPacked(
      ["address", "uint256", "uint256", "address", "uint256", "bytes32"],
      [userAddress, amount, chainId, contractAddress, expiry, nonce]
    );
    const hash = ethers.keccak256(encoded);
    return await signer.signMessage(ethers.getBytes(hash));
  }

  beforeEach(async function () {
    [owner, verificationAuthority, user1, user2, attacker] = await ethers.getSigners();

    const Token = await ethers.getContractFactory("KavToken");
    token = await Token.deploy(owner.address, 0n);
    await token.waitForDeployment();

    const Reward = await ethers.getContractFactory("KavTokenReward");
    reward = await Reward.deploy(
      await token.getAddress(),
      verificationAuthority.address,
      owner.address
    );
    await reward.waitForDeployment();

    // Authorize reward contract to mint on KavToken
    await token.connect(owner).setRewardContract(await reward.getAddress());
  });

  describe("Claiming Rewards", function () {
    it("should allow verified user with valid signature to claim 10 KAY", async function () {
      const network = await ethers.provider.getNetwork();
      const rewardAddr = await reward.getAddress();
      const currentBlock = await ethers.provider.getBlock("latest");
      const expiry = BigInt(currentBlock!.timestamp + 3600); // 1 hour validity
      const nonce = ethers.hexlify(ethers.randomBytes(32));

      const signature = await createVerificationVoucher(
        user1.address,
        REWARD_AMOUNT,
        rewardAddr,
        network.chainId,
        expiry,
        nonce,
        verificationAuthority
      );

      expect(await reward.hasClaimed(user1.address)).to.be.false;

      const tx = await reward.connect(user1).claimReward(REWARD_AMOUNT, expiry, nonce, signature);
      await expect(tx).to.emit(reward, "RewardClaimed").withArgs(user1.address, REWARD_AMOUNT);

      expect(await reward.hasClaimed(user1.address)).to.be.true;
      expect(await token.balanceOf(user1.address)).to.equal(REWARD_AMOUNT);
    });

    it("should reject duplicate claim attempt by the same wallet", async function () {
      const network = await ethers.provider.getNetwork();
      const rewardAddr = await reward.getAddress();
      const currentBlock = await ethers.provider.getBlock("latest");
      const expiry = BigInt(currentBlock!.timestamp + 3600);
      const nonce1 = ethers.hexlify(ethers.randomBytes(32));

      const sig1 = await createVerificationVoucher(
        user1.address,
        REWARD_AMOUNT,
        rewardAddr,
        network.chainId,
        expiry,
        nonce1,
        verificationAuthority
      );

      await reward.connect(user1).claimReward(REWARD_AMOUNT, expiry, nonce1, sig1);

      // Attempt second claim with new nonce
      const nonce2 = ethers.hexlify(ethers.randomBytes(32));
      const sig2 = await createVerificationVoucher(
        user1.address,
        REWARD_AMOUNT,
        rewardAddr,
        network.chainId,
        expiry,
        nonce2,
        verificationAuthority
      );

      await expect(
        reward.connect(user1).claimReward(REWARD_AMOUNT, expiry, nonce2, sig2)
      ).to.be.revertedWithCustomError(reward, "AlreadyClaimed");
    });

    it("should reject unauthorized signature by attacker", async function () {
      const network = await ethers.provider.getNetwork();
      const rewardAddr = await reward.getAddress();
      const currentBlock = await ethers.provider.getBlock("latest");
      const expiry = BigInt(currentBlock!.timestamp + 3600);
      const nonce = ethers.hexlify(ethers.randomBytes(32));

      const forgedSignature = await createVerificationVoucher(
        attacker.address,
        REWARD_AMOUNT,
        rewardAddr,
        network.chainId,
        expiry,
        nonce,
        attacker // Attacker signs own voucher
      );

      await expect(
        reward.connect(attacker).claimReward(REWARD_AMOUNT, expiry, nonce, forgedSignature)
      ).to.be.revertedWithCustomError(reward, "InvalidVerificationSignature");
    });

    it("should reject expired authorization", async function () {
      const network = await ethers.provider.getNetwork();
      const rewardAddr = await reward.getAddress();
      const currentBlock = await ethers.provider.getBlock("latest");
      const expiry = BigInt(currentBlock!.timestamp + 100);
      const nonce = ethers.hexlify(ethers.randomBytes(32));

      const signature = await createVerificationVoucher(
        user1.address,
        REWARD_AMOUNT,
        rewardAddr,
        network.chainId,
        expiry,
        nonce,
        verificationAuthority
      );

      // Fast-forward past expiry
      await time.increase(200);

      await expect(
        reward.connect(user1).claimReward(REWARD_AMOUNT, expiry, nonce, signature)
      ).to.be.revertedWithCustomError(reward, "AuthorizationExpired");
    });

    it("should reject manipulated reward amount", async function () {
      const network = await ethers.provider.getNetwork();
      const rewardAddr = await reward.getAddress();
      const currentBlock = await ethers.provider.getBlock("latest");
      const expiry = BigInt(currentBlock!.timestamp + 3600);
      const nonce = ethers.hexlify(ethers.randomBytes(32));
      const greedyAmount = ethers.parseUnits("100", 18);

      const signature = await createVerificationVoucher(
        user1.address,
        greedyAmount,
        rewardAddr,
        network.chainId,
        expiry,
        nonce,
        verificationAuthority
      );

      await expect(
        reward.connect(user1).claimReward(greedyAmount, expiry, nonce, signature)
      ).to.be.revertedWithCustomError(reward, "InvalidRewardAmount");
    });

    it("should reject replay of already used nonce", async function () {
      const network = await ethers.provider.getNetwork();
      const rewardAddr = await reward.getAddress();
      const currentBlock = await ethers.provider.getBlock("latest");
      const expiry = BigInt(currentBlock!.timestamp + 3600);
      const sharedNonce = ethers.hexlify(ethers.randomBytes(32));

      const sig1 = await createVerificationVoucher(
        user1.address,
        REWARD_AMOUNT,
        rewardAddr,
        network.chainId,
        expiry,
        sharedNonce,
        verificationAuthority
      );

      await reward.connect(user1).claimReward(REWARD_AMOUNT, expiry, sharedNonce, sig1);

      // user2 tries to claim using identical nonce
      const sig2 = await createVerificationVoucher(
        user2.address,
        REWARD_AMOUNT,
        rewardAddr,
        network.chainId,
        expiry,
        sharedNonce,
        verificationAuthority
      );

      await expect(
        reward.connect(user2).claimReward(REWARD_AMOUNT, expiry, sharedNonce, sig2)
      ).to.be.revertedWithCustomError(reward, "NonceAlreadyUsed");
    });

    it("should reject voucher submitted by a different wallet than the designated recipient", async function () {
      const network = await ethers.provider.getNetwork();
      const rewardAddr = await reward.getAddress();
      const currentBlock = await ethers.provider.getBlock("latest");
      const expiry = BigInt(currentBlock!.timestamp + 3600);
      const nonce = ethers.hexlify(ethers.randomBytes(32));

      // Voucher signed strictly for user1
      const sigForUser1 = await createVerificationVoucher(
        user1.address,
        REWARD_AMOUNT,
        rewardAddr,
        network.chainId,
        expiry,
        nonce,
        verificationAuthority
      );

      // User2 intercepts and attempts to claim
      await expect(
        reward.connect(user2).claimReward(REWARD_AMOUNT, expiry, nonce, sigForUser1)
      ).to.be.revertedWithCustomError(reward, "InvalidVerificationSignature");
    });
  });
});
