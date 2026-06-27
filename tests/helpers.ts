import request from 'supertest';
import { Application } from 'express';
import { createApp } from '../src/app';

export const app: Application = createApp();

let bvnCounter = 22200000000;

/** Produce a unique valid 11-digit BVN per call. */
export function nextBvn(): string {
  bvnCounter += 137;
  return String(bvnCounter).slice(0, 11).padEnd(11, '0');
}

export interface TestUser {
  userId: string;
  email: string;
  accountNo: string;
  accessToken: string;
  bvn: string;
  pin: string;
}

export async function registerUser(overrides: Partial<{
  fullName: string;
  email: string;
  password: string;
  pin: string;
  bvn: string;
}> = {}): Promise<TestUser & { body: any }> {
  const bvn = overrides.bvn ?? nextBvn();
  const pin = overrides.pin ?? '1234';
  const payload = {
    fullName: overrides.fullName ?? 'Test User',
    email: overrides.email ?? `user_${bvn}@example.com`,
    password: overrides.password ?? 'Password123',
    pin,
    bvn,
  };
  const res = await request(app).post('/api/auth/register').send(payload);
  return {
    userId: res.body?.data?.user?.userId,
    email: payload.email,
    accountNo: res.body?.data?.user?.accountNo,
    accessToken: res.body?.data?.tokens?.accessToken,
    bvn,
    pin,
    body: res.body,
  };
}

/** Register a user and immediately complete KYC; returns auth context. */
export async function registerAndVerify(
  overrides: Parameters<typeof registerUser>[0] = {}
): Promise<TestUser> {
  const u = await registerUser(overrides);
  await request(app)
    .post('/api/kyc/verify')
    .set('Authorization', `Bearer ${u.accessToken}`)
    .send({ bvn: u.bvn });
  return u;
}

export function auth(token: string) {
  return { Authorization: `Bearer ${token}` };
}
