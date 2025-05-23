import { Controller, Get, Request, UseGuards } from '@nestjs/common';
import { UsersService } from './users.service';
import { JwtAuthGuard } from 'src/auth/strategy/jwt-auth.guard';

@Controller('users')
export class UsersController {
    constructor(private userService: UsersService) {}

    // get logdin user details
    @UseGuards(JwtAuthGuard)
    @Get("me")
    currantUser(@Request() req) {
        return this.userService.currantUser(req.user.id);
    }

}
