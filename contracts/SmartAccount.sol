// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import "@openzeppelin/contracts/utils/cryptography/MessageHashUtils.sol";
import "@openzeppelin/contracts/proxy/utils/Initializable.sol";
import "@openzeppelin/contracts/proxy/utils/UUPSUpgradeable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/interfaces/IERC1271.sol";
import "@account-abstraction/contracts/core/BaseAccount.sol";
import "@account-abstraction/contracts/core/Helpers.sol";
import "@account-abstraction/contracts/samples/callback/TokenCallbackHandler.sol";

import "./interfaces/ISmartAccount.sol";
import "./interfaces/ISpendingLimitModule.sol";

/**
 * @title SmartAccount
 * @notice Production-grade modular ERC-4337 v0.7 smart contract wallet
 */
contract SmartAccount is
    BaseAccount,
    TokenCallbackHandler,
    UUPSUpgradeable,
    Initializable,
    ReentrancyGuard,
    IERC1271,
    ISmartAccount
{
    using ECDSA for bytes32;
    using MessageHashUtils for bytes32;

    bytes4 private constant ERC1271_MAGICVALUE = 0x1626ba7e;
    bytes4 private constant ERC1271_INVALID = 0xffffffff;

    // ERC-20 transfer selector: transfer(address,uint256)
    bytes4 private constant ERC20_TRANSFER_SELECTOR = 0xa9059cbb;

    address public override owner;
    IEntryPoint private immutable _entryPoint;

    // Active modules: moduleAddress => enabled
    mapping(address => bool) private _modules;

    // Dedicated spending limit module (optional hook)
    address public spendingLimitModule;

    modifier onlyOwner() {
        _onlyOwner();
        _;
    }

    /// @inheritdoc BaseAccount
    function entryPoint() public view virtual override(BaseAccount, ISmartAccount) returns (IEntryPoint) {
        return _entryPoint;
    }

    receive() external payable {}

    /// @custom:oz-upgrades-unsafe-allow constructor
    constructor(IEntryPoint anEntryPoint) {
        if (address(anEntryPoint) == address(0)) revert TargetZeroAddress();
        _entryPoint = anEntryPoint;
        _disableInitializers();
    }

    /**
     * @notice Initialize the smart account with its initial owner
     * @param anOwner Address of the wallet owner
     */
    function initialize(address anOwner) public virtual initializer {
        if (anOwner == address(0)) revert InvalidOwner();
        owner = anOwner;
        emit SmartAccountInitialized(_entryPoint, anOwner);
    }

    function _onlyOwner() internal view {
        if (msg.sender != owner && msg.sender != address(this)) {
            revert OnlyOwner();
        }
    }

    function _requireFromEntryPointOrOwner() internal view {
        if (
            msg.sender != address(_entryPoint) &&
            msg.sender != owner &&
            msg.sender != address(this)
        ) {
            revert OnlyEntryPointOrOwner();
        }
    }

    /**
     * @notice Transfer wallet ownership (callable by owner, entryPoint, or an authorized module)
     * @param newOwner Address of the new owner
     */
    function transferOwnership(address newOwner) external override {
        if (
            msg.sender != owner &&
            msg.sender != address(this) &&
            msg.sender != address(_entryPoint) &&
            !_modules[msg.sender]
        ) {
            revert OnlyOwner();
        }
        if (newOwner == address(0)) revert InvalidOwner();
        address oldOwner = owner;
        owner = newOwner;
        emit OwnershipTransferred(oldOwner, newOwner);
    }

    /**
     * @notice Enable an authorization module (e.g. RecoveryModule, SpendingLimitModule)
     * @param module Module contract address
     */
    function enableModule(address module) external override onlyOwner {
        if (module == address(0)) revert InvalidModule();
        if (_modules[module]) revert ModuleAlreadyEnabled();
        _modules[module] = true;
        emit ModuleEnabled(module);
    }

    /**
     * @notice Disable an authorized module
     * @param module Module contract address
     */
    function disableModule(address module) external override onlyOwner {
        if (!_modules[module]) revert ModuleNotEnabled();
        _modules[module] = false;
        if (spendingLimitModule == module) {
            spendingLimitModule = address(0);
        }
        emit ModuleDisabled(module);
    }

    /**
     * @notice Set dedicated spending limit module hook
     * @param module Spending limit module address (or address(0) to disable)
     */
    function setSpendingLimitModule(address module) external onlyOwner {
        if (module != address(0) && !_modules[module]) {
            _modules[module] = true;
            emit ModuleEnabled(module);
        }
        spendingLimitModule = module;
    }

    /**
     * @notice Check if a module is enabled
     * @param module Address to query
     */
    function isModuleEnabled(address module) external view override returns (bool) {
        return _modules[module];
    }

    /**
     * @notice Execute a transaction directly from the account
     * @param dest Destination target address
     * @param value Native ETH amount to send
     * @param func Calldata to invoke
     */
    function execute(
        address dest,
        uint256 value,
        bytes calldata func
    ) external override nonReentrant returns (bytes memory result) {
        _requireFromEntryPointOrOwner();
        _checkSpendingLimits(dest, value, func);
        result = _call(dest, value, func);
        emit ExecutionSuccess(dest, value, func);
    }

    /**
     * @notice Execute a sequence of transactions atomically
     * @param dests Array of destination addresses
     * @param values Array of ETH values
     * @param funcs Array of calldatas
     */
    function executeBatch(
        address[] calldata dests,
        uint256[] calldata values,
        bytes[] calldata funcs
    ) external override nonReentrant returns (bytes[] memory results) {
        _requireFromEntryPointOrOwner();
        uint256 count = dests.length;
        if (count != funcs.length || (values.length != 0 && values.length != count)) {
            revert ArrayLengthMismatch();
        }

        results = new bytes[](count);
        for (uint256 i = 0; i < count; i++) {
            uint256 val = values.length == 0 ? 0 : values[i];
            _checkSpendingLimits(dests[i], val, funcs[i]);
            results[i] = _call(dests[i], val, funcs[i]);
            emit ExecutionSuccess(dests[i], val, funcs[i]);
        }
        emit BatchExecutionSuccess(count);
    }

    /**
     * @notice Execute a transaction requested by an active module
     */
    function executeFromModule(
        address dest,
        uint256 value,
        bytes calldata func
    ) external override nonReentrant returns (bytes memory result) {
        if (!_modules[msg.sender]) revert OnlyModule();
        _checkSpendingLimits(dest, value, func);
        result = _call(dest, value, func);
        emit ExecutionSuccess(dest, value, func);
    }

    /**
     * @notice Execute a batch requested by an active module
     */
    function executeBatchFromModule(
        address[] calldata dests,
        uint256[] calldata values,
        bytes[] calldata funcs
    ) external override nonReentrant returns (bytes[] memory results) {
        if (!_modules[msg.sender]) revert OnlyModule();
        uint256 count = dests.length;
        if (count != funcs.length || (values.length != 0 && values.length != count)) {
            revert ArrayLengthMismatch();
        }

        results = new bytes[](count);
        for (uint256 i = 0; i < count; i++) {
            uint256 val = values.length == 0 ? 0 : values[i];
            _checkSpendingLimits(dests[i], val, funcs[i]);
            results[i] = _call(dests[i], val, funcs[i]);
            emit ExecutionSuccess(dests[i], val, funcs[i]);
        }
        emit BatchExecutionSuccess(count);
    }

    /**
     * @dev Check spending limits for native ETH and standard ERC20 transfers
     */
    function _checkSpendingLimits(address dest, uint256 value, bytes calldata func) internal {
        if (spendingLimitModule == address(0)) return;

        // Check native ETH spend
        if (value > 0) {
            ISpendingLimitModule(spendingLimitModule).checkAndUpdateSpend(address(this), address(0), value);
        }

        // Check ERC-20 transfer spend
        if (func.length >= 68 && bytes4(func[:4]) == ERC20_TRANSFER_SELECTOR) {
            // decode (address recipient, uint256 tokenAmount)
            (, uint256 tokenAmount) = abi.decode(func[4:68], (address, uint256));
            if (tokenAmount > 0) {
                ISpendingLimitModule(spendingLimitModule).checkAndUpdateSpend(address(this), dest, tokenAmount);
            }
        }
    }

    /**
     * @dev Execute low-level call with bubble-up revert reason
     */
    function _call(address target, uint256 value, bytes memory data) internal returns (bytes memory result) {
        if (target == address(0)) revert TargetZeroAddress();
        bool success;
        (success, result) = target.call{value: value}(data);
        if (!success) {
            emit ExecutionFailure(target, value, data, result);
            revert ExecutionFailed(result);
        }
    }

    /**
     * @dev Validate signature against the account owner
     */
    function _validateSignature(
        PackedUserOperation calldata userOp,
        bytes32 userOpHash
    ) internal view virtual override returns (uint256 validationData) {
        bytes32 hash = userOpHash.toEthSignedMessageHash();
        (address recovered, ECDSA.RecoverError err, ) = hash.tryRecover(userOp.signature);
        if (err != ECDSA.RecoverError.NoError || recovered != owner) {
            return SIG_VALIDATION_FAILED;
        }
        return 0;
    }

    /**
     * @notice EIP-1271 standard signature validation
     */
    function isValidSignature(
        bytes32 hash,
        bytes calldata signature
    ) external view override returns (bytes4) {
        bytes32 messageHash = hash.toEthSignedMessageHash();
        (address recovered, ECDSA.RecoverError err, ) = messageHash.tryRecover(signature);
        if (err == ECDSA.RecoverError.NoError && recovered == owner) {
            return ERC1271_MAGICVALUE;
        }
        return ERC1271_INVALID;
    }

    /**
     * @dev Authorize UUPS contract upgrade
     */
    function _authorizeUpgrade(address newImplementation) internal override onlyOwner {}
}
