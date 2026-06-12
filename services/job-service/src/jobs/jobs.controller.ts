import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';

import { CurrentUser } from '../common/current-user.decorator';
import { JwtAuthGuard } from '../common/jwt-auth.guard';
import { RateLimitGuard } from '../common/rate-limit.guard';
import { SearchJobsDto } from './dto';
import { JobsService } from './jobs.service';
import { UserJobsService } from './user-jobs.service';

@Controller('jobs')
export class JobsController {
  constructor(
    private readonly jobs: JobsService,
    private readonly userJobs: UserJobsService,
  ) {}

  @Get('search')
  @UseGuards(JwtAuthGuard, RateLimitGuard)
  async search(@Query() dto: SearchJobsDto) {
    const results = await this.jobs.search(dto);
    return { count: results.length, results };
  }

  @Get('saved')
  @UseGuards(JwtAuthGuard)
  async saved(@CurrentUser() userId: string) {
    return this.userJobs.list(userId, 'saved');
  }

  @Get('applied')
  @UseGuards(JwtAuthGuard)
  async applied(@CurrentUser() userId: string) {
    return this.userJobs.list(userId, 'applied');
  }

  @Get('stats')
  @UseGuards(JwtAuthGuard)
  async stats(@CurrentUser() userId: string) {
    return this.userJobs.stats(userId);
  }

  @Get(':jobId')
  @UseGuards(JwtAuthGuard)
  async byId(@Param('jobId') jobId: string) {
    return this.jobs.getById(jobId);
  }

  @Post(':jobId/save')
  @UseGuards(JwtAuthGuard)
  async save(@CurrentUser() userId: string, @Param('jobId') jobId: string) {
    return this.userJobs.setStatus(userId, jobId, 'saved');
  }

  @Post(':jobId/apply')
  @UseGuards(JwtAuthGuard)
  async apply(@CurrentUser() userId: string, @Param('jobId') jobId: string) {
    return this.userJobs.setStatus(userId, jobId, 'applied');
  }

  @Delete(':jobId')
  @UseGuards(JwtAuthGuard)
  @HttpCode(204)
  async remove(@CurrentUser() userId: string, @Param('jobId') jobId: string) {
    await this.userJobs.remove(userId, jobId);
  }
}
