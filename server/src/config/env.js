import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const isTest = process.env.NODE_ENV === 'test';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  CLIENT_ORIGIN: z.string().default('http://localhost:5173'),
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),

  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),

  JWT_ACCESS_SECRET: z.string().min(16, 'JWT_ACCESS_SECRET must be at least 16 chars'),
  JWT_REFRESH_SECRET: z.string().min(16, 'JWT_REFRESH_SECRET must be at least 16 chars'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
  COOKIE_SECURE: z
    .string()
    .transform((v) => v === 'true')
    .default('false'),
  COOKIE_SAME_SITE: z.enum(['lax', 'strict', 'none']).default('lax'),

  QR_TOKEN_SECRET: z.string().min(16, 'QR_TOKEN_SECRET must be at least 16 chars'),
  QR_TOKEN_TTL_SECONDS: z.coerce.number().int().min(60).max(1800).default(300),
  HANDOVER_OTP_TTL_SECONDS: z.coerce.number().int().min(60).max(1800).default(300),

  PAYMENT_MODE: z.enum(['test', 'production']).default('test'),
  RAZORPAY_KEY_ID: z.string().default('rzp_test_placeholder'),
  RAZORPAY_KEY_SECRET: z.string().default('demo_test_razorpay_secret_only'),
  RAZORPAY_WEBHOOK_SECRET: z.string().default('demo_test_webhook_secret_only'),

  FCM_ENABLED: z
    .string()
    .transform((v) => v === 'true')
    .default('false'),
  FCM_PROJECT_ID: z.string().optional().default(''),
  FCM_CLIENT_EMAIL: z.string().optional().default(''),
  FCM_PRIVATE_KEY: z.string().optional().default(''),
});

const rawEnv = {
  ...process.env,
  DATABASE_URL:
    process.env.DATABASE_URL ||
    (isTest ? 'postgresql://postgres:postgres@localhost:5432/dadi_dada_drop_test?schema=public' : ''),
  JWT_ACCESS_SECRET:
    process.env.JWT_ACCESS_SECRET || (isTest ? 'test-access-secret-key-min-32-chars!!' : ''),
  JWT_REFRESH_SECRET:
    process.env.JWT_REFRESH_SECRET || (isTest ? 'test-refresh-secret-key-min-32-chars!' : ''),
  QR_TOKEN_SECRET:
    process.env.QR_TOKEN_SECRET || (isTest ? 'test-qr-token-secret-min-32-chars!!!!' : ''),
};

const parsed = envSchema.safeParse(rawEnv);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  throw new Error('Environment validation failed. Please check server/.env against .env.example');
}

export const env = parsed.data;
export const allowedOrigins = env.CLIENT_ORIGIN.split(',').map((s) => s.trim()).filter(Boolean);
