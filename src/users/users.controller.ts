import {
  Controller,
  Post,
  Get,
  Query,
  Body,
  Headers,
  HttpCode,
  HttpStatus,
  UseInterceptors,
  UploadedFiles,
  BadRequestException,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { AnyFilesInterceptor } from '@nestjs/platform-express';
import { UsersService } from './users.service';
import { CreateProfileDto, UserRole } from './dto/create-profile.dto';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('check-user')
  async checkUser(
    @Query('email') email: string,
    @Query('phone') phone: string,
  ) {
    if (!email && !phone) return { available: true };

    const conflict = await this.usersService.checkUserExists(email, phone);

    if (conflict === 'email') {
      throw new ConflictException('This email address is already registered.');
    }
    if (conflict === 'phone') {
      throw new ConflictException('This phone number is already registered.');
    }

    return { available: true };
  }

  @Post('profile')
  @HttpCode(HttpStatus.CREATED)
  @UseInterceptors(AnyFilesInterceptor())
  async createProfile(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    @Body() body: any,
    @UploadedFiles() files: Array<Express.Multer.File>,
  ) {
    const supabase_uuid = body.user_id;
    if (!supabase_uuid)
      throw new BadRequestException('user_id from Supabase is required');
    if (!body.email)
      throw new BadRequestException('Email is required for profile creation');

    const dto = new CreateProfileDto();
    dto.full_name = body.full_name;
    dto.email = body.email;
    dto.phone_number = body.phone_number;
    dto.role = body.role as UserRole;
    dto.terms_accepted_at = body.terms_accepted_at;

    // 🆕 Updated Address mapping
    dto.street_address = body.street_address;
    dto.city = body.city;
    dto.province = body.province;
    
    dto.postal_code = body.postal_code;
    dto.date_of_birth = body.date_of_birth;
    dto.gender = body.gender;
    dto.emergency_contact_name = body.emergency_contact_name;
    dto.emergency_contact_number = body.emergency_contact_number;

    const upload = async (
      file: Express.Multer.File | undefined,
      type: string,
    ) => {
      if (!file) return undefined;
      const url = await this.usersService.uploadFile(file, supabase_uuid, type);
      return url ?? undefined;
    };

    if (files && files.length > 0) {
      if (dto.role === UserRole.DRIVER) {
        const licenseFront = files.find(
          (f) => f.fieldname === 'driverLicenseFront',
        );
        const licenseBack = files.find(
          (f) => f.fieldname === 'driverLicenseBack',
        );
        const vehicleFile = files.find((f) => f.fieldname === 'vehicleFile');
        const selfieFile = files.find((f) => f.fieldname === 'selfieFile');

        dto.driver_license_front_url = await upload(
          licenseFront,
          'license-front',
        );
        dto.driver_license_back_url = await upload(licenseBack, 'license-back');
        dto.vehicle_orcr_url = await upload(vehicleFile, 'orcr');
        dto.selfie_url = await upload(selfieFile, 'selfie');
      }

      if (dto.role === UserRole.OPERATOR) {
        const dtiFile = files.find((f) => f.fieldname === 'dtiFile');
        const permitFile = files.find((f) => f.fieldname === 'permitFile');
        const proofFile = files.find((f) => f.fieldname === 'proofFile');

        dto.dti_url = await upload(dtiFile, 'dti');
        dto.mayors_permit_url = await upload(permitFile, 'permit');
        dto.proof_of_address_url = await upload(proofFile, 'proof-address');
      }
    }

    return this.usersService.createProfile(supabase_uuid, dto);
  }

  @Get('profile')
  async getProfile(@Headers('authorization') authHeader: string) {
    if (!authHeader)
      throw new BadRequestException('Missing Authorization header');

    const profile = await this.usersService.getProfileByToken(authHeader);

    if (!profile)
      throw new NotFoundException('Profile does not exist for this user');

    return { statusCode: 200, data: profile };
  }
}