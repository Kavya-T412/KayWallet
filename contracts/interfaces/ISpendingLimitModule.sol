// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "./IModule.sol";

/**
 * @title ISpendingLimitModule
 * @notice Interface for spending limit configuration and enforcement
 */
interface ISpendingLimitModule is IModule {
    struct LimitConfig {
        uint256 singleTxLimit;
        uint256 dailyLimit;
        uint256 spentToday;
        uint256 lastResetTimestamp;
        bool isConfigured;
    }

    event SpendingLimitSet(
        address indexed account,
        address indexed token,
        uint256 singleTxLimit,
        uint256 dailyLimit
    );
    event SpendingLimitRemoved(address indexed account, address indexed token);
    event SpendingRecorded(address indexed account, address indexed token, uint256 amount, uint256 dailySpent);

    error SingleTxLimitExceeded(address token, uint256 amount, uint256 limit);
    error DailyLimitExceeded(address token, uint256 amount, uint256 currentSpent, uint256 limit);
    error InvalidLimitParameters();

    function setSpendingLimit(address token, uint256 singleTxLimit, uint256 dailyLimit) external;
    function removeSpendingLimit(address token) external;
    function checkAndUpdateSpend(address account, address token, uint256 amount) external;
    function getSpendingLimit(address account, address token) external view returns (
        uint256 singleTxLimit,
        uint256 dailyLimit,
        uint256 spentToday,
        uint256 lastResetTimestamp,
        bool isConfigured
    );
}
