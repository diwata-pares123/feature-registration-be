import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { HealthModule } from './health/health.module';
import { SupabaseModule } from './supabase/supabase.module';

// --- YOUR MIGRATED WORK ---
import { UsersModule } from './users/users.module'; 

@Module({
  imports: [
    HealthModule,      // Template's required CI/CD check
    SupabaseModule,    // Template's Supabase wrapper
    UsersModule,       // YOUR feature! Connected exactly as before.
  ],
  controllers: [AppController], // Kept for template compatibility
  providers: [AppService],      // Kept for template compatibility
})
export class AppModule {}