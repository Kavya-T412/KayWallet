import { expect } from "chai";
import { ethers } from "hardhat";
import { time } from "@nomicfoundation/hardhat-network-helpers";
import {
  SmartAccount,
  SmartAccountFactory,
  RecoveryModule,
} from "../../typechain-types";
import { SignerWithAddress } from "@nomicfoundation/hardhat-ethers/signers";

describe("RecoveryModule", function () {
  let factory: SmartAccountFactory;
  let account: SmartAccount;
  let recoveryModule: RecoveryModule;
  let owner: SignerWithAddress;
  let guardian1: SignerWithAddress;
  let guardian2: SignerWithAddress;
  let guardian3: SignerWithAddress;
  let attacker: SignerWithAddress;
  let newOwner: SignerWithAddress;
  let mockEntryPoint: SignerWithAddress;

  const RECOVERY_DELAY = 86400 * 2; // 2 days in seconds

  beforeEach(async function () {
    [
      owner,
      guardian1,
      guardian2,
      guardian3,
      attacker,
      newOwner,
      mockEntryPoint,
    ] = await ethers.getSigners();

    const Factory = await ethers.getContractFactory("SmartAccountFactory");
    factory = await Factory.deploy(mockEntryPoint.address);
    await factory.waitForDeployment();

    const tx = await factory.createAccount(owner.address, 300n);
    await tx.wait();
    const accountAddress = await factory.getAccountAddress(owner.address, 300n);
    account = await ethers.getContractAt("SmartAccount", accountAddress) as SmartAccount;

    const Recovery = await ethers.getContractFactory("RecoveryModule");
    recoveryModule = await Recovery.deploy();
    await recoveryModule.waitForDeployment();

    // Enable recovery module in SmartAccount
    await account.connect(owner).enableModule(await recoveryModule.getAddress());

    // Configure 2-of-3 guardians with 2-day delay
    const setupData = recoveryModule.interface.encodeFunctionData("setupGuardians", [
      [guardian1.address, guardian2.address, guardian3.address],
      2n,
      BigInt(RECOVERY_DELAY),
    ]);
    await account.connect(owner).execute(await recoveryModule.getAddress(), 0n, setupData);
  });

  it("should configure guardians, threshold, and delay correctly", async function () {
    const config = await recoveryModule.getGuardianConfig(await account.getAddress());
    expect(config.guardians.length).to.equal(3);
    expect(config.threshold).to.equal(2n);
    expect(config.recoveryDelay).to.equal(BigInt(RECOVERY_DELAY));
  });

  it("should allow guardian to propose recovery and second guardian to approve", async function () {
    const accountAddr = await account.getAddress();

    // Guardian 1 proposes recovery
    await recoveryModule.connect(guardian1).proposeRecovery(accountAddr, newOwner.address);

    let proposal = await recoveryModule.getPendingProposal(accountAddr);
    expect(proposal.proposedOwner).to.equal(newOwner.address);
    expect(proposal.approvalCount).to.equal(1n);
    expect(proposal.executed).to.be.false;
    expect(proposal.executable).to.be.false;

    // Guardian 2 approves recovery
    await recoveryModule.connect(guardian2).approveRecovery(accountAddr, newOwner.address);

    proposal = await recoveryModule.getPendingProposal(accountAddr);
    expect(proposal.approvalCount).to.equal(2n);
    // Still not executable because timelock delay has not passed
    expect(proposal.executable).to.be.false;
  });

  it("should reject recovery execution before timelock security delay expires", async function () {
    const accountAddr = await account.getAddress();

    await recoveryModule.connect(guardian1).proposeRecovery(accountAddr, newOwner.address);
    await recoveryModule.connect(guardian2).approveRecovery(accountAddr, newOwner.address);

    // Attempt execution immediately (delay not elapsed)
    await expect(
      recoveryModule.executeRecovery(accountAddr)
    ).to.be.revertedWithCustomError(recoveryModule, "RecoveryDelayNotMet");
  });

  it("should successfully execute recovery after threshold approvals and timelock delay", async function () {
    const accountAddr = await account.getAddress();

    await recoveryModule.connect(guardian1).proposeRecovery(accountAddr, newOwner.address);
    await recoveryModule.connect(guardian2).approveRecovery(accountAddr, newOwner.address);

    // Fast forward past the 2-day security delay
    await time.increase(RECOVERY_DELAY + 10);

    const proposal = await recoveryModule.getPendingProposal(accountAddr);
    expect(proposal.executable).to.be.true;

    // Anyone can trigger execution once conditions are met
    await recoveryModule.executeRecovery(accountAddr);

    // Ownership transferred to newOwner
    expect(await account.owner()).to.equal(newOwner.address);

    const finalProposal = await recoveryModule.getPendingProposal(accountAddr);
    expect(finalProposal.executed).to.be.true;
  });

  it("should allow legitimate owner to cancel an unauthorized recovery during timelock delay", async function () {
    const accountAddr = await account.getAddress();

    // Compromised guardians propose malicious recovery
    await recoveryModule.connect(guardian1).proposeRecovery(accountAddr, attacker.address);
    await recoveryModule.connect(guardian2).approveRecovery(accountAddr, attacker.address);

    // Legitimate owner notices and cancels recovery before delay expires
    await recoveryModule.connect(owner).cancelRecovery(accountAddr);

    // Verify proposal is cleared
    const proposal = await recoveryModule.getPendingProposal(accountAddr);
    expect(proposal.proposedOwner).to.equal(ethers.ZeroAddress);

    // Even if time elapses, execution fails
    await time.increase(RECOVERY_DELAY + 10);
    await expect(
      recoveryModule.executeRecovery(accountAddr)
    ).to.be.revertedWithCustomError(recoveryModule, "NoPendingRecovery");

    // Owner remains unchanged
    expect(await account.owner()).to.equal(owner.address);
  });

  it("should reject recovery proposal by non-guardian", async function () {
    const accountAddr = await account.getAddress();
    await expect(
      recoveryModule.connect(attacker).proposeRecovery(accountAddr, attacker.address)
    ).to.be.revertedWithCustomError(recoveryModule, "NotAGuardian");
  });
});
