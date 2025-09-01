// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol";
import "@openzeppelin/contracts/token/ERC721/extensions/ERC721Burnable.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "@openzeppelin/contracts/utils/Counters.sol";

/**
 * @title DataNFT
 * @dev 数据资产NFT合约，用于将视频、模型等数据资产化
 */
contract DataNFT is ERC721, ERC721URIStorage, ERC721Burnable, Ownable, ReentrancyGuard {
    using Counters for Counters.Counter;

    Counters.Counter private _tokenIdCounter;

    // 数据类型枚举
    enum DataType {
        VIDEO,      // 视频
        AI_MODEL,   // AI模型
        AUDIO,      // 音频
        IMAGE,      // 图片
        DATASET     // 数据集
    }

    // 许可类型枚举
    enum LicenseType {
        PLATFORM_ONLY,    // 仅平台展示
        PERSONAL_USE,     // 个人使用
        COMMERCIAL_USE,   // 商业使用
        DERIVATIVE_WORKS, // 可二次创作
        EXCLUSIVE         // 独家授权
    }

    // 数据资产结构
    struct DataAsset {
        string contentHash;     // 内容哈希
        DataType dataType;      // 数据类型
        string title;           // 标题
        string description;     // 描述
        string[] tags;          // 标签
        uint256 fileSize;       // 文件大小
        string storageUrl;      // 存储URL
        address creator;        // 创作者
        uint256 createdAt;      // 创建时间
        bool isActive;          // 是否活跃
    }

    // 许可证结构
    struct License {
        uint256 tokenId;        // 关联的NFT ID
        LicenseType licenseType; // 许可类型
        uint256 price;          // 价格 (wei)
        uint256 royaltyRate;    // 版税率 (basis points, 10000 = 100%)
        bool commercialUse;     // 是否允许商业使用
        bool derivativeWorks;   // 是否允许衍生作品
        bool attribution;       // 是否需要署名
        uint256 maxUsage;       // 最大使用次数 (0 = 无限制)
        uint256 usageCount;     // 已使用次数
        uint256 expiresAt;      // 过期时间 (0 = 永不过期)
        bool isActive;          // 是否活跃
    }

    // 存储映射
    mapping(uint256 => DataAsset) public dataAssets;
    mapping(uint256 => License) public licenses;
    mapping(address => uint256[]) public creatorAssets;
    mapping(string => uint256) public contentHashToTokenId;
    
    // 收益分配
    mapping(uint256 => uint256) public totalRevenue;
    mapping(uint256 => mapping(address => uint256)) public userRevenue;

    // 事件
    event DataAssetMinted(
        uint256 indexed tokenId,
        address indexed creator,
        DataType dataType,
        string contentHash,
        string title
    );

    event LicenseCreated(
        uint256 indexed tokenId,
        LicenseType licenseType,
        uint256 price,
        uint256 royaltyRate
    );

    event LicensePurchased(
        uint256 indexed tokenId,
        address indexed buyer,
        address indexed seller,
        uint256 price,
        LicenseType licenseType
    );

    event RevenueDistributed(
        uint256 indexed tokenId,
        address indexed recipient,
        uint256 amount
    );

    event DataAssetUpdated(
        uint256 indexed tokenId,
        string title,
        string description
    );

    constructor() ERC721("AI Video Platform Data NFT", "AVPD") {}

    /**
     * @dev 铸造数据资产NFT
     */
    function mintDataAsset(
        address to,
        string memory contentHash,
        DataType dataType,
        string memory title,
        string memory description,
        string[] memory tags,
        uint256 fileSize,
        string memory storageUrl,
        string memory tokenURI
    ) public returns (uint256) {
        require(bytes(contentHash).length > 0, "Content hash cannot be empty");
        require(contentHashToTokenId[contentHash] == 0, "Content already exists");
        require(bytes(title).length > 0, "Title cannot be empty");

        uint256 tokenId = _tokenIdCounter.current();
        _tokenIdCounter.increment();

        _safeMint(to, tokenId);
        _setTokenURI(tokenId, tokenURI);

        // 存储数据资产信息
        dataAssets[tokenId] = DataAsset({
            contentHash: contentHash,
            dataType: dataType,
            title: title,
            description: description,
            tags: tags,
            fileSize: fileSize,
            storageUrl: storageUrl,
            creator: to,
            createdAt: block.timestamp,
            isActive: true
        });

        // 更新映射
        contentHashToTokenId[contentHash] = tokenId;
        creatorAssets[to].push(tokenId);

        emit DataAssetMinted(tokenId, to, dataType, contentHash, title);

        return tokenId;
    }

    /**
     * @dev 创建许可证
     */
    function createLicense(
        uint256 tokenId,
        LicenseType licenseType,
        uint256 price,
        uint256 royaltyRate,
        bool commercialUse,
        bool derivativeWorks,
        bool attribution,
        uint256 maxUsage,
        uint256 expiresAt
    ) public {
        require(ownerOf(tokenId) == msg.sender, "Only owner can create license");
        require(royaltyRate <= 10000, "Royalty rate cannot exceed 100%");

        licenses[tokenId] = License({
            tokenId: tokenId,
            licenseType: licenseType,
            price: price,
            royaltyRate: royaltyRate,
            commercialUse: commercialUse,
            derivativeWorks: derivativeWorks,
            attribution: attribution,
            maxUsage: maxUsage,
            usageCount: 0,
            expiresAt: expiresAt,
            isActive: true
        });

        emit LicenseCreated(tokenId, licenseType, price, royaltyRate);
    }

    /**
     * @dev 购买许可证
     */
    function purchaseLicense(uint256 tokenId) public payable nonReentrant {
        License storage license = licenses[tokenId];
        require(license.isActive, "License not active");
        require(msg.value >= license.price, "Insufficient payment");
        require(license.expiresAt == 0 || block.timestamp < license.expiresAt, "License expired");
        require(license.maxUsage == 0 || license.usageCount < license.maxUsage, "License usage limit reached");

        address creator = ownerOf(tokenId);
        require(creator != msg.sender, "Cannot purchase own license");

        // 计算费用分配
        uint256 platformFee = (msg.value * 1500) / 10000; // 15% 平台费
        uint256 creatorShare = msg.value - platformFee;

        // 转账给创作者
        (bool success, ) = payable(creator).call{value: creatorShare}("");
        require(success, "Transfer to creator failed");

        // 平台费留在合约中，可由owner提取
        
        // 更新使用次数
        license.usageCount++;

        // 记录收益
        totalRevenue[tokenId] += creatorShare;
        userRevenue[tokenId][creator] += creatorShare;

        emit LicensePurchased(tokenId, msg.sender, creator, msg.value, license.licenseType);
        emit RevenueDistributed(tokenId, creator, creatorShare);
    }

    /**
     * @dev 使用许可证（记录使用）
     */
    function useLicense(uint256 tokenId) public {
        License storage license = licenses[tokenId];
        require(license.isActive, "License not active");
        require(license.expiresAt == 0 || block.timestamp < license.expiresAt, "License expired");
        require(license.maxUsage == 0 || license.usageCount < license.maxUsage, "License usage limit reached");

        // TODO: 验证用户是否有权使用此许可证
        // 这需要与后端系统集成

        license.usageCount++;
    }

    /**
     * @dev 更新数据资产信息
     */
    function updateDataAsset(
        uint256 tokenId,
        string memory title,
        string memory description,
        string[] memory tags
    ) public {
        require(ownerOf(tokenId) == msg.sender, "Only owner can update");
        
        DataAsset storage asset = dataAssets[tokenId];
        asset.title = title;
        asset.description = description;
        asset.tags = tags;

        emit DataAssetUpdated(tokenId, title, description);
    }

    /**
     * @dev 撤销许可证
     */
    function revokeLicense(uint256 tokenId) public {
        require(ownerOf(tokenId) == msg.sender, "Only owner can revoke license");
        licenses[tokenId].isActive = false;
    }

    /**
     * @dev 获取创作者的所有资产
     */
    function getCreatorAssets(address creator) public view returns (uint256[] memory) {
        return creatorAssets[creator];
    }

    /**
     * @dev 获取数据资产详情
     */
    function getDataAsset(uint256 tokenId) public view returns (DataAsset memory) {
        return dataAssets[tokenId];
    }

    /**
     * @dev 获取许可证详情
     */
    function getLicense(uint256 tokenId) public view returns (License memory) {
        return licenses[tokenId];
    }

    /**
     * @dev 检查内容是否已存在
     */
    function contentExists(string memory contentHash) public view returns (bool) {
        return contentHashToTokenId[contentHash] != 0;
    }

    /**
     * @dev 提取平台费用（仅owner）
     */
    function withdrawPlatformFees() public onlyOwner {
        uint256 balance = address(this).balance;
        require(balance > 0, "No fees to withdraw");

        (bool success, ) = payable(owner()).call{value: balance}("");
        require(success, "Withdrawal failed");
    }

    /**
     * @dev 批量铸造（节省gas费）
     */
    function batchMintDataAssets(
        address[] memory recipients,
        string[] memory contentHashes,
        DataType[] memory dataTypes,
        string[] memory titles,
        string[] memory descriptions,
        string[][] memory tagArrays,
        uint256[] memory fileSizes,
        string[] memory storageUrls,
        string[] memory tokenURIs
    ) public returns (uint256[] memory) {
        require(recipients.length == contentHashes.length, "Array length mismatch");
        require(recipients.length <= 20, "Batch size too large");

        uint256[] memory tokenIds = new uint256[](recipients.length);

        for (uint256 i = 0; i < recipients.length; i++) {
            tokenIds[i] = mintDataAsset(
                recipients[i],
                contentHashes[i],
                dataTypes[i],
                titles[i],
                descriptions[i],
                tagArrays[i],
                fileSizes[i],
                storageUrls[i],
                tokenURIs[i]
            );
        }

        return tokenIds;
    }

    // Required overrides
    function _burn(uint256 tokenId) internal override(ERC721, ERC721URIStorage) {
        super._burn(tokenId);
        
        // 清理数据
        DataAsset storage asset = dataAssets[tokenId];
        delete contentHashToTokenId[asset.contentHash];
        delete dataAssets[tokenId];
        delete licenses[tokenId];
    }

    function tokenURI(uint256 tokenId)
        public
        view
        override(ERC721, ERC721URIStorage)
        returns (string memory)
    {
        return super.tokenURI(tokenId);
    }

    function supportsInterface(bytes4 interfaceId)
        public
        view
        override(ERC721, ERC721URIStorage)
        returns (bool)
    {
        return super.supportsInterface(interfaceId);
    }
}