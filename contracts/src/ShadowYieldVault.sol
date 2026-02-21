// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {FHE, InEuint128, euint128, ebool} from "@fhenixprotocol/cofhe-contracts/FHE.sol";
import {EncryptedERC20} from "./EncryptedERC20.sol";

/// @title ShadowYieldVault — Private Yield Vault
/// @notice Deposit encrypted tokens, earn encrypted yield. Nobody sees your
///         position size or returns. Built for institutional privacy.
///
/// Flow:
///   1. User deposits sTokens -> vault tracks encrypted shares + deposit timestamp
///   2. Yield accrues per-second based on configurable APY (set by owner)
///   3. User withdraws -> receives principal + accrued yield, all encrypted
///
/// Security: vault must be authorized operator on each EncryptedERC20.
contract ShadowYieldVault {
    struct VaultConfig {
        bool active;
        uint256 annualYieldBps; // e.g. 500 = 5% APY
        euint128 totalDeposits; // total encrypted deposits
    }

    struct UserPosition {
        euint128 deposited; // encrypted principal
        uint256 lastDepositTime; // timestamp for yield calc
        bool hasPosition;
    }

    mapping(address => VaultConfig) public vaults; // token -> vault config
    mapping(address => mapping(address => UserPosition)) public positions; // token -> user -> position

    address public owner;
    address[] public supportedTokens;

    event Deposited(address indexed user, address indexed token);
    event Withdrawn(address indexed user, address indexed token);
    event YieldClaimed(address indexed user, address indexed token);
    event VaultConfigured(address indexed token, uint256 annualYieldBps);

    modifier onlyOwner() {
        require(msg.sender == owner, "Not owner");
        _;
    }

    constructor() {
        owner = msg.sender;
    }

    /// @notice Configure a vault for a token with an annual yield rate.
    /// @param token The encrypted token address (e.g. sUSDC)
    /// @param annualYieldBps Annual yield in basis points (500 = 5%)
    function configureVault(address token, uint256 annualYieldBps) external onlyOwner {
        require(annualYieldBps <= 5000, "Yield too high"); // max 50% APY

        if (!vaults[token].active) {
            supportedTokens.push(token);
            vaults[token].totalDeposits = FHE.asEuint128(0);
            FHE.allowThis(vaults[token].totalDeposits);
        }

        vaults[token].active = true;
        vaults[token].annualYieldBps = annualYieldBps;

        emit VaultConfigured(token, annualYieldBps);
    }

    /// @notice Deposit encrypted tokens into the yield vault.
    /// @param token The encrypted token to deposit
    /// @param encAmount The encrypted amount to deposit
    function deposit(address token, InEuint128 calldata encAmount) external {
        VaultConfig storage vc = vaults[token];
        require(vc.active, "Vault not active");

        euint128 amount = FHE.asEuint128(encAmount);

        // Transfer tokens from user to vault
        FHE.allow(amount, token);
        EncryptedERC20(token).handleTransfer(msg.sender, address(this), amount);

        UserPosition storage pos = positions[token][msg.sender];

        if (pos.hasPosition) {
            // Compound: add to existing position
            // First, calculate and mint accrued yield on existing principal
            _accrueYield(token, msg.sender);

            // Add new deposit to principal
            pos.deposited = FHE.add(pos.deposited, amount);
        } else {
            pos.deposited = amount;
            pos.hasPosition = true;
        }

        pos.lastDepositTime = block.timestamp;
        FHE.allowThis(pos.deposited);
        FHE.allow(pos.deposited, msg.sender);

        // Update total deposits
        vc.totalDeposits = FHE.add(vc.totalDeposits, amount);
        FHE.allowThis(vc.totalDeposits);

        emit Deposited(msg.sender, token);
    }

    /// @notice Withdraw all principal + accrued yield.
    /// @param token The encrypted token to withdraw
    function withdraw(address token) external {
        VaultConfig storage vc = vaults[token];
        require(vc.active, "Vault not active");

        UserPosition storage pos = positions[token][msg.sender];
        require(pos.hasPosition, "No position");

        // Calculate accrued yield
        euint128 yield = _calculateYield(token, msg.sender);
        euint128 total = FHE.add(pos.deposited, yield);

        // Mint yield to vault first (vault creates new tokens as yield)
        // This is the yield source - in production this would come from
        // lending revenue, staking rewards, etc.
        FHE.allow(yield, token);
        EncryptedERC20(token).handleMint(address(this), yield);

        // Transfer total (principal + yield) back to user
        FHE.allow(total, token);
        EncryptedERC20(token).handleTransfer(address(this), msg.sender, total);

        // Update total deposits
        vc.totalDeposits = FHE.sub(vc.totalDeposits, pos.deposited);
        FHE.allowThis(vc.totalDeposits);

        // Clear position
        pos.deposited = FHE.asEuint128(0);
        FHE.allowThis(pos.deposited);
        FHE.allow(pos.deposited, msg.sender);
        pos.lastDepositTime = 0;
        pos.hasPosition = false;

        // Allow user to see the total they received
        FHE.allow(total, msg.sender);
        FHE.allowSender(total);

        emit Withdrawn(msg.sender, token);
    }

    /// @notice Claim yield without withdrawing principal.
    /// @param token The encrypted token to claim yield for
    function claimYield(address token) external {
        VaultConfig storage vc = vaults[token];
        require(vc.active, "Vault not active");

        UserPosition storage pos = positions[token][msg.sender];
        require(pos.hasPosition, "No position");

        euint128 yield = _calculateYield(token, msg.sender);

        // Mint yield tokens and transfer to user
        FHE.allow(yield, token);
        EncryptedERC20(token).handleMint(address(this), yield);

        FHE.allow(yield, token);
        EncryptedERC20(token).handleTransfer(address(this), msg.sender, yield);

        // Reset yield timer
        pos.lastDepositTime = block.timestamp;

        // Allow user to see yield amount
        FHE.allow(yield, msg.sender);
        FHE.allowSender(yield);

        emit YieldClaimed(msg.sender, token);
    }

    /// @notice Get user's encrypted deposit amount.
    function getDeposited(address token, address user) external view returns (euint128) {
        return positions[token][user].deposited;
    }

    /// @notice Get deposit timestamp for yield calculation.
    function getDepositTime(address token, address user) external view returns (uint256) {
        return positions[token][user].lastDepositTime;
    }

    /// @notice Check if user has a position.
    function hasPosition(address token, address user) external view returns (bool) {
        return positions[token][user].hasPosition;
    }

    /// @notice Get vault yield rate in basis points.
    function getYieldBps(address token) external view returns (uint256) {
        return vaults[token].annualYieldBps;
    }

    /// @notice Get total encrypted deposits in vault.
    function getTotalDeposits(address token) external view returns (euint128) {
        return vaults[token].totalDeposits;
    }

    /// @notice Get number of supported tokens.
    function getSupportedTokenCount() external view returns (uint256) {
        return supportedTokens.length;
    }

    /// @notice Calculate encrypted yield for a user's position.
    /// yield = principal * annualYieldBps * timeElapsed / (365 days * 10000)
    /// Done entirely in encrypted arithmetic.
    function _calculateYield(address token, address user) internal returns (euint128) {
        UserPosition storage pos = positions[token][user];
        VaultConfig storage vc = vaults[token];

        if (!pos.hasPosition || pos.lastDepositTime == 0) {
            euint128 zero = FHE.asEuint128(0);
            FHE.allowThis(zero);
            return zero;
        }

        uint256 timeElapsed = block.timestamp - pos.lastDepositTime;
        if (timeElapsed == 0) {
            euint128 zero = FHE.asEuint128(0);
            FHE.allowThis(zero);
            return zero;
        }

        // yield = (principal * yieldBps * timeElapsed) / (365 days * 10000)
        // To avoid overflow with large principals, we split the calculation:
        // yield = principal * (yieldBps * timeElapsed) / (365 days * 10000)
        uint256 yieldNumerator = vc.annualYieldBps * timeElapsed;
        uint256 yieldDenominator = 365 days * 10000;

        // Encrypted: yield = principal * yieldNumerator / yieldDenominator
        euint128 yield = FHE.div(
            FHE.mul(pos.deposited, FHE.asEuint128(yieldNumerator)),
            FHE.asEuint128(yieldDenominator)
        );

        FHE.allowThis(yield);
        return yield;
    }

    /// @notice Internal: accrue yield on existing position (mint + add to principal).
    function _accrueYield(address token, address user) internal {
        euint128 yield = _calculateYield(token, user);

        // Mint accrued yield to vault, then add to user's principal
        FHE.allow(yield, token);
        EncryptedERC20(token).handleMint(address(this), yield);

        // Transfer yield to user directly (they keep earning on new total)
        FHE.allow(yield, token);
        EncryptedERC20(token).handleTransfer(address(this), user, yield);
    }
}
