import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { CatalogModule } from '../catalog/catalog.module';
import { UploadsModule } from '../uploads/uploads.module';
import { UsersModule } from '../users/users.module';
import { TryOnRender, TryOnRenderSchema } from './schemas/try-on-render.schema';
import { TryOnController } from './try-on.controller';
import { TryOnService } from './try-on.service';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: TryOnRender.name, schema: TryOnRenderSchema }]),
    UsersModule,
    CatalogModule,
    UploadsModule,
  ],
  controllers: [TryOnController],
  providers: [TryOnService],
})
export class TryOnModule {}
