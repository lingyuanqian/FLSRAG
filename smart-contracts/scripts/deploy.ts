import { ethers } from "hardhat";

async function main() {
  console.log("🚀 开始部署AI视频平台智能合约...");

  // Get the deployer account
  const [deployer] = await ethers.getSigners();
  console.log("部署账户:", deployer.address);
  console.log("账户余额:", ethers.formatEther(await deployer.provider.getBalance(deployer.address)));

  // Deploy PlatformToken
  console.log("\n📄 部署平台代币合约...");
  const PlatformToken = await ethers.getContractFactory("PlatformToken");
  const platformToken = await PlatformToken.deploy();
  await platformToken.waitForDeployment();
  console.log("✅ 平台代币合约地址:", await platformToken.getAddress());

  // Deploy DataNFT
  console.log("\n📄 部署数据NFT合约...");
  const DataNFT = await ethers.getContractFactory("DataNFT");
  const dataNFT = await DataNFT.deploy();
  await dataNFT.waitForDeployment();
  console.log("✅ 数据NFT合约地址:", await dataNFT.getAddress());

  // Deploy RevenueSharing
  console.log("\n📄 部署收益分配合约...");
  const RevenueSharing = await ethers.getContractFactory("RevenueSharing");
  const revenueSharing = await RevenueSharing.deploy();
  await revenueSharing.waitForDeployment();
  console.log("✅ 收益分配合约地址:", await revenueSharing.getAddress());

  // 保存部署信息
  const deploymentInfo = {
    network: await deployer.provider.getNetwork(),
    deployer: deployer.address,
    contracts: {
      PlatformToken: await platformToken.getAddress(),
      DataNFT: await dataNFT.getAddress(),
      RevenueSharing: await revenueSharing.getAddress(),
    },
    deployedAt: new Date().toISOString(),
  };

  console.log("\n📋 部署摘要:");
  console.log(JSON.stringify(deploymentInfo, null, 2));

  // 验证合约（如果在测试网或主网）
  const network = await deployer.provider.getNetwork();
  if (network.chainId !== 31337n) { // Not local hardhat network
    console.log("\n🔍 等待区块确认后验证合约...");
    
    // Wait for a few block confirmations
    await new Promise(resolve => setTimeout(resolve, 30000));

    try {
      await run("verify:verify", {
        address: await platformToken.getAddress(),
        constructorArguments: [],
      });
      console.log("✅ 平台代币合约验证成功");
    } catch (error) {
      console.log("❌ 平台代币合约验证失败:", error);
    }

    try {
      await run("verify:verify", {
        address: await dataNFT.getAddress(),
        constructorArguments: [],
      });
      console.log("✅ 数据NFT合约验证成功");
    } catch (error) {
      console.log("❌ 数据NFT合约验证失败:", error);
    }

    try {
      await run("verify:verify", {
        address: await revenueSharing.getAddress(),
        constructorArguments: [],
      });
      console.log("✅ 收益分配合约验证成功");
    } catch (error) {
      console.log("❌ 收益分配合约验证失败:", error);
    }
  }

  console.log("\n🎉 智能合约部署完成！");
}

// We recommend this pattern to be able to use async/await everywhere
// and properly handle errors.
main().catch((error) => {
  console.error("❌ 部署失败:", error);
  process.exitCode = 1;
});