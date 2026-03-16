import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // 1. Set the Prefix (From your old work - Matches your Call Flow Diagram!)
  app.setGlobalPrefix('api/v1');

  // 2. Setup DTO Validation (From your old work - Triggers the 400 Bad Request)
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: false,
      transform: true,
    }),
  );

  // 3. Enable CORS for your Next.js frontend (From your old work)
  app.enableCors();

  // 4. Start the server
  // Added process.env.PORT so Docker/CICD can override if needed,
  // but safely defaults to your 3001 for local testing.
  const port = process.env.PORT || 3001;
  await app.listen(port);
  console.log(`🚀 Server running on http://localhost:${port}/api/v1`);
}
bootstrap();
