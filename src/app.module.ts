import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config'; // 1. Add this import
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { HealthModule } from './health/health.module';
import { SupabaseModule } from './supabase/supabase.module';

// --- YOUR MIGRATED WORK ---
import { UsersModule } from './users/users.module';

@Module({
  imports: [
    // 2. Add ConfigModule here as the VERY FIRST import
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    HealthModule,
    SupabaseModule,
    UsersModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
