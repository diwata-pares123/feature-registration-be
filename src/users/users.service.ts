import {
  Injectable,
  InternalServerErrorException,
  OnModuleInit,
} from '@nestjs/common';
import { CreateProfileDto } from './dto/create-profile.dto';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { createClient } from '@supabase/supabase-js';
import { Pool } from 'pg';

@Injectable()
export class UsersService implements OnModuleInit {
  private readonly prisma: PrismaClient;
  private readonly supabase;

  constructor() {
    const supabaseUrl = 'https://rregfrhtlmfktliijzpd.supabase.co';
    const supabaseKey =
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.SUPABASE_ANON_KEY ||
      '';
    this.supabase = createClient(supabaseUrl, supabaseKey);

    const connectionString = process.env.DATABASE_URL;

    if (!connectionString) {
      console.error('❌ ERROR: DATABASE_URL is not defined in .env');
    }

    const pool = new Pool({ connectionString });
    const adapter = new PrismaPg(pool);

    this.prisma = new PrismaClient({
      adapter,
      log: ['error', 'warn'],
    });
  }

  async onModuleInit() {
    try {
      await this.prisma.$connect();
      console.log('✅ Prisma connected successfully with PG Adapter');
    } catch (error: unknown) {
      // Use a type guard to safely access the message
      const message = error instanceof Error ? error.message : String(error);
      console.error('❌ Prisma connection failed:', message);
    }
  }

  async uploadFile(
    file: Express.Multer.File,
    userId: string,
    fileType: string,
  ): Promise<string | null> {
    if (!file) return null;
    const fileExt = file.originalname.split('.').pop();
    const fileName = `${userId}-${fileType}-${Date.now()}.${fileExt}`;

    const { error } = await this.supabase.storage
      .from('documents')
      .upload(fileName, file.buffer, {
        contentType: file.mimetype,
        upsert: true,
      });

    if (error) {
      console.error(`❌ Storage Error [${fileType}]:`, error.message);
      return null;
    }

    const { data: publicUrlData } = this.supabase.storage
      .from('documents')
      .getPublicUrl(fileName);
    return publicUrlData.publicUrl;
  }

  async checkUserExists(
    email: string,
    phoneNumber: string,
  ): Promise<'email' | 'phone' | null> {
    const user = await this.prisma.userProfile.findFirst({
      where: {
        OR: [{ email: email }, { phone_number: phoneNumber }],
      },
    });

    if (user) {
      if (user.email === email) return 'email';
      if (user.phone_number === phoneNumber) return 'phone';
    }
    return null;
  }

  async createProfile(userId: string, dto: CreateProfileDto) {
    try {
      console.log(`[DEBUG] Attempting to save user to DB: ${userId}`);

      const termsDate = dto.terms_accepted_at
        ? new Date(dto.terms_accepted_at)
        : new Date();
      const safeTermsDate = Number.isNaN(termsDate.getTime()) ? new Date() : termsDate;
      const profile = await this.prisma.userProfile.upsert({
        where: { user_id: userId },
        update: {
          full_name: dto.full_name,
          phone_number: dto.phone_number,
          
          // 🆕 Added Address Fields for Update
          street_address: dto.street_address,
          city: dto.city,
          province: dto.province,

          driver_license_front_url: dto.driver_license_front_url,
          driver_license_back_url: dto.driver_license_back_url,
          vehicle_orcr_url: dto.vehicle_orcr_url,
          selfie_url: dto.selfie_url,
          dti_url: dto.dti_url,
          mayors_permit_url: dto.mayors_permit_url,
          proof_of_address_url: dto.proof_of_address_url,
        },
        create: {
          user_id: userId,
          full_name: dto.full_name,
          email: dto.email,
          phone_number: dto.phone_number,
          role: dto.role,
          is_verified: false,
          terms_accepted_at: safeTermsDate,
          
          // 🆕 Added Address Fields for Create
          street_address: dto.street_address,
          city: dto.city,
          province: dto.province,
        },
      });

      console.log(`[DEBUG] ✅ User saved successfully!`);
      return { statusCode: 201, data: profile };
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      console.error('\n🚨 --- PRISMA CRASH REPORT --- 🚨');
      console.error(error);
      console.error('---------------------------------\n');
      throw new InternalServerErrorException(
        `Database Save Failed: ${error.message}`,
      );
    }
  }

  async getProfileByToken(authHeader: string) {
    const token = authHeader.replace('Bearer ', '').trim();
    const {
      data: { user },
      error,
    } = await this.supabase.auth.getUser(token);
    if (error || !user) return null;

    const profile = await this.prisma.userProfile.findUnique({
      where: { user_id: user.id },
    });
    if (!profile) return null;

    return {
      uid: profile.user_id,
      email: user.email,
      fullName: profile.full_name,
      phoneNumber: profile.phone_number,
      role: profile.role,
      status: profile.is_verified ? 'ACTIVE' : 'PENDING_APPROVAL',
    };
  }
}