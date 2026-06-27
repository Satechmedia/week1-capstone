import request from 'supertest';
import { app, registerUser, nextBvn, auth } from './helpers';
import { User } from '../src/models/User';
import { Wallet } from '../src/models/Wallet';

describe('Auth & Registration', () => {
  it('registers a user, creates a wallet, and returns tokens', async () => {
    const bvn = nextBvn();
    const res = await request(app).post('/api/auth/register').send({
      fullName: 'Ada Lovelace',
      email: 'ada@example.com',
      password: 'Password123',
      pin: '1234',
      bvn,
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.email).toBe('ada@example.com');
    expect(res.body.data.user.accountNo).toMatch(/^\d{10}$/);
    expect(res.body.data.user.isKYCValidated).toBe(false);
    // BVN must be masked, never returned in plaintext.
    expect(res.body.data.user.bvn).not.toBe(bvn);
    expect(res.body.data.user.bvn).toMatch(/\*+\d{4}$/);
    expect(res.body.data.tokens.accessToken).toBeTruthy();
    expect(res.body.data.tokens.refreshToken).toBeTruthy();

    // Wallet auto-created with default limits.
    const wallet = await Wallet.findOne({ userId: res.body.data.user.userId });
    expect(wallet).not.toBeNull();
    expect(wallet!.balance).toBe(0);
    expect(wallet!.debitLimit).toBe(50000);
    expect(wallet!.creditLimit).toBe(100000);
  });

  it('persists the BVN encrypted (AES), not in plaintext', async () => {
    const bvn = nextBvn();
    await request(app).post('/api/auth/register').send({
      fullName: 'Crypto Test',
      email: 'crypto@example.com',
      password: 'Password123',
      pin: '1234',
      bvn,
    });
    const user = await User.findOne({ email: 'crypto@example.com' }).lean();
    expect(user!.bvnEncrypted).toBeTruthy();
    expect(user!.bvnEncrypted).not.toContain(bvn);
    expect(user!.bvnEncrypted).toContain(':');
    // Password & PIN stored as hashes, never plaintext.
    expect(user!.passwordHash).not.toBe('Password123');
    expect(user!.pinHash).not.toBe('1234');
  });

  it('rejects duplicate email', async () => {
    await registerUser({ email: 'dupe@example.com' });
    const res = await request(app).post('/api/auth/register').send({
      fullName: 'Dupe',
      email: 'dupe@example.com',
      password: 'Password123',
      pin: '1234',
      bvn: nextBvn(),
    });
    expect(res.status).toBe(409);
  });

  it('rejects duplicate BVN', async () => {
    const bvn = nextBvn();
    await registerUser({ email: 'first@example.com', bvn });
    const res = await request(app).post('/api/auth/register').send({
      fullName: 'Second',
      email: 'second@example.com',
      password: 'Password123',
      pin: '1234',
      bvn,
    });
    expect(res.status).toBe(409);
  });

  it('validates input: weak password, bad BVN, short PIN', async () => {
    const res = await request(app).post('/api/auth/register').send({
      fullName: 'X',
      email: 'not-an-email',
      password: 'weak',
      pin: '12',
      bvn: '123',
    });
    expect(res.status).toBe(400);
    expect(res.body.errors.length).toBeGreaterThan(0);
  });

  it('logs in with correct credentials and rejects wrong password', async () => {
    await registerUser({ email: 'login@example.com', password: 'Password123' });

    const ok = await request(app)
      .post('/api/auth/login')
      .send({ email: 'login@example.com', password: 'Password123' });
    expect(ok.status).toBe(200);
    expect(ok.body.data.tokens.accessToken).toBeTruthy();

    const bad = await request(app)
      .post('/api/auth/login')
      .send({ email: 'login@example.com', password: 'WrongPass1' });
    expect(bad.status).toBe(401);
  });

  it('protects routes without a valid token', async () => {
    const res = await request(app).get('/api/users/me');
    expect(res.status).toBe(401);

    const bad = await request(app).get('/api/users/me').set(auth('garbage.token.here'));
    expect(bad.status).toBe(401);
  });

  it('refreshes tokens with a valid refresh token', async () => {
    const u = await registerUser({ email: 'refresh@example.com' });
    const refreshToken = u.body.data.tokens.refreshToken;
    const res = await request(app).post('/api/auth/refresh').send({ refreshToken });
    expect(res.status).toBe(200);
    expect(res.body.data.tokens.accessToken).toBeTruthy();
  });
});
