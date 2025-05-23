import { Module } from '@nestjs/common';
import { ArticlesService } from './articles.service';
import { ArticlesController } from './articles.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Article } from './entities/article.entity';
import { UsersModule } from 'src/users/users.module';
import { redisProvider } from 'src/redis/redis.provider';

@Module({
  imports: [
    TypeOrmModule.forFeature([Article]),
    UsersModule,
  ],
  providers: [ArticlesService, redisProvider],
  controllers: [ArticlesController],
  exports: [ArticlesService],
})
export class ArticlesModule {}
