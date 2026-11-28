// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "@account-abstraction/contracts/interfaces/IAccount.sol";
import "@account-abstraction/contracts/interfaces/IEntryPoint.sol";

/**
 * @title ISmartAccount
 * @notice Interface for the KayWallet ERC-4337 Smart Account
 */
interface ISmartAccount is IAccount {
    // Events
    event SmartAccountInitialized(IEntryPoint indexed entryPoint, address indexed owner);
    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);
    event ModuleEnabled(address indexed module);
    event ModuleDisabled(address indexed module);
    event ExecutionSuccess(address indexed target, uint256 value, bytes data);
    event ExecutionFailure(address indexed target, uint256 value, bytes data, bytes revertReason);
    event BatchExecutionSuccess(uint256 transactionCount);

    // Custom errors
    error OnlyOwner();
    error OnlyEntryPoint();
    error OnlyEntryPointOrOwner();
    error OnlyModule();
    error ModuleAlreadyEnabled();
    error ModuleNotEnabled();
    error InvalidOwner();
    error InvalidModule();
    error ArrayLengthMismatch();
    error TargetZeroAddress();
    error ExecutionFailed(bytes revertReason);
    error SpendingLimitExceeded(address token, uint256 amount);

    function owner() external view returns (address);
    function entryPoint() external view returns (IEntryPoint);
    function transferOwnership(address newOwner) external;
    function enableModule(address module) external;
    function disableModule(address module) external;
    function isModuleEnabled(address module) external view returns (bool);
    function execute(address dest, uint256 value, bytes calldata func) external returns (bytes memory);
    function executeBatch(address[] calldata dests, uint256[] calldata values, bytes[] calldata funcs) external returns (bytes[] memory);
    function executeFromModule(address dest, uint256 value, bytes calldata func) external returns (bytes memory);
    function executeBatchFromModule(address[] calldata dests, uint256[] calldata values, bytes[] calldata funcs) external returns (bytes[] memory);
}
