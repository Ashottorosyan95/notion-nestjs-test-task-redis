import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { AuthService } from './auth.service';
import { RegisterUserDto } from './dto/register-user.dto';
import { LoginUserDto } from './dto/login-user.dto';

@Controller('auth')
export class AuthController {
    constructor(private authService: AuthService) {}

    // Registers a new user. 
    @Post('register')
    register(@Body() @Body() registerUserDto: RegisterUserDto) {
        return this.authService.register(registerUserDto);
    }

    // Authenticates a user and returns access and refresh tokens.
    @Post('login')
    async login(@Body() loginUserDto: LoginUserDto) {
        const user = await this.authService.validateUser(loginUserDto);
        if (!user) {
            return { message: 'Invalid credentials' };
        }
        return this.authService.login(user);
    }

    // Refreshes the access token using a valid refresh token
    @Post('refresh')
    async refresh(@Body() body: { userId: number; refresh_token: string }) {
        return this.authService.refresh(body)
    }

    //  Logs out the user by clearing the stored refresh token.
    @Post('logout')
    @HttpCode(HttpStatus.NO_CONTENT) // 204 No Content
    async logout(@Body() body: { userId: number }) {
        await this.authService.logout(body.userId);
    }
}
