import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { UsersService } from 'src/users/users.service';
import { RegisterUserDto } from './dto/register-user.dto';
import { LoginUserDto } from './dto/login-user.dto';
import { RefreshTokenService } from './tokens/token.service';

@Injectable()
export class AuthService {
    constructor(
        private usersService: UsersService,
        private jwtService: JwtService,
        private refreshTokenService: RefreshTokenService,
    ) {}

    async validateUser(loginUserDto: LoginUserDto): Promise<any> {
        const { email, password } = loginUserDto;
        const user = await this.usersService.findOneByEmail(email);
        if (user && await bcrypt.compare(password, user.password)) {
            const { password, ...result } = user;
            return result;
        }
        return null;
    }

    async login(user: any): Promise<{ 
        success: boolean, 
        access_token: string, 
        refresh_token: string
    }> {
        try {
            const payload = { email: user.email, sub: user.id };
            const tokens = await this.refreshTokenService.generateTokens(payload);
    
            return {
                success: true,
                access_token: tokens.accessToken,
                refresh_token: tokens.refreshToken,
            };
        } catch (error) {
            console.error('Error in login user:', error);
            throw error;
        }
    }

    async register(userDto: RegisterUserDto): Promise<{ success: boolean, message: string }> {
        try {
            const existing = await this.usersService.findOneByEmail(userDto.email);
            if (existing) {
              throw new UnauthorizedException('User already exists');
            }
            const hashedPassword = await bcrypt.hash(userDto.password, 10);
            await this.usersService.create({
              ...userDto,
              password: hashedPassword,
            });
            return {
                success: true,
                message: "User created successfully"
            };
        } catch (error) {
            console.error('Error in register user:', error);
            throw error;
        }
    }

    async refresh(body: { userId: number; refresh_token: string }): Promise<{ access_token: string }> {
        try {
            const user = await this.refreshTokenService.validateRefreshToken(body.userId, body.refresh_token);
    
            const payload = { email: user.email, sub: user.id };
    
            const accessToken = this.jwtService.sign(payload, {
                secret: process.env.JWT_SECRET,
                expiresIn: '15m',
            });
    
            return { access_token: accessToken };
        } catch (error) {
            console.error('Error in refresh access token:', error);
            throw error;
        }
    }

    async logout(userId: number): Promise<{ success: boolean, message: string }> {
        await this.refreshTokenService.clearRefreshToken(userId);
        return {
            success: true,
            message: "Log out successfully"
        };
    }
}
