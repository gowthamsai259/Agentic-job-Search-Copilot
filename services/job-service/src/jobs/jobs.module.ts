import { Module } from '@nestjs/common';

import { ProvidersModule } from '../providers/providers.module';
import { JobsController } from './jobs.controller';
import { JobsService } from './jobs.service';
import { UserJobsService } from './user-jobs.service';

@Module({
  imports: [ProvidersModule],
  controllers: [JobsController],
  providers: [JobsService, UserJobsService],
  exports: [JobsService],
})
export class JobsModule {}
