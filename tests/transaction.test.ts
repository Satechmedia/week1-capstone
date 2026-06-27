import request from 'supertest';
import { app, registerAndVerify, auth } from './helpers';

describe('Transaction history', () => {
  it('lists the wallet transactions newest-first with pagination', async () => {
    const u = await registerAndVerify({ email: 'tx@example.com' });
    await request(app).post('/api/wallets/fund').set(auth(u.accessToken)).send({ amount: 1000 });
    await request(app).post('/api/wallets/fund').set(auth(u.accessToken)).send({ amount: 2000 });
    await request(app)
      .post('/api/wallets/withdraw')
      .set(auth(u.accessToken))
      .send({ amount: 500, pin: u.pin, bankCode: '058', accountNumber: '0123456789', accountName: 'Jane Doe' });

    const res = await request(app)
      .get('/api/transactions?page=1&limit=10')
      .set(auth(u.accessToken));

    expect(res.status).toBe(200);
    expect(res.body.data.items.length).toBe(3);
    expect(res.body.data.pagination.total).toBe(3);
    // Newest first => most recent is the withdrawal.
    expect(res.body.data.items[0].type).toBe('WITHDRAWAL');
  });

  it('filters by transaction type', async () => {
    const u = await registerAndVerify({ email: 'txfilter@example.com' });
    await request(app).post('/api/wallets/fund').set(auth(u.accessToken)).send({ amount: 1000 });
    await request(app)
      .post('/api/wallets/withdraw')
      .set(auth(u.accessToken))
      .send({ amount: 200, pin: u.pin, bankCode: '058', accountNumber: '0123456789', accountName: 'Jane Doe' });

    const res = await request(app)
      .get('/api/transactions?type=FUNDING')
      .set(auth(u.accessToken));

    expect(res.status).toBe(200);
    expect(res.body.data.items.every((t: any) => t.type === 'FUNDING')).toBe(true);
  });

  it('requires authentication', async () => {
    const res = await request(app).get('/api/transactions');
    expect(res.status).toBe(401);
  });
});
