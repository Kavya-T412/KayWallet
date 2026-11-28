// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "../interfaces/IModule.sol";
import "../interfaces/ISmartAccount.sol";

/**
 * @title BatchExecutionModule
 * @notice Validates and executes atomic multi-target batched calls through the SmartAccount
 */
contract BatchExecutionModule is IModule, ReentrancyGuard {
    string public constant override name = "BatchExecutionModule";
    string public constant override version = "1.0.0";

    event BatchExecuted(address indexed account, uint256 callCount);

    error LengthMismatch();
    error EmptyBatch();
    error InvalidTarget(uint256 index);

    /**
     * @notice Execute an atomic batch of transactions on behalf of the caller's SmartAccount
     * @param targets Array of target contract addresses
     * @param values Array of native ETH values
     * @param datas Array of call datas
     */
    function executeBatch(
        address[] calldata targets,
        uint256[] calldata values,
        bytes[] calldata datas
    ) external nonReentrant returns (bytes[] memory results) {
        uint256 len = targets.length;
        if (len == 0) revert EmptyBatch();
        if (len != values.length || len != datas.length) revert LengthMismatch();

        for (uint256 i = 0; i < len; i++) {
            if (targets[i] == address(0)) {
                revert InvalidTarget(i);
            }
        }

        address account = msg.sender;
        results = ISmartAccount(account).executeBatchFromModule(targets, values, datas);
        emit BatchExecuted(account, len);
        return results;
    }
}
