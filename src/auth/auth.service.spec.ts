import { Test, TestingModule } from '@nestjs/testing';
import { AuthService } from './auth.service';
import { UsersService } from 'src/users/users.service';
import { JwtService } from '@nestjs/jwt';
import { RefreshTokenService } from './tokens/token.service';
import { UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';

describe('AuthService', () => {
  let service: AuthService;

  // Mock dependencies
  const usersServiceMock = {
    findOneByEmail: jest.fn(),
    create: jest.fn(),
  };

  const jwtServiceMock = {
    sign: jest.fn(),
  };

  const refreshTokenServiceMock = {
    generateTokens: jest.fn(),
    validateRefreshToken: jest.fn(),
    clearRefreshToken: jest.fn(),
  };

  beforeAll(() => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UsersService, useValue: usersServiceMock },
        { provide: JwtService, useValue: jwtServiceMock },
        { provide: RefreshTokenService, useValue: refreshTokenServiceMock },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
    jest.clearAllMocks();
  });

  // Register tests
  it('should throw UnauthorizedException if user already exists during register', async () => {
    usersServiceMock.findOneByEmail.mockResolvedValue({ id: 1, email: 'test@example.com' });

    await expect(
      service.register({ email: 'test@example.com', password: 'Passw0rd!', name: 'John' }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('should create a new user if not exists during register', async () => {
    usersServiceMock.findOneByEmail.mockResolvedValue(null);
    usersServiceMock.create.mockResolvedValue({
      id: 1,
      email: 'new@example.com',
      password: 'hashedPassword',
      name: 'John',
    });

    const result = await service.register({
      email: 'new@example.com',
      password: 'Passw0rd!',
      name: 'John',
    });

    expect(usersServiceMock.findOneByEmail).toHaveBeenCalledWith('new@example.com');
    expect(usersServiceMock.create).toHaveBeenCalled();
    expect(result).toEqual({
      success: true,
      message: 'User created successfully',
    });
  });

  // Login tests
  it('should return null if email does not exist during login validation', async () => {
    usersServiceMock.findOneByEmail.mockResolvedValue(null);

    const result = await service.validateUser({
      email: 'notfound@example.com',
      password: 'wrongpass',
    });

    expect(result).toBeNull();
  });

  it('should return user (without password) if credentials are valid during login validation', async () => {
    const userFromDb = {
      id: 1,
      email: 'user@example.com',
      password: await bcrypt.hash('Passw0rd!', 10),
      name: 'John',
    };

    usersServiceMock.findOneByEmail.mockResolvedValue(userFromDb);

    const result = await service.validateUser({
      email: 'user@example.com',
      password: 'Passw0rd!',
    });

    expect(result).toEqual({
      id: userFromDb.id,
      email: userFromDb.email,
      name: userFromDb.name,
    });
  });

  it('should return tokens if login is successful', async () => {
    const user = { id: 1, email: 'user@example.com' };

    refreshTokenServiceMock.generateTokens.mockResolvedValue({
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
    });

    const result = await service.login(user);

    expect(result).toEqual({
      success: true,
      access_token: 'access-token',
      refresh_token: 'refresh-token',
    });
  });

   // Refresh token tests
   it('should return new access token on successful refresh', async () => {
    // Mock user object returned from validateRefreshToken
    const mockUser = { id: 1, email: 'user@example.com' };

    // Setup mocks
    refreshTokenServiceMock.validateRefreshToken.mockResolvedValue(mockUser);
    jwtServiceMock.sign.mockReturnValue('new-access-token');

    const result = await service.refresh({
      userId: mockUser.id,
      refresh_token: 'valid-refresh-token',
    });

    expect(refreshTokenServiceMock.validateRefreshToken).toHaveBeenCalledWith(
      mockUser.id,
      'valid-refresh-token',
    );
    expect(jwtServiceMock.sign).toHaveBeenCalledWith(
      { email: mockUser.email, sub: mockUser.id },
      { secret: process.env.JWT_SECRET, expiresIn: '15m' },
    );
    expect(result).toEqual({ access_token: 'new-access-token' });
  });

  it('should throw error if refresh token is invalid', async () => {
    // Simulate error thrown by validateRefreshToken
    refreshTokenServiceMock.validateRefreshToken.mockRejectedValue(
      new Error('Invalid refresh token'),
    );

    await expect(
      service.refresh({ userId: 1, refresh_token: 'invalid-token' }),
    ).rejects.toThrow('Invalid refresh token');
  });

  // Logout test
  it('should call clearRefreshToken and return success message on logout', async () => {
    refreshTokenServiceMock.clearRefreshToken.mockResolvedValue(undefined);

    const result = await service.logout(1);

    expect(refreshTokenServiceMock.clearRefreshToken).toHaveBeenCalledWith(1);
    expect(result).toEqual({
      success: true,
      message: 'Log out successfully',
    });
  });
});
