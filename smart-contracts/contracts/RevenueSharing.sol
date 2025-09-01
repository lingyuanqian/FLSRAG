// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";

/**
 * @title RevenueSharing
 * @dev 收益分配合约，处理平台收益的透明分配
 */
contract RevenueSharing is ReentrancyGuard, Ownable {
    using SafeERC20 for IERC20;

    // 收益类型
    enum RevenueType {
        VIDEO_VIEW,        // 视频观看
        VIDEO_LICENSE,     // 视频授权
        MODEL_CALL,        // 模型调用
        MODEL_LICENSE,     // 模型授权
        PLATFORM_REWARD,   // 平台奖励
        REFERRAL,          // 推荐奖励
        ANNOTATION,        // 标注奖励
        COMPUTE_SHARE      // 算力共享
    }

    // 收益分配规则
    struct RevenueRule {
        uint256 creatorShare;    // 创作者分成 (basis points)
        uint256 platformShare;   // 平台分成 (basis points)
        uint256 referrerShare;   // 推荐人分成 (basis points)
        uint256 communityShare;  // 社区分成 (basis points)
        bool isActive;           // 是否活跃
    }

    // 收益记录
    struct RevenueRecord {
        address recipient;       // 收益接收者
        RevenueType revenueType; // 收益类型
        uint256 amount;          // 金额
        uint256 timestamp;       // 时间戳
        string sourceId;         // 来源ID
        bool isPaid;             // 是否已支付
    }

    // 状态变量
    mapping(RevenueType => RevenueRule) public revenueRules;
    mapping(address => uint256) public pendingRevenue;
    mapping(address => uint256) public totalRevenue;
    mapping(address => RevenueRecord[]) public userRevenueHistory;
    
    uint256 public totalPlatformRevenue;
    uint256 public totalDistributedRevenue;
    uint256 public minimumPayoutAmount = 10 ether; // 最小提现金额

    // 支持的代币
    mapping(address => bool) public supportedTokens;
    address public platformToken; // 平台代币地址

    // 事件
    event RevenueDistributed(
        address indexed recipient,
        RevenueType revenueType,
        uint256 amount,
        string sourceId
    );

    event RevenueWithdrawn(
        address indexed user,
        uint256 amount,
        address token
    );

    event RevenueRuleUpdated(
        RevenueType revenueType,
        uint256 creatorShare,
        uint256 platformShare,
        uint256 referrerShare,
        uint256 communityShare
    );

    constructor() {
        // 初始化默认收益分配规则
        _setDefaultRevenueRules();
    }

    /**
     * @dev 分配收益
     */
    function distributeRevenue(
        address recipient,
        RevenueType revenueType,
        uint256 amount,
        string memory sourceId,
        address referrer
    ) external payable onlyOwner nonReentrant {
        require(amount > 0, "Amount must be greater than 0");
        require(recipient != address(0), "Invalid recipient");

        RevenueRule memory rule = revenueRules[revenueType];
        require(rule.isActive, "Revenue rule not active");

        uint256 totalAmount = msg.value > 0 ? msg.value : amount;
        
        // 计算各方分成
        uint256 creatorAmount = (totalAmount * rule.creatorShare) / 10000;
        uint256 platformAmount = (totalAmount * rule.platformShare) / 10000;
        uint256 referrerAmount = (totalAmount * rule.referrerShare) / 10000;
        uint256 communityAmount = (totalAmount * rule.communityShare) / 10000;

        // 分配给创作者
        if (creatorAmount > 0) {
            pendingRevenue[recipient] += creatorAmount;
            totalRevenue[recipient] += creatorAmount;
            
            userRevenueHistory[recipient].push(RevenueRecord({
                recipient: recipient,
                revenueType: revenueType,
                amount: creatorAmount,
                timestamp: block.timestamp,
                sourceId: sourceId,
                isPaid: false
            }));

            emit RevenueDistributed(recipient, revenueType, creatorAmount, sourceId);
        }

        // 分配给推荐人
        if (referrerAmount > 0 && referrer != address(0) && referrer != recipient) {
            pendingRevenue[referrer] += referrerAmount;
            totalRevenue[referrer] += referrerAmount;

            emit RevenueDistributed(referrer, RevenueType.REFERRAL, referrerAmount, sourceId);
        }

        // 平台收益
        totalPlatformRevenue += platformAmount;

        // 社区收益（可用于奖励池等）
        if (communityAmount > 0) {
            // TODO: 实现社区收益分配逻辑
        }

        totalDistributedRevenue += totalAmount;
    }

    /**
     * @dev 用户提取收益
     */
    function withdrawRevenue() external nonReentrant {
        uint256 amount = pendingRevenue[msg.sender];
        require(amount >= minimumPayoutAmount, "Amount below minimum payout");

        pendingRevenue[msg.sender] = 0;

        // 更新收益记录状态
        RevenueRecord[] storage records = userRevenueHistory[msg.sender];
        for (uint256 i = 0; i < records.length; i++) {
            if (!records[i].isPaid) {
                records[i].isPaid = true;
            }
        }

        (bool success, ) = payable(msg.sender).call{value: amount}("");
        require(success, "Withdrawal failed");

        emit RevenueWithdrawn(msg.sender, amount, address(0));
    }

    /**
     * @dev 使用ERC20代币提取收益
     */
    function withdrawRevenueToken(address token) external nonReentrant {
        require(supportedTokens[token], "Token not supported");
        
        uint256 amount = pendingRevenue[msg.sender];
        require(amount >= minimumPayoutAmount, "Amount below minimum payout");

        pendingRevenue[msg.sender] = 0;

        IERC20(token).safeTransfer(msg.sender, amount);

        emit RevenueWithdrawn(msg.sender, amount, token);
    }

    /**
     * @dev 批量分配收益
     */
    function batchDistributeRevenue(
        address[] memory recipients,
        RevenueType[] memory revenueTypes,
        uint256[] memory amounts,
        string[] memory sourceIds
    ) external payable onlyOwner {
        require(recipients.length == amounts.length, "Array length mismatch");
        require(recipients.length <= 50, "Batch size too large");

        uint256 totalRequired = 0;
        for (uint256 i = 0; i < amounts.length; i++) {
            totalRequired += amounts[i];
        }
        require(msg.value >= totalRequired, "Insufficient total amount");

        for (uint256 i = 0; i < recipients.length; i++) {
            distributeRevenue(
                recipients[i],
                revenueTypes[i],
                amounts[i],
                sourceIds[i],
                address(0)
            );
        }
    }

    /**
     * @dev 更新收益分配规则（仅owner）
     */
    function updateRevenueRule(
        RevenueType revenueType,
        uint256 creatorShare,
        uint256 platformShare,
        uint256 referrerShare,
        uint256 communityShare
    ) external onlyOwner {
        require(
            creatorShare + platformShare + referrerShare + communityShare == 10000,
            "Shares must sum to 100%"
        );

        revenueRules[revenueType] = RevenueRule({
            creatorShare: creatorShare,
            platformShare: platformShare,
            referrerShare: referrerShare,
            communityShare: communityShare,
            isActive: true
        });

        emit RevenueRuleUpdated(
            revenueType,
            creatorShare,
            platformShare,
            referrerShare,
            communityShare
        );
    }

    /**
     * @dev 设置最小提现金额
     */
    function setMinimumPayoutAmount(uint256 amount) external onlyOwner {
        minimumPayoutAmount = amount;
    }

    /**
     * @dev 添加支持的代币
     */
    function addSupportedToken(address token) external onlyOwner {
        supportedTokens[token] = true;
    }

    /**
     * @dev 移除支持的代币
     */
    function removeSupportedToken(address token) external onlyOwner {
        supportedTokens[token] = false;
    }

    /**
     * @dev 提取平台费用
     */
    function withdrawPlatformFees() external onlyOwner {
        uint256 amount = totalPlatformRevenue;
        require(amount > 0, "No platform fees to withdraw");

        totalPlatformRevenue = 0;

        (bool success, ) = payable(owner()).call{value: amount}("");
        require(success, "Platform fee withdrawal failed");
    }

    /**
     * @dev 获取用户收益历史
     */
    function getUserRevenueHistory(address user) external view returns (RevenueRecord[] memory) {
        return userRevenueHistory[user];
    }

    /**
     * @dev 获取用户收益统计
     */
    function getUserRevenueStats(address user) external view returns (
        uint256 pending,
        uint256 total,
        uint256 recordCount
    ) {
        return (
            pendingRevenue[user],
            totalRevenue[user],
            userRevenueHistory[user].length
        );
    }

    /**
     * @dev 设置默认收益分配规则
     */
    function _setDefaultRevenueRules() private {
        // 视频观看收益: 创作者70%, 平台15%, 推荐人10%, 社区5%
        revenueRules[RevenueType.VIDEO_VIEW] = RevenueRule(7000, 1500, 1000, 500, true);
        
        // 视频授权收益: 创作者85%, 平台15%, 推荐人0%, 社区0%
        revenueRules[RevenueType.VIDEO_LICENSE] = RevenueRule(8500, 1500, 0, 0, true);
        
        // 模型调用收益: 创作者80%, 平台15%, 推荐人3%, 社区2%
        revenueRules[RevenueType.MODEL_CALL] = RevenueRule(8000, 1500, 300, 200, true);
        
        // 模型授权收益: 创作者85%, 平台15%, 推荐人0%, 社区0%
        revenueRules[RevenueType.MODEL_LICENSE] = RevenueRule(8500, 1500, 0, 0, true);
        
        // 平台奖励: 创作者100%, 平台0%, 推荐人0%, 社区0%
        revenueRules[RevenueType.PLATFORM_REWARD] = RevenueRule(10000, 0, 0, 0, true);
        
        // 推荐奖励: 推荐人90%, 平台10%, 创作者0%, 社区0%
        revenueRules[RevenueType.REFERRAL] = RevenueRule(0, 1000, 9000, 0, true);
        
        // 标注奖励: 标注者90%, 平台10%, 推荐人0%, 社区0%
        revenueRules[RevenueType.ANNOTATION] = RevenueRule(9000, 1000, 0, 0, true);
        
        // 算力共享收益: 提供者85%, 平台15%, 推荐人0%, 社区0%
        revenueRules[RevenueType.COMPUTE_SHARE] = RevenueRule(8500, 1500, 0, 0, true);
    }

    // 接收ETH
    receive() external payable {}
}