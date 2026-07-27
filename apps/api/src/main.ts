import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);

  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.enableCors({
    origin: configService.getOrThrow<string>('WEB_APP_URL'),
    exposedHeaders: ['X-Chat-Id'],
  });

  const port = configService.getOrThrow<number>('PORT');
  await app.listen(port);
}
bootstrap();
