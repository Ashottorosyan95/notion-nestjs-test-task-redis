import { Test, TestingModule } from '@nestjs/testing';
import { ArticlesService } from './articles.service';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Article } from './entities/article.entity';
import { UsersService } from 'src/users/users.service';

describe('ArticlesService', () => {
  let service: ArticlesService;

  // Mock dependencies
  const mockCacheManager = {
    get: jest.fn(),
    set: jest.fn(),
    del: jest.fn(),
  };

  const mockRedisClient = {
    get: jest.fn(),
    set: jest.fn(),
    del: jest.fn(),
  };

  const mockArticleRepository = {
    create: jest.fn(),
    save: jest.fn(),
    delete: jest.fn(),
    createQueryBuilder: jest.fn(),
  };

  const mockUsersService = {
    findOneById: jest.fn(),
  };

  beforeAll(() => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ArticlesService,
        { provide: CACHE_MANAGER, useValue: mockCacheManager },
        { provide: 'REDIS_CLIENT', useValue: mockRedisClient },
        { provide: getRepositoryToken(Article), useValue: mockArticleRepository },
        { provide: UsersService, useValue: mockUsersService },
      ],
    }).compile();
  
    service = module.get<ArticlesService>(ArticlesService);
  
    jest.spyOn(service as any, 'invalidateArticleCache').mockResolvedValue(undefined);
  
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // Crate tests
  it('should throw error if user not found', async () => {
    mockUsersService.findOneById.mockResolvedValue(null);

    await expect(
      service.create({ title: 'Test Title', description: 'Test Description' }, { userId: 1 }),
    ).rejects.toThrow('Failed to create article');

    expect(mockUsersService.findOneById).toHaveBeenCalledWith(1);
  });

  it('should create an article successfully', async () => {
    const user = { id: 1, email: 'user@example.com', name: 'John' };
    const dto = { title: 'Test Article', description: 'This is a test' };
    const savedArticle = { id: 1, ...dto, author: user };
  
    mockUsersService.findOneById.mockResolvedValue(user);
    mockArticleRepository.create.mockReturnValue({ ...dto, author: user });
    mockArticleRepository.save.mockResolvedValue(savedArticle);
  
    const result = await service.create(dto, { userId: user.id });
  
    expect(mockUsersService.findOneById).toHaveBeenCalledWith(user.id);
    expect(mockArticleRepository.create).toHaveBeenCalledWith({ ...dto, author: user });
    expect(mockArticleRepository.save).toHaveBeenCalled();
  
    expect(result).toEqual({
      success: true,
      message: "Article created successfully",
      data: {
        id: savedArticle.id,
        title: savedArticle.title,
        description: savedArticle.description,
      },
    });
  });

  // Test that the findAll method returns paginated articles correctly,
  // applying filters (authorId, publishedFrom, publishedTo) to the query,
  // and uses the repository's query builder with proper pagination and filtering.
  // Also verifies the returned result structure including success flag, data array, count,
  it('should return paginated articles with filters applied', async () => {
    // Arrange: prepare test data and mocks
    const user = { id: 1, email: 'user@example.com', name: 'John' };
    const articles = [
      { id: 1, title: 'Article 1', description: 'Desc 1', publishedAt: new Date('2023-01-01'), author: user },
      { id: 2, title: 'Article 2', description: 'Desc 2', publishedAt: new Date('2023-02-01'), author: user },
    ];
    const count = 2;
    const page = 1;
    const limit = 10;
  
    // Mock the createQueryBuilder and its chained methods
    const mockQueryBuilder: any = {
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      getManyAndCount: jest.fn().mockResolvedValue([articles, count]),
    };
  
    jest.spyOn(service['articleRepository'], 'createQueryBuilder').mockReturnValue(mockQueryBuilder);
  
    // Act: call the findAll method with filters
    const filters = { authorId: user.id, publishedFrom: new Date('2023-01-01'), publishedTo: new Date('2023-12-31') };
    const result = await service.findAll(page, limit, filters);
  
    // Assert: verify the expected results and method calls
    expect(service['articleRepository'].createQueryBuilder).toHaveBeenCalledWith('article');
    expect(mockQueryBuilder.leftJoinAndSelect).toHaveBeenCalledWith('article.author', 'author');
    expect(mockQueryBuilder.andWhere).toHaveBeenCalledTimes(3);
    expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith('author.id = :authorId', { authorId: user.id });
    expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith('article.publishedAt >= :publishedFrom', { publishedFrom: filters.publishedFrom });
    expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith('article.publishedAt <= :publishedTo', { publishedTo: filters.publishedTo });
    expect(mockQueryBuilder.skip).toHaveBeenCalledWith((page - 1) * limit);
    expect(mockQueryBuilder.take).toHaveBeenCalledWith(limit);
  
    expect(result).toEqual({
      success: true,
      data: articles,
      count,
      page,
      pageCount: Math.ceil(count / limit),
    });
  });

  // findOne - should fetch the article from the database and cache it if not present in cache
  it('should fetch article from DB and cache it if not in cache', async () => {
    const article = {
      id: 1,
      title: 'DB Article',
      description: 'Description',
      publishedAt: new Date(),
      author: { id: 1, name: 'Author' },
    };
    const expectedResult = { success: true, article };

    mockCacheManager.get.mockResolvedValue(null);

    const mockQueryBuilder: any = {
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      getOne: jest.fn().mockResolvedValue(article),
    };

    jest.spyOn(service['articleRepository'], 'createQueryBuilder').mockReturnValue(mockQueryBuilder);
    mockCacheManager.set.mockResolvedValue(undefined);

    const result = await service.findOne(1);

    expect(service['articleRepository'].createQueryBuilder).toHaveBeenCalledWith('article');
    expect(mockQueryBuilder.leftJoinAndSelect).toHaveBeenCalledWith('article.author', 'author');
    expect(mockQueryBuilder.where).toHaveBeenCalledWith('article.id = :id', { id: 1 });
    expect(mockQueryBuilder.select).toHaveBeenCalledWith([
      'article.id',
      'article.title',
      'article.description',
      'article.publishedAt',
      'author.id',
      'author.name',
    ]);
    expect(mockQueryBuilder.getOne).toHaveBeenCalled();
    expect(mockCacheManager.set).toHaveBeenCalledWith('article_1', expectedResult, expect.any(Object));
    expect(result).toEqual(expectedResult);
  });

  // Testing the update method to ensure it properly updates an article,
  // clears the related cache entries, and returns the expected success response.
  // Also tests that errors during the update process are handled correctly.
  it('should update an article successfully and clear cache', async () => {
    const articleId = 1;
    const existingArticle: Article = {
      id: articleId,
      title: 'Old Title',
      description: 'Old Description',
      publishedAt: new Date(),
      author: {
        id: 1,
        name: 'John',
        email: 'john@example.com',
        password: 'hashedpassword',
        createdAt: new Date(),
        refreshToken: null,
        articles: [],
      },
    };
    const updateDto = { title: 'New Title', description: 'New Description' };
    const updatedArticle = { ...existingArticle, ...updateDto };

    // Mock findOne to return existing article
    jest.spyOn(service, 'findOne').mockResolvedValue({ success: true, article: existingArticle });

    // Mock repository.save to return updated article
    mockArticleRepository.save.mockResolvedValue(updatedArticle);

    // Mock cacheManager.del and invalidateArticleCache
    mockCacheManager.del.mockResolvedValue(undefined);
    jest.spyOn(service as any, 'invalidateArticleCache').mockResolvedValue(undefined);

    const result = await service.update(articleId, updateDto);

    expect(service.findOne).toHaveBeenCalledWith(articleId);
    expect(mockArticleRepository.save).toHaveBeenCalledWith(expect.objectContaining(updateDto));
    expect(mockCacheManager.del).toHaveBeenCalledWith(`article_${articleId}`);
    expect(service['invalidateArticleCache']).toHaveBeenCalled();

    expect(result).toEqual({
      success: true,
      message: 'Article updated successfully',
      data: updatedArticle,
    });
  });

  it('should throw error if findOne fails', async () => {
    const articleId = 1;
    const updateDto = { title: 'New Title' };

    jest.spyOn(service, 'findOne').mockRejectedValue(new Error('Not found'));

    await expect(service.update(articleId, updateDto)).rejects.toThrow('Not found');

    expect(mockArticleRepository.save).not.toHaveBeenCalled();
  });

  // Verifies that the article is deleted by ID and associated cache entries are properly cleared.
  // Confirms that the service returns a successful deletion response.
  it('should delete an article and clear cache successfully', async () => {
    const articleId = 1;
  
    // Mock repository.delete to resolve successfully
    mockArticleRepository.delete.mockResolvedValue({ affected: 1 });
  
    // Mock cacheManager.del and invalidateArticleCache to resolve
    mockCacheManager.del.mockResolvedValue(undefined);
    jest.spyOn(service as any, 'invalidateArticleCache').mockResolvedValue(undefined);
  
    const result = await service.remove(articleId);
  
    expect(mockArticleRepository.delete).toHaveBeenCalledWith(articleId);
    expect(mockCacheManager.del).toHaveBeenCalledWith(`article_${articleId}`);
    expect(service['invalidateArticleCache']).toHaveBeenCalled();
  
    expect(result).toEqual({
      success: true,
      message: 'Article deleted successfully',
    });
  });
  
  it('should throw error if deletion fails', async () => {
    const articleId = 1;
  
    // Mock delete to throw an error
    mockArticleRepository.delete.mockRejectedValue(new Error('Deletion failed'));
  
    await expect(service.remove(articleId)).rejects.toThrow('Deletion failed');
  
    expect(mockCacheManager.del).not.toHaveBeenCalled();
  });
});
