// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "./IModule.sol";

/**
 * @title IRecoveryModule
 * @notice Interface for social guardian account recovery
 */
interface IRecoveryModule is IModule {
    struct GuardianConfig {
        address[] guardians;
        uint256 threshold;
        uint256 recoveryDelay; // Security timelock in seconds
    }

    struct RecoveryProposal {
        address proposedOwner;
        uint256 proposalTimestamp;
        uint256 approvalCount;
        bool executed;
    }

    event GuardianConfigured(address indexed account, address[] guardians, uint256 threshold, uint256 recoveryDelay);
    event RecoveryProposed(address indexed account, address indexed proposedOwner, address indexed guardian);
    event RecoveryApproved(address indexed account, address indexed proposedOwner, address indexed guardian, uint256 currentApprovals);
    event RecoveryExecuted(address indexed account, address indexed oldOwner, address indexed newOwner);
    event RecoveryCancelled(address indexed account, address indexed proposedOwner);

    error InvalidGuardianList();
    error InvalidThreshold();
    error InvalidRecoveryDelay();
    error GuardianAlreadyExists();
    error NotAGuardian();
    error RecoveryAlreadyProposed();
    error NoPendingRecovery();
    error RecoveryDelayNotMet(uint256 elapsed, uint256 requiredDelay);
    error InsufficientApprovals(uint256 current, uint256 required);
    error AlreadyApproved();
    error ProposalAlreadyExecuted();

    function setupGuardians(address[] calldata guardians, uint256 threshold, uint256 recoveryDelay) external;
    function proposeRecovery(address account, address newOwner) external;
    function approveRecovery(address account, address newOwner) external;
    function executeRecovery(address account) external;
    function cancelRecovery(address account) external;
    function getGuardianConfig(address account) external view returns (
        address[] memory guardians,
        uint256 threshold,
        uint256 recoveryDelay
    );
    function getPendingProposal(address account) external view returns (
        address proposedOwner,
        uint256 proposalTimestamp,
        uint256 approvalCount,
        bool executed,
        bool executable
    );
}
