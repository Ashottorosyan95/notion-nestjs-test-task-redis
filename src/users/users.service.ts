import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { User } from './user.entity/user.entity';
import { Repository } from 'typeorm';

@Injectable()
export class UsersService {
    constructor(
        @InjectRepository(User)
        private usersRepository: Repository<User>,
    ) {}

    async currantUser(id: number): Promise<{ success: boolean; data: User }> {
        try {
            const user = await this.findOneById(id);
        
            if (!user) {
                throw new Error('User not found');
            }

            return {
                success: true,
                data: user
            }
        } catch (error) {
          console.error('Error in remove article:', error);
          throw error;
        }
    }

    // find all users
    async findAll(): Promise<User[]> {
        return this.usersRepository.find();
    }
    
    // find user by email
    async findOneByEmail(email: string): Promise<User | null> {
        return this.usersRepository.findOneBy({ email });
    }
    
    // create user
    async create(user: Partial<User>): Promise<User> {
        const newUser = this.usersRepository.create(user);
        return this.usersRepository.save(newUser);
    }

    // updtae access token vea refreshToken
    async updateRefreshToken(userId: number, refreshToken: string | null): Promise<void> {
        await this.usersRepository.update(userId, { refreshToken });
    }

    // find user by id
    async findOneById(id: number): Promise<User | null> {
        return await this.usersRepository.findOne({ where: { id } });
    }
}
