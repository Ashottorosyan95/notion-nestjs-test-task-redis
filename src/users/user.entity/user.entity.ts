import { Exclude } from 'class-transformer';
import { Article } from 'src/articles/entities/article.entity';
import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    CreateDateColumn,
    OneToMany
} from 'typeorm';

@Entity()
export class User {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  name: string;

  @Column({ unique: true })
  email: string;

  @Column()
  @Exclude()
  password: string;

  @CreateDateColumn()
  createdAt: Date;

  @Column({ type: 'text', nullable: true })
  @Exclude()
  refreshToken: string | null;

  @OneToMany(() => Article, article => article.author)
  articles: Article[];
}
