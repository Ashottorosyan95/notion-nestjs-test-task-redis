import { UsersController } from './users.controller';
import { Test, TestingModule } from '@nestjs/testing';
import { UsersService } from './users.service';

describe('UsersController', () => {
  let controller: UsersController;

  const mockUsersService = {
    currantUser: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [UsersController],
      providers: [
        {
          provide: UsersService,
          useValue: mockUsersService,
        },
      ],
    }).compile();

    controller = module.get<UsersController>(UsersController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('currantUser', () => {
    it('should return current user data', async () => {
      const mockUser = { id: 1, email: 'test@example.com', name: 'John' };
      mockUsersService.currantUser.mockResolvedValue({
        success: true,
        data: mockUser,
      });

      // Simulate the req.user injected by JwtAuthGuard
      const req = { user: { id: 1 } };

      const result = await controller.currantUser(req);

      expect(mockUsersService.currantUser).toHaveBeenCalledWith(1);
      expect(result).toEqual({
        success: true,
        data: mockUser,
      });
    });
  });
});
