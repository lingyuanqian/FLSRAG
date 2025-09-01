import { Module } from '@nestjs/common';
import { BlockchainService } from './blockchain.service';
import { BlockchainController } from './blockchain.controller';
import { NFTService } from './services/nft.service';
import { Web3Service } from './services/web3.service';

@Module({
  controllers: [BlockchainController],
  providers: [BlockchainService, NFTService, Web3Service],
  exports: [BlockchainService, NFTService],
})
export class BlockchainModule {}