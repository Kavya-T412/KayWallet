// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "../interfaces/IRecoveryModule.sol";
import "../interfaces/ISmartAccount.sol";

/**
 * @title RecoveryModule
 * @notice Multi-guardian social recovery with security delay timelock and owner veto protection
 */
contract RecoveryModule is IRecoveryModule, ReentrancyGuard {
    string public constant override name = "RecoveryModule";
    string public constant override version = "1.0.0";

    // account => GuardianConfig
    mapping(address => GuardianConfig) private _configs;
    // account => guardian => isGuardian
    mapping(address => mapping(address => bool)) private _isGuardian;
    // account => RecoveryProposal
    mapping(address => RecoveryProposal) private _proposals;
    // account => guardian => hasApprovedCurrentProposal
    mapping(address => mapping(address => bool)) private _hasApproved;

    modifier onlyAccount() {
        // Must be called from the SmartAccount itself
        _;
    }

    /**
     * @notice Configure social recovery guardians for the caller SmartAccount
     * @param guardians Array of guardian addresses
     * @param threshold Number of approvals needed
     * @param recoveryDelay Security delay timelock in seconds
     */
    function setupGuardians(
        address[] calldata guardians,
        uint256 threshold,
        uint256 recoveryDelay
    ) external override nonReentrant {
        address account = msg.sender;
        if (guardians.length == 0 || threshold == 0 || threshold > guardians.length) {
            revert InvalidThreshold();
        }

        // Clean up previous guardians if reconfiguring
        address[] memory currentGuardians = _configs[account].guardians;
        for (uint256 i = 0; i < currentGuardians.length; i++) {
            _isGuardian[account][currentGuardians[i]] = false;
        }

        // Add new guardians with uniqueness check
        for (uint256 i = 0; i < guardians.length; i++) {
            address guardian = guardians[i];
            if (guardian == address(0) || guardian == account) {
                revert InvalidGuardianList();
            }
            if (_isGuardian[account][guardian]) {
                revert GuardianAlreadyExists();
            }
            _isGuardian[account][guardian] = true;
        }

        _configs[account] = GuardianConfig({
            guardians: guardians,
            threshold: threshold,
            recoveryDelay: recoveryDelay
        });

        // Cancel any pending proposal on reconfiguration
        delete _proposals[account];

        emit GuardianConfigured(account, guardians, threshold, recoveryDelay);
    }

    /**
     * @notice Propose a new owner for an account
     * @param account SmartAccount undergoing recovery
     * @param newOwner New owner address proposed
     */
    function proposeRecovery(
        address account,
        address newOwner
    ) external override nonReentrant {
        if (!_isGuardian[account][msg.sender]) {
            revert NotAGuardian();
        }
        if (newOwner == address(0) || newOwner == account) {
            revert InvalidGuardianList();
        }

        RecoveryProposal storage proposal = _proposals[account];
        if (proposal.proposedOwner != address(0) && !proposal.executed) {
            revert RecoveryAlreadyProposed();
        }

        // Reset previous approvals
        address[] memory guardians = _configs[account].guardians;
        for (uint256 i = 0; i < guardians.length; i++) {
            _hasApproved[account][guardians[i]] = false;
        }

        _proposals[account] = RecoveryProposal({
            proposedOwner: newOwner,
            proposalTimestamp: block.timestamp,
            approvalCount: 1,
            executed: false
        });
        _hasApproved[account][msg.sender] = true;

        emit RecoveryProposed(account, newOwner, msg.sender);
        emit RecoveryApproved(account, newOwner, msg.sender, 1);
    }

    /**
     * @notice Approve an active recovery proposal
     * @param account SmartAccount undergoing recovery
     * @param newOwner Must match the proposed owner
     */
    function approveRecovery(
        address account,
        address newOwner
    ) external override nonReentrant {
        if (!_isGuardian[account][msg.sender]) {
            revert NotAGuardian();
        }

        RecoveryProposal storage proposal = _proposals[account];
        if (proposal.proposedOwner != newOwner || proposal.executed) {
            revert NoPendingRecovery();
        }
        if (_hasApproved[account][msg.sender]) {
            revert AlreadyApproved();
        }

        _hasApproved[account][msg.sender] = true;
        proposal.approvalCount += 1;

        emit RecoveryApproved(account, newOwner, msg.sender, proposal.approvalCount);
    }

    /**
     * @notice Execute recovery after threshold approvals and timelock expiration
     * @param account SmartAccount undergoing recovery
     */
    function executeRecovery(address account) external override nonReentrant {
        RecoveryProposal storage proposal = _proposals[account];
        GuardianConfig memory config = _configs[account];

        if (proposal.proposedOwner == address(0) || proposal.executed) {
            revert NoPendingRecovery();
        }
        if (proposal.approvalCount < config.threshold) {
            revert InsufficientApprovals(proposal.approvalCount, config.threshold);
        }

        uint256 elapsed = block.timestamp - proposal.proposalTimestamp;
        if (elapsed < config.recoveryDelay) {
            revert RecoveryDelayNotMet(elapsed, config.recoveryDelay);
        }

        proposal.executed = true;
        address oldOwner = ISmartAccount(account).owner();
        ISmartAccount(account).transferOwnership(proposal.proposedOwner);

        emit RecoveryExecuted(account, oldOwner, proposal.proposedOwner);
    }

    /**
     * @notice Cancel recovery proposal - can be called by current owner or the account itself
     * @param account SmartAccount to cancel recovery for
     */
    function cancelRecovery(address account) external override nonReentrant {
        address currentOwner = ISmartAccount(account).owner();
        if (msg.sender != currentOwner && msg.sender != account) {
            revert ISmartAccount.OnlyOwner();
        }

        RecoveryProposal storage proposal = _proposals[account];
        if (proposal.proposedOwner == address(0)) {
            revert NoPendingRecovery();
        }

        address cancelledProposedOwner = proposal.proposedOwner;
        delete _proposals[account];

        emit RecoveryCancelled(account, cancelledProposedOwner);
    }

    function getGuardianConfig(
        address account
    ) external view override returns (
        address[] memory guardians,
        uint256 threshold,
        uint256 recoveryDelay
    ) {
        GuardianConfig memory config = _configs[account];
        return (config.guardians, config.threshold, config.recoveryDelay);
    }

    function getPendingProposal(
        address account
    ) external view override returns (
        address proposedOwner,
        uint256 proposalTimestamp,
        uint256 approvalCount,
        bool executed,
        bool executable
    ) {
        RecoveryProposal memory proposal = _proposals[account];
        GuardianConfig memory config = _configs[account];

        bool isExecutable = (
            proposal.proposedOwner != address(0) &&
            !proposal.executed &&
            proposal.approvalCount >= config.threshold &&
            block.timestamp >= proposal.proposalTimestamp + config.recoveryDelay
        );

        return (
            proposal.proposedOwner,
            proposal.proposalTimestamp,
            proposal.approvalCount,
            proposal.executed,
            isExecutable
        );
    }
}
