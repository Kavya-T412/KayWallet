// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "../interfaces/ISpendingLimitModule.sol";

/**
 * @title SpendingLimitModule
 * @notice Enforces per-transaction and rolling daily spending limits for native ETH and ERC-20 tokens
 */
contract SpendingLimitModule is ISpendingLimitModule, ReentrancyGuard {
    string public constant override name = "SpendingLimitModule";
    string public constant override version = "1.0.0";

    uint256 private constant ROLLING_PERIOD = 1 days;

    // account => token (address(0) for native ETH) => LimitConfig
    mapping(address => mapping(address => LimitConfig)) private _limits;

    modifier onlyAccount(address account) {
        if (msg.sender != account) revert InvalidLimitParameters();
        _;
    }

    /**
     * @notice Set spending limits for a token or native ETH (address(0))
     * @dev Called directly by the SmartAccount itself
     * @param token Address of ERC20 token or address(0) for ETH
     * @param singleTxLimit Maximum value per single transaction (0 for unlimited)
     * @param dailyLimit Maximum accumulated value per rolling 24 hours (0 for unlimited)
     */
    function setSpendingLimit(
        address token,
        uint256 singleTxLimit,
        uint256 dailyLimit
    ) external override nonReentrant {
        if (singleTxLimit > dailyLimit && dailyLimit > 0) {
            revert InvalidLimitParameters();
        }

        address account = msg.sender;
        _limits[account][token] = LimitConfig({
            singleTxLimit: singleTxLimit,
            dailyLimit: dailyLimit,
            spentToday: 0,
            lastResetTimestamp: block.timestamp,
            isConfigured: true
        });

        emit SpendingLimitSet(account, token, singleTxLimit, dailyLimit);
    }

    /**
     * @notice Remove spending limits for a token
     * @param token Address of ERC20 token or address(0) for ETH
     */
    function removeSpendingLimit(address token) external override nonReentrant {
        address account = msg.sender;
        delete _limits[account][token];
        emit SpendingLimitRemoved(account, token);
    }

    /**
     * @notice Enforce spending limits and record spend
     * @dev Called by the SmartAccount before executing a transfer
     * @param account The smart account executing the spend
     * @param token The token or ETH being spent
     * @param amount The value of the transfer
     */
    function checkAndUpdateSpend(
        address account,
        address token,
        uint256 amount
    ) external override nonReentrant onlyAccount(account) {
        LimitConfig storage config = _limits[account][token];
        if (!config.isConfigured) {
            return; // No limit configured for this token
        }

        // Check single transaction limit
        if (config.singleTxLimit > 0 && amount > config.singleTxLimit) {
            revert SingleTxLimitExceeded(token, amount, config.singleTxLimit);
        }

        // Reset daily spend if 24 hours passed
        if (block.timestamp >= config.lastResetTimestamp + ROLLING_PERIOD) {
            config.spentToday = 0;
            config.lastResetTimestamp = block.timestamp;
        }

        // Check daily limit
        if (config.dailyLimit > 0 && config.spentToday + amount > config.dailyLimit) {
            revert DailyLimitExceeded(token, amount, config.spentToday, config.dailyLimit);
        }

        config.spentToday += amount;
        emit SpendingRecorded(account, token, amount, config.spentToday);
    }

    /**
     * @notice Query current limit and daily utilization
     */
    function getSpendingLimit(
        address account,
        address token
    ) external view override returns (
        uint256 singleTxLimit,
        uint256 dailyLimit,
        uint256 spentToday,
        uint256 lastResetTimestamp,
        bool isConfigured
    ) {
        LimitConfig memory config = _limits[account][token];
        uint256 currentSpent = config.spentToday;

        if (block.timestamp >= config.lastResetTimestamp + ROLLING_PERIOD) {
            currentSpent = 0;
        }

        return (
            config.singleTxLimit,
            config.dailyLimit,
            currentSpent,
            config.lastResetTimestamp,
            config.isConfigured
        );
    }
}
