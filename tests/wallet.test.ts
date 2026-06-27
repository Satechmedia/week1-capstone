import request from 'supertest';
import { app, registerAndVerify, auth } from './helpers';

async function fund(token: string, amount: number) {
  return request(app).post('/api/wallets/fund').set(auth(token)).send({ amount });
}

describe('Wallet — funding', () => {
  it('funds the wallet and records a FUNDING transaction', async () => {
    const u = await registerAndVerify({ email: 'fund1@example.com' });
    const res = await fund(u.accessToken, 5000);

    expect(res.status).toBe(201);
    expect(res.body.data.wallet.balance).toBe(5000);
    expect(res.body.data.transaction.type).toBe('FUNDING');
    expect(res.body.data.transaction.direction).toBe('CREDIT');
    expect(res.body.data.transaction.balanceAfter).toBe(5000);
  });

  it('rejects non-positive amounts (input validation)', async () => {
    const u = await registerAndVerify({ email: 'fund2@example.com' });
    const res = await fund(u.accessToken, -100);
    expect(res.status).toBe(400);
  });

  it('enforces the daily credit limit', async () => {
    const u = await registerAndVerify({ email: 'fund3@example.com' });
    // Default credit limit is 100000.
    const ok = await fund(u.accessToken, 100000);
    expect(ok.status).toBe(201);
    const over = await fund(u.accessToken, 1);
    expect(over.status).toBe(422);
    expect(over.body.message).toMatch(/credit limit/i);
  });
});

describe('Wallet — transfers', () => {
  it('transfers between two KYC-verified wallets', async () => {
    const sender = await registerAndVerify({ email: 'snd@example.com' });
    const recipient = await registerAndVerify({ email: 'rcv@example.com' });
    await fund(sender.accessToken, 10000);

    const res = await request(app)
      .post('/api/wallets/transfer')
      .set(auth(sender.accessToken))
      .send({ recipientAccountNo: recipient.accountNo, amount: 2500, pin: sender.pin });

    expect(res.status).toBe(201);
    expect(res.body.data.wallet.balance).toBe(7500);
    expect(res.body.data.transaction.type).toBe('TRANSFER_OUT');

    // Recipient received the credit.
    const recvWallet = await request(app).get('/api/wallets/me').set(auth(recipient.accessToken));
    expect(recvWallet.body.data.wallet.balance).toBe(2500);
  });

  it('rejects transfer with a wrong PIN', async () => {
    const sender = await registerAndVerify({ email: 'pin1@example.com', pin: '1234' });
    const recipient = await registerAndVerify({ email: 'pin2@example.com' });
    await fund(sender.accessToken, 5000);

    const res = await request(app)
      .post('/api/wallets/transfer')
      .set(auth(sender.accessToken))
      .send({ recipientAccountNo: recipient.accountNo, amount: 1000, pin: '9999' });
    expect(res.status).toBe(401);
  });

  it('rejects transfer with insufficient balance', async () => {
    const sender = await registerAndVerify({ email: 'insuf@example.com' });
    const recipient = await registerAndVerify({ email: 'insuf2@example.com' });
    await fund(sender.accessToken, 500);

    const res = await request(app)
      .post('/api/wallets/transfer')
      .set(auth(sender.accessToken))
      .send({ recipientAccountNo: recipient.accountNo, amount: 1000, pin: sender.pin });
    expect(res.status).toBe(422);
    expect(res.body.message).toMatch(/insufficient/i);
  });

  it('rejects transfer to your own account', async () => {
    const u = await registerAndVerify({ email: 'self@example.com' });
    await fund(u.accessToken, 5000);
    const res = await request(app)
      .post('/api/wallets/transfer')
      .set(auth(u.accessToken))
      .send({ recipientAccountNo: u.accountNo, amount: 1000, pin: u.pin });
    expect(res.status).toBe(400);
  });

  it('rejects transfer to a non-existent account', async () => {
    const u = await registerAndVerify({ email: 'ghost@example.com' });
    await fund(u.accessToken, 5000);
    const res = await request(app)
      .post('/api/wallets/transfer')
      .set(auth(u.accessToken))
      .send({ recipientAccountNo: '0000000000', amount: 1000, pin: u.pin });
    expect(res.status).toBe(404);
  });
});

describe('Wallet — withdrawals & limits', () => {
  it('withdraws to an external bank account', async () => {
    const u = await registerAndVerify({ email: 'wd1@example.com' });
    await fund(u.accessToken, 8000);

    const res = await request(app)
      .post('/api/wallets/withdraw')
      .set(auth(u.accessToken))
      .send({
        amount: 3000,
        pin: u.pin,
        bankCode: '058',
        accountNumber: '0123456789',
        accountName: 'Jane Doe',
      });

    expect(res.status).toBe(201);
    expect(res.body.data.wallet.balance).toBe(5000);
    expect(res.body.data.transaction.type).toBe('WITHDRAWAL');
    expect(res.body.data.transaction.direction).toBe('DEBIT');
  });

  it('enforces the daily debit limit across debits', async () => {
    const u = await registerAndVerify({ email: 'wd2@example.com' });
    // Credit limit 100000, so fund up to it; debit limit is 50000.
    await fund(u.accessToken, 100000);

    const first = await request(app)
      .post('/api/wallets/withdraw')
      .set(auth(u.accessToken))
      .send({ amount: 50000, pin: u.pin, bankCode: '058', accountNumber: '0123456789', accountName: 'Jane Doe' });
    expect(first.status).toBe(201);

    const second = await request(app)
      .post('/api/wallets/withdraw')
      .set(auth(u.accessToken))
      .send({ amount: 1, pin: u.pin, bankCode: '058', accountNumber: '0123456789', accountName: 'Jane Doe' });
    expect(second.status).toBe(422);
    expect(second.body.message).toMatch(/debit limit/i);
  });
});
