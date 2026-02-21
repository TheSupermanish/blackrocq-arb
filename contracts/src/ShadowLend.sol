// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

interface IDeFiPassport {
    function getTier(address user) external view returns (uint8);
    function isVerified(address user) external view returns (bool);
}

/// @title ShadowLend — Privacy-Preserving Cross-Chain Lending
/// @notice Deployed on Base Sepolia. Issues loans based on a user's credit tier
///         from DeFiPassport. The user's actual collateral (encrypted balances on
///         Arbitrum) is NEVER revealed — only the tier is known.
///
///         Loan limits per tier:
///           Gold:   10,000 CREDIT
///           Silver:  1,000 CREDIT
///           Bronze:    100 CREDIT
contract ShadowLend is Ownable {
    IDeFiPassport public passport;
    IERC20 public creditToken;

    // Tier => max borrow amount (18 decimals)
    mapping(uint8 => uint256) public tierLimits;

    // User => total borrowed
    mapping(address => uint256) public borrowed;

    // User => total repaid
    mapping(address => uint256) public repaid;

    // Stats
    uint256 public totalBorrowed;
    uint256 public totalLoans;

    event LoanIssued(address indexed borrower, uint256 amount, uint8 tier);
    event LoanRepaid(address indexed borrower, uint256 amount);

    constructor(address _passport, address _creditToken) Ownable(msg.sender) {
        passport = IDeFiPassport(_passport);
        creditToken = IERC20(_creditToken);

        // Tier limits
        tierLimits[1] = 100 ether;     // Bronze
        tierLimits[2] = 1_000 ether;   // Silver
        tierLimits[3] = 10_000 ether;  // Gold
    }

    /// @notice Borrow CREDIT tokens based on your DeFi Passport tier.
    ///         Your encrypted balances on Arbitrum serve as hidden collateral.
    function borrow(uint256 _amount) external {
        require(passport.isVerified(msg.sender), "No verified credit tier");

        uint8 tier = passport.getTier(msg.sender);
        require(tier > 0, "Tier too low");

        uint256 limit = tierLimits[tier];
        uint256 outstanding = borrowed[msg.sender] - repaid[msg.sender];
        require(outstanding + _amount <= limit, "Exceeds tier borrow limit");

        borrowed[msg.sender] += _amount;
        totalBorrowed += _amount;
        totalLoans++;

        require(creditToken.transfer(msg.sender, _amount), "Transfer failed");

        emit LoanIssued(msg.sender, _amount, tier);
    }

    /// @notice Repay borrowed CREDIT tokens.
    function repay(uint256 _amount) external {
        uint256 outstanding = borrowed[msg.sender] - repaid[msg.sender];
        require(_amount <= outstanding, "Repaying more than owed");

        repaid[msg.sender] += _amount;

        require(creditToken.transferFrom(msg.sender, address(this), _amount), "Transfer failed");

        emit LoanRepaid(msg.sender, _amount);
    }

    /// @notice Get a user's outstanding loan balance.
    function outstandingBalance(address _user) external view returns (uint256) {
        return borrowed[_user] - repaid[_user];
    }

    /// @notice Get a user's borrow limit based on their tier.
    function borrowLimit(address _user) external view returns (uint256) {
        uint8 tier = passport.getTier(_user);
        return tierLimits[tier];
    }

    /// @notice Owner can update tier limits.
    function setTierLimit(uint8 _tier, uint256 _limit) external onlyOwner {
        tierLimits[_tier] = _limit;
    }
}
