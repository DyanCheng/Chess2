import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { SepayController } from './sepay.controller';
import { SepayService } from './sepay.service';

@Module({
  imports: [AuthModule],
  controllers: [SepayController],
  providers: [SepayService],
})
export class SepayModule {}
