// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

interface IAirdropPassport {
    function getTier(address user) external view returns (uint8);
    function isVerified(address user) external view returns (bool);
}

/// @title AirdropVault — Privacy-Preserving Airdrop Distribution
/// @notice Deployed on Base Sepolia. Users with a verified DeFi Passport
///         can claim airdrop rewards. Tier determines reward size.
///         Nobody knows the claimer's actual balances — just their tier.
///
///         Rewards per tier:
///           Gold:   500 CREDIT
///           Silver: 200 CREDIT
///           Bronze:  50 CREDIT
///
///         Each user can claim once per airdrop campaign.
contract AirdropVault is Ownable {
    IAirdropPassport public passport;
    IERC20 public rewardToken;

    // Current campaign ID
    uint256 public currentCampaign;

    // Tier => reward amount (18 decimals)
    mapping(uint8 => uint256) public tierRewards;

    // campaign => user => claimed
    mapping(uint256 => mapping(address => bool)) public claimed;

    // Stats
    uint256 public totalClaimed;
    uint256 public totalDistributed;

    event AirdropClaimed(
        address indexed user,
        uint256 indexed campaign,
        uint8 tier,
        uint256 amount
    );
    event CampaignStarted(uint256 indexed campaign);

    constructor(address _passport, address _rewardToken) Ownable(msg.sender) {
        passport = IAirdropPassport(_passport);
        rewardToken = IERC20(_rewardToken);

        // Reward tiers
        tierRewards[1] = 50 ether;    // Bronze
        tierRewards[2] = 200 ether;   // Silver
        tierRewards[3] = 500 ether;   // Gold

        // Start first campaign
        currentCampaign = 1;
        emit CampaignStarted(1);
    }

    /// @notice Claim airdrop for the current campaign.
    ///         Requires a verified DeFi Passport with tier >= Bronze.
    function claim() external {
        require(passport.isVerified(msg.sender), "No verified DeFi Passport");

        uint8 tier = passport.getTier(msg.sender);
        require(tier > 0, "Tier too low for airdrop");
        require(!claimed[currentCampaign][msg.sender], "Already claimed this campaign");

        uint256 reward = tierRewards[tier];
        require(reward > 0, "No reward for this tier");

        claimed[currentCampaign][msg.sender] = true;
        totalClaimed++;
        totalDistributed += reward;

        require(rewardToken.transfer(msg.sender, reward), "Transfer failed");

        emit AirdropClaimed(msg.sender, currentCampaign, tier, reward);
    }

    /// @notice Check if user is eligible and how much they would receive.
    function checkEligibility(address _user)
        external
        view
        returns (bool eligible, uint256 reward, string memory reason)
    {
        if (!passport.isVerified(_user)) return (false, 0, "No DeFi Passport");

        uint8 tier = passport.getTier(_user);
        if (tier == 0) return (false, 0, "Tier too low");
        if (claimed[currentCampaign][_user]) return (false, 0, "Already claimed");

        return (true, tierRewards[tier], "Eligible");
    }

    /// @notice Owner starts a new campaign (resets claims for all users).
    function startNewCampaign() external onlyOwner {
        currentCampaign++;
        emit CampaignStarted(currentCampaign);
    }

    /// @notice Owner updates reward amounts.
    function setTierReward(uint8 _tier, uint256 _amount) external onlyOwner {
        tierRewards[_tier] = _amount;
    }
}
