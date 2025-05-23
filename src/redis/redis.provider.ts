import { Provider } from '@nestjs/common';
import Redis from 'ioredis';

const redis = new Redis({
  host: 'localhost',
  port: 6379,
});

export const redisProvider: Provider = {
  provide: 'REDIS_CLIENT',
  useValue: redis,
};