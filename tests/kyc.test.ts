import request from 'supertest';
import { app, registerUser, auth } from './helpers';

describe('KYC compliance', () => {
  it('verifies KYC with the matching BVN and flips the flag', async () => {
    const u = await registerUser({ email: 'kyc@example.com' });
    expect(u.body.data.user.isKYCValidated).toBe(false);

    const res = await request(app)
      .post('/api/kyc/verify')
      .set(auth(u.accessToken))
      .send({ bvn: u.bvn });

    expect(res.status).toBe(200);
    expect(res.body.data.user.isKYCValidated).toBe(true);
  });

  it('rejects KYC when the BVN does not match the one on record', async () => {
    const u = await registerUser({ email: 'kyc2@example.com' });
    const wrong = u.bvn === '22200000274' ? '22200000411' : '22200000274';
    const res = await request(app)
      .post('/api/kyc/verify')
      .set(auth(u.accessToken))
      .send({ bvn: wrong });
    expect(res.status).toBe(400);
  });

  it('requires authentication for KYC', async () => {
    const res = await request(app).post('/api/kyc/verify').send({ bvn: '22200011122' });
    expect(res.status).toBe(401);
  });

  it('blocks wallet operations until KYC is complete', async () => {
    const u = await registerUser({ email: 'nokyc@example.com' });
    const res = await request(app)
      .post('/api/wallets/fund')
      .set(auth(u.accessToken))
      .send({ amount: 1000 });
    expect(res.status).toBe(403);
    expect(res.body.message).toMatch(/KYC/i);
  });
});
