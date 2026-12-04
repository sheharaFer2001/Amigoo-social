import { Test, TestingModule } from '@nestjs/testing';
import { AppController } from './app.controller';
import { PrismaService } from './prisma/prisma.service';

describe('AppController', () => {
  let appController: AppController;

  beforeEach(async () => {
    const mockPrismaService = {
      $queryRaw: jest.fn().mockResolvedValue([1]),
    };

    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    appController = app.get<AppController>(AppController);

    // Mock Redis ping for unit testing
    jest.spyOn((appController as any).redis, 'ping').mockResolvedValue('PONG');
  });

  afterEach(() => {
    (appController as any).redis.disconnect();
  });

  describe('checkHealth', () => {
    it('should return ok when database and redis are connected', async () => {
      const result = await appController.checkHealth();
      expect(result).toEqual({
        status: 'ok',
        database: 'connected',
        redis: 'connected',
      });
    });
  });
});