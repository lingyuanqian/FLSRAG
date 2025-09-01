// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/ERC20Burnable.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/ERC20Pausable.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";

/**
 * @title PlatformToken
 * @dev AI视频平台的原生代币，用于生态激励和治理
 */
contract PlatformToken is ERC20, ERC20Burnable, ERC20Pausable, Ownable, ReentrancyGuard {
    
    // 代币总供应量 (10亿代币)
    uint256 public constant MAX_SUPPLY = 1_000_000_000 * 10**18;
    
    // 分配比例
    uint256 public constant CREATOR_REWARDS_ALLOCATION = 400_000_000 * 10**18; // 40% 创作者奖励
    uint256 public constant COMMUNITY_ALLOCATION = 200_000_000 * 10**18;       // 20% 社区激励
    uint256 public constant TEAM_ALLOCATION = 150_000_000 * 10**18;            // 15% 团队
    uint256 public constant ECOSYSTEM_ALLOCATION = 150_000_000 * 10**18;       // 15% 生态发展
    uint256 public constant LIQUIDITY_ALLOCATION = 100_000_000 * 10**18;       // 10% 流动性

    // 释放时间锁
    uint256 public teamUnlockTime;
    uint256 public ecosystemUnlockTime;
    
    // 奖励池
    mapping(address => uint256) public creatorRewards;
    mapping(address => uint256) public communityRewards;
    
    // 质押相关
    mapping(address => uint256) public stakedAmount;
    mapping(address => uint256) public stakingRewards;
    mapping(address => uint256) public lastStakeTime;
    
    uint256 public totalStaked;
    uint256 public stakingAPY = 1200; // 12% APY (basis points)
    
    // 治理相关
    mapping(address => bool) public isGovernor;
    uint256 public proposalCount;
    
    struct Proposal {
        uint256 id;
        address proposer;
        string description;
        uint256 forVotes;
        uint256 againstVotes;
        uint256 startTime;
        uint256 endTime;
        bool executed;
        mapping(address => bool) hasVoted;
        mapping(address => bool) voteChoice; // true = for, false = against
    }
    
    mapping(uint256 => Proposal) public proposals;

    // 事件
    event CreatorRewardDistributed(address indexed creator, uint256 amount);
    event CommunityRewardDistributed(address indexed user, uint256 amount);
    event TokensStaked(address indexed user, uint256 amount);
    event TokensUnstaked(address indexed user, uint256 amount);
    event StakingRewardsClaimed(address indexed user, uint256 amount);
    event ProposalCreated(uint256 indexed proposalId, address indexed proposer, string description);
    event VoteCast(uint256 indexed proposalId, address indexed voter, bool choice, uint256 weight);

    constructor() ERC20("AI Video Platform Token", "AVPT") {
        // 设置时间锁（团队代币1年后释放，生态代币6个月后释放）
        teamUnlockTime = block.timestamp + 365 days;
        ecosystemUnlockTime = block.timestamp + 180 days;
        
        // 初始分配
        _mint(address(this), CREATOR_REWARDS_ALLOCATION + COMMUNITY_ALLOCATION);
        _mint(owner(), LIQUIDITY_ALLOCATION); // 立即分配流动性代币
        
        // 团队和生态代币锁定在合约中
        _mint(address(this), TEAM_ALLOCATION + ECOSYSTEM_ALLOCATION);
    }

    /**
     * @dev 分配创作者奖励
     */
    function distributeCreatorReward(address creator, uint256 amount) external onlyOwner {
        require(amount <= balanceOf(address(this)), "Insufficient contract balance");
        require(creator != address(0), "Invalid creator address");

        creatorRewards[creator] += amount;
        _transfer(address(this), creator, amount);

        emit CreatorRewardDistributed(creator, amount);
    }

    /**
     * @dev 批量分配创作者奖励
     */
    function batchDistributeCreatorRewards(
        address[] memory creators,
        uint256[] memory amounts
    ) external onlyOwner {
        require(creators.length == amounts.length, "Array length mismatch");
        require(creators.length <= 100, "Batch size too large");

        uint256 totalAmount = 0;
        for (uint256 i = 0; i < amounts.length; i++) {
            totalAmount += amounts[i];
        }
        require(totalAmount <= balanceOf(address(this)), "Insufficient contract balance");

        for (uint256 i = 0; i < creators.length; i++) {
            if (creators[i] != address(0) && amounts[i] > 0) {
                creatorRewards[creators[i]] += amounts[i];
                _transfer(address(this), creators[i], amounts[i]);
                emit CreatorRewardDistributed(creators[i], amounts[i]);
            }
        }
    }

    /**
     * @dev 质押代币
     */
    function stake(uint256 amount) external nonReentrant {
        require(amount > 0, "Amount must be greater than 0");
        require(balanceOf(msg.sender) >= amount, "Insufficient balance");

        // 先领取之前的奖励
        if (stakedAmount[msg.sender] > 0) {
            claimStakingRewards();
        }

        _transfer(msg.sender, address(this), amount);
        
        stakedAmount[msg.sender] += amount;
        totalStaked += amount;
        lastStakeTime[msg.sender] = block.timestamp;

        emit TokensStaked(msg.sender, amount);
    }

    /**
     * @dev 解除质押
     */
    function unstake(uint256 amount) external nonReentrant {
        require(amount > 0, "Amount must be greater than 0");
        require(stakedAmount[msg.sender] >= amount, "Insufficient staked amount");

        // 先领取奖励
        claimStakingRewards();

        stakedAmount[msg.sender] -= amount;
        totalStaked -= amount;
        
        _transfer(address(this), msg.sender, amount);

        emit TokensUnstaked(msg.sender, amount);
    }

    /**
     * @dev 领取质押奖励
     */
    function claimStakingRewards() public nonReentrant {
        uint256 reward = calculateStakingReward(msg.sender);
        require(reward > 0, "No rewards to claim");

        stakingRewards[msg.sender] += reward;
        lastStakeTime[msg.sender] = block.timestamp;

        // 从奖励池中分配
        require(balanceOf(address(this)) >= reward, "Insufficient reward pool");
        _transfer(address(this), msg.sender, reward);

        emit StakingRewardsClaimed(msg.sender, reward);
    }

    /**
     * @dev 计算质押奖励
     */
    function calculateStakingReward(address user) public view returns (uint256) {
        if (stakedAmount[user] == 0) {
            return 0;
        }

        uint256 timeStaked = block.timestamp - lastStakeTime[user];
        uint256 annualReward = (stakedAmount[user] * stakingAPY) / 10000;
        uint256 reward = (annualReward * timeStaked) / 365 days;

        return reward;
    }

    /**
     * @dev 释放团队代币
     */
    function releaseTeamTokens(address teamWallet) external onlyOwner {
        require(block.timestamp >= teamUnlockTime, "Team tokens still locked");
        require(teamWallet != address(0), "Invalid team wallet");

        uint256 amount = TEAM_ALLOCATION;
        require(balanceOf(address(this)) >= amount, "Insufficient contract balance");

        _transfer(address(this), teamWallet, amount);
    }

    /**
     * @dev 释放生态代币
     */
    function releaseEcosystemTokens(address ecosystemWallet) external onlyOwner {
        require(block.timestamp >= ecosystemUnlockTime, "Ecosystem tokens still locked");
        require(ecosystemWallet != address(0), "Invalid ecosystem wallet");

        uint256 amount = ECOSYSTEM_ALLOCATION;
        require(balanceOf(address(this)) >= amount, "Insufficient contract balance");

        _transfer(address(this), ecosystemWallet, amount);
    }

    /**
     * @dev 创建治理提案
     */
    function createProposal(string memory description) external returns (uint256) {
        require(balanceOf(msg.sender) >= 1000 * 10**18, "Insufficient tokens to create proposal");

        uint256 proposalId = proposalCount++;
        Proposal storage proposal = proposals[proposalId];
        
        proposal.id = proposalId;
        proposal.proposer = msg.sender;
        proposal.description = description;
        proposal.startTime = block.timestamp;
        proposal.endTime = block.timestamp + 7 days;
        proposal.executed = false;

        emit ProposalCreated(proposalId, msg.sender, description);

        return proposalId;
    }

    /**
     * @dev 投票
     */
    function vote(uint256 proposalId, bool choice) external {
        Proposal storage proposal = proposals[proposalId];
        require(block.timestamp >= proposal.startTime, "Voting not started");
        require(block.timestamp <= proposal.endTime, "Voting ended");
        require(!proposal.hasVoted[msg.sender], "Already voted");

        uint256 votingPower = balanceOf(msg.sender) + stakedAmount[msg.sender];
        require(votingPower > 0, "No voting power");

        proposal.hasVoted[msg.sender] = true;
        proposal.voteChoice[msg.sender] = choice;

        if (choice) {
            proposal.forVotes += votingPower;
        } else {
            proposal.againstVotes += votingPower;
        }

        emit VoteCast(proposalId, msg.sender, choice, votingPower);
    }

    /**
     * @dev 设置质押APY
     */
    function setStakingAPY(uint256 newAPY) external onlyOwner {
        require(newAPY <= 5000, "APY too high"); // 最大50%
        stakingAPY = newAPY;
    }

    /**
     * @dev 暂停合约
     */
    function pause() external onlyOwner {
        _pause();
    }

    /**
     * @dev 恢复合约
     */
    function unpause() external onlyOwner {
        _unpause();
    }

    // Required overrides
    function _beforeTokenTransfer(
        address from,
        address to,
        uint256 amount
    ) internal override(ERC20, ERC20Pausable) {
        super._beforeTokenTransfer(from, to, amount);
    }
}