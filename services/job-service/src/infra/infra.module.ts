import { Global, Module } from '@nestjs/common';

import { MongoService } from './mongo.service';
import { RabbitService } from './rabbit.service';
import { RedisService } from './redis.service';

@Global()
@Module({
  providers: [MongoService, RedisService, RabbitService],
  exports: [MongoService, RedisService, RabbitService],
})
export class InfraModule {}
