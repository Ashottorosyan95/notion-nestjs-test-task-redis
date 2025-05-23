import { Test, TestingModule } from '@nestjs/testing';
import { UsersService } from './users.service';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from './user.entity/user.entity';

describe('UsersService', () => {
  let service: UsersService;

  // Mock repository with Jest functions
  let repo: {
    findOne: jest.Mock;
    save: jest.Mock;
    find: jest.Mock;
    delete: jest.Mock;
  };

  beforeAll(() => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  beforeEach(async () => {
    // Initialize all mocked repo methods as jest.fn()
    repo = {
      findOne: jest.fn(),
      save: jest.fn(),
      find: jest.fn(),
      delete: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        {
          provide: getRepositoryToken(User),
          useValue: repo,
        },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('currantUser', () => {
    it('should return success and user data if user found', async () => {
      const user = { id: 1, email: 'test@example.com', name: 'John' } as User;

      // Tell TypeScript findOne is definitely defined using !
      repo.findOne!.mockResolvedValue(user);

      const result = await service.currantUser(1);

      expect(repo.findOne).toHaveBeenCalledWith({ where: { id: 1 } });
      expect(result).toEqual({
        success: true,
        data: user,
      });
    });

    it('should throw error if user not found', async () => {
      repo.findOne!.mockResolvedValue(null);

      await expect(service.currantUser(999)).rejects.toThrow('User not found');
    });
  });
});
