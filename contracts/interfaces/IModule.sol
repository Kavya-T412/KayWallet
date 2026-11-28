// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/**
 * @title IModule
 * @notice Base interface that all KayWallet modules implement
 */
interface IModule {
    function name() external pure returns (string memory);
    function version() external pure returns (string memory);
}
