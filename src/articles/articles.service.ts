import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { CreateArticleDto } from './dto/create-article.dto';
import { UpdateArticleDto } from './dto/update-article.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { Article } from './entities/article.entity';
import { Repository } from 'typeorm';
import { UsersService } from 'src/users/users.service';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import Redis from 'ioredis';

@Injectable()
export class ArticlesService {
  constructor(
    @Inject(CACHE_MANAGER) private cacheManager: Cache,
    @Inject('REDIS_CLIENT') private readonly redisClient: Redis,
    @InjectRepository(Article)
    private readonly articleRepository: Repository<Article>,
    private usersService: UsersService,
  ) {}

  // create article
  async create(dto: CreateArticleDto, user: any) {
    try {
      const fullUser = await this.usersService.findOneById(user.userId);
  
      if (!fullUser) {
        throw new Error('User not found');
      }

      await this.invalidateArticleCache();

      const article = this.articleRepository.create({
        ...dto,
        author: fullUser,
      });
  
      const savedArticle = await this.articleRepository.save(article);
  
      // exclude author before return
      const { author, ...articleWithoutAuthor } = savedArticle;
  
      return {
        success: true,
        message: "Article created successfully",
        data: articleWithoutAuthor
      };
    } catch (error) {
      console.error('Error creating article:', error.message);
      throw new Error('Failed to create article');
    }
  }

  async findAll(
    page = 1,
    limit = 10,
    filters?: { authorId?: number; publishedFrom?: Date; publishedTo?: Date },
  ): Promise<{ success: boolean, data: Article[]; count: number; page: number; pageCount: number }> {
    const hasFilters = !!(filters?.authorId || filters?.publishedFrom || filters?.publishedTo);
    const cacheKey = hasFilters
      ? null
      : `articles:page_${page}`;
  
    try {
      if (cacheKey) {
        const cached = await this.cacheManager.get<{
          success: boolean,
          data: Article[],
          count: number,
          page: number,
          pageCount: number
        }>(cacheKey);
        
        if (cached) {
          return cached;
        }
      }
  
      const query = this.articleRepository.createQueryBuilder('article')
        .leftJoinAndSelect('article.author', 'author');
  
      if (filters?.authorId) {
        query.andWhere('author.id = :authorId', { authorId: filters.authorId });
      }
      if (filters?.publishedFrom) {
        query.andWhere('article.publishedAt >= :publishedFrom', { publishedFrom: filters.publishedFrom });
      }
      if (filters?.publishedTo) {
        query.andWhere('article.publishedAt <= :publishedTo', { publishedTo: filters.publishedTo });
      }
  
      query.skip((page - 1) * limit).take(limit);
  
      const [data, count] = await query.getManyAndCount();
      const pageCount = Math.ceil(count / limit);
  
      const result = {
        success: true,
        data,
        count,
        page,
        pageCount,
      };
  
      if (cacheKey) {
        await this.cacheManager.set(cacheKey, result, { ttl: 60 } as any);
      }
  
      return result;
    } catch (error) {
      console.error('Error in findAll articles:', error);
      throw error;
    }
  }
  
  async findOne(id: number): Promise<{ success: boolean; article: Article }> {
    const cacheKey = `article_${id}`;
    try {
      const cached = await this.cacheManager.get<{ success: boolean, article: Article }>(cacheKey);
      
      if (cached) {
        return cached;
      }

      const article = await this.articleRepository
        .createQueryBuilder('article')
        .leftJoinAndSelect('article.author', 'author')
        .where('article.id = :id', { id })
        .select([
          'article.id',
          'article.title',
          'article.description',
          'article.publishedAt',
          'author.id',
          'author.name',
        ])
        .getOne();
  
      if (!article) {
        throw new NotFoundException(`Article with id ${id} not found`);
      }

      const result = {
        success: true,
        article,
      };

      await this.cacheManager.set(cacheKey, result, { ttl: 60 } as any);

      return result;
    } catch (error) {
      console.error('Error in get article:', error);
      throw error;
    }
  }

  async update(id: number, updateArticleDto: UpdateArticleDto): Promise<{ success: boolean; message: string; data: Article }> {
    try {
      const { article } = await this.findOne(id);
      Object.assign(article, updateArticleDto);
      const updatedArticle = await this.articleRepository.save(article);
  
      await this.cacheManager.del(`article_${id}`);
      await this.invalidateArticleCache();
  
      return {
        success: true,
        message: "Article updated successfully",
        data: updatedArticle,
      };
    } catch (error) {
      console.error('Error in update article:', error);
      throw error;
    }
  }

  async remove(id: number): Promise<{ success: boolean; message: string }> {
    try {
      await this.articleRepository.delete(id);

      await this.cacheManager.del(`article_${id}`);
      await this.invalidateArticleCache();

      return {
        success: true,
        message: "Article deleted successfully",
      }
    } catch (error) {
      console.error('Error in remove article:', error);
      throw error;
    }
  }

  private async invalidateArticleCache() {
    const keys = await this.redisClient.keys('articles:page_*');
    if (keys.length > 0) {
      await Promise.all(keys.map(key => this.cacheManager.del(key)));
    }
  }
}
