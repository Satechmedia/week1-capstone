import { connectDB, disconnectDB } from '../db/connect';
import { User } from '../models/User';
import { Wallet } from '../models/Wallet';
import { Transaction } from '../models/Transaction';
import { registerUser } from '../services/auth.service';
import { verifyKYC } from '../services/kyc.service';
import { fundWallet } from '../services/wallet.service';

/**
 * Seed two demo customers so the frontend can be explored immediately.
 *   alice@example.com / Password123  (PIN 1234, BVN 22200011122) — KYC done, funded
 *   bob@example.com   / Password123  (PIN 4321, BVN 22200033344) — KYC done
 */
async function seed(): Promise<void> {
  await connectDB();

  // Clear demo collections.
  await Promise.all([
    User.deleteMany({ email: { $in: ['alice@example.com', 'bob@example.com'] } }),
  ]);
  // Remove orphaned wallets/transactions for a clean slate.
  await Transaction.deleteMany({});
  await Wallet.deleteMany({});
  await User.deleteMany({ email: { $in: ['alice@example.com', 'bob@example.com'] } });

  const alice = await registerUser({
    fullName: 'Alice Johnson',
    email: 'alice@example.com',
    password: 'Password123',
    pin: '1234',
    bvn: '22200011122',
  });
  await verifyKYC(alice.user._id.toString(), '22200011122');
  await fundWallet(alice.user._id.toString(), 25000, 'Initial demo funding');

  const bob = await registerUser({
    fullName: 'Bob Williams',
    email: 'bob@example.com',
    password: 'Password123',
    pin: '4321',
    bvn: '22200033344',
  });
  await verifyKYC(bob.user._id.toString(), '22200033344');

  // eslint-disable-next-line no-console
  console.log('Seed complete:');
  // eslint-disable-next-line no-console
  console.log(`  Alice account: ${alice.user.accountNo} (balance 25000, KYC ✓)`);
  // eslint-disable-next-line no-console
  console.log(`  Bob   account: ${bob.user.accountNo} (balance 0, KYC ✓)`);

  await disconnectDB();
}

seed().catch(async (err) => {
  // eslint-disable-next-line no-console
  console.error('Seed failed:', err);
  await disconnectDB();
  process.exit(1);
});
