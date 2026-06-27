# 💳 FinWallet — Secure Wallet API (Fintech Engineering Week 4 Capstone)

A secure digital **wallet system accessible via API**, implementing the Week 4
"Security and Fraud Prevention" capstone requirements: robust authentication,
KYC compliance, AES encryption of sensitive data, credit/debit limits, and the
core wallet operations — **funding, intra-wallet transfers, and external
withdrawals** — plus a bundled web frontend.

Built with **Express + TypeScript + Mongoose (local MongoDB)**.

---

## ✅ Capstone requirements coverage

| Requirement (from the brief) | Implementation |
| --- | --- |
| Wallet system accessible via API | REST API under `/api` (Express) |
| ERM schema: Users, Wallets, Transactions | `src/models/{User,Wallet,Transaction}.ts` — fields match the diagram |
| Robust authentication (OAuth2/JWT) | JWT access + refresh tokens, Bearer auth middleware |
| Input validation | Zod schemas on every endpoint (`src/validation/schemas.ts`) |
| Sensitive data encryption using **AES** | BVN encrypted with **AES-256-CBC + random IV** (`src/utils/crypto.ts`) |
| Data hashing | Passwords & transaction PIN hashed with bcrypt; BVN SHA-256 for lookups |
| Customer registration + **KYC compliance** | `/auth/register` then `/kyc/verify`; wallet ops blocked until KYC done |
| Credit & debit limits | Rolling 24h credit/debit limits enforced per wallet |
| Intra-wallet transfers | `/wallets/transfer` (PIN + limit + balance checks) |
| External withdrawals | `/wallets/withdraw` (PIN + limit + balance checks) |
| Funding | `/wallets/fund` (credit-limit checks) |
| View / interface / frontend | Single-page app served from `/public` |

---

## 🗄️ Data model (matches the ERM diagram)

**Users**: `UserId, FullName, PasswordHash, Email, BVN, IsKYCValidated,
AccountNo, CreatedAt, LastUpdatedAt, PIN`
**Wallets**: `WalletId, UserId, Balance, DebitLimit, CreditLimit, CreatedAt,
LastUpdatedAt`
**Transactions**: `Id, WalletId, Amount, Type, Date, Description, CreatedAt,
LastUpdatedAt`

> Security note: `BVN` is stored **AES-encrypted** (`bvnEncrypted`) with a
> SHA-256 `bvnHash` for uniqueness checks; `PasswordHash` and `PIN` are bcrypt
> hashes. None of these are ever returned by the API (BVN is masked).

---

## 🚀 Getting started

### Prerequisites
- Node.js 18+ (tested on v22)
- MongoDB running locally on `mongodb://127.0.0.1:27017`
  (`brew services start mongodb-community`)

### Install & configure
```bash
npm install
cp .env.example .env     # a working .env is already included for local dev
```

### Run (development, hot reload)
```bash
npm run dev
```

### Run (production build)
```bash
npm run build
npm start
```

Then open **http://localhost:4000/** for the web interface.
API base: **http://localhost:4000/api**, health: `/api/health`.

### Seed demo data (optional)
```bash
npm run seed
```
Creates two KYC-verified demo customers:
- `alice@example.com` / `Password123` (PIN `1234`) — funded with ₦25,000
- `bob@example.com` / `Password123` (PIN `4321`)

### Run the tests
```bash
npm test
```
31 tests across auth, KYC, crypto, wallet operations, limits and transactions.
> Tests use a separate local database (`fintech_wallet_test`).

---

## 🔌 API reference

All money-movement endpoints require `Authorization: Bearer <accessToken>`
**and** a KYC-validated user.

### Auth
| Method | Path | Body | Notes |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | `fullName, email, password, pin, bvn` | Creates user + wallet |
| POST | `/api/auth/login` | `email, password` | Returns tokens |
| POST | `/api/auth/refresh` | `refreshToken` | New access/refresh pair |

### KYC
| Method | Path | Body | Notes |
| --- | --- | --- | --- |
| POST | `/api/kyc/verify` | `bvn` | Verifies BVN, enables wallet ops |

### User / Wallet
| Method | Path | Body | Notes |
| --- | --- | --- | --- |
| GET | `/api/users/me` | — | Profile + wallet (BVN masked) |
| GET | `/api/wallets/me` | — | Wallet balance & limits |
| POST | `/api/wallets/fund` | `amount, description?` | Credit (credit-limit checked) |
| POST | `/api/wallets/transfer` | `recipientAccountNo, amount, pin, description?` | Intra-wallet |
| POST | `/api/wallets/withdraw` | `amount, pin, bankCode, accountNumber, accountName, description?` | External |

### Transactions
| Method | Path | Query | Notes |
| --- | --- | --- | --- |
| GET | `/api/transactions` | `page, limit, type` | Paginated history |

### Example
```bash
# Register
curl -X POST http://localhost:4000/api/auth/register -H 'Content-Type: application/json' \
  -d '{"fullName":"Ada Lovelace","email":"ada@example.com","password":"Password123","pin":"1234","bvn":"22200011122"}'

# Verify KYC (use the accessToken from the register/login response)
curl -X POST http://localhost:4000/api/kyc/verify -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' -d '{"bvn":"22200011122"}'

# Fund
curl -X POST http://localhost:4000/api/wallets/fund -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' -d '{"amount":5000}'
```

---

## 🔐 Security & fraud-prevention features
- **AES-256-CBC** encryption of BVN with a random IV (per the slide pseudocode).
- **bcrypt** hashing of passwords and transaction PIN.
- **SHA-256** for deterministic, non-reversible BVN uniqueness lookups.
- **JWT** access/refresh authentication with Bearer middleware.
- **KYC gating** — no money movement until the customer is verified.
- **Rolling 24h credit & debit limits** per wallet (fraud control).
- **Atomic balance updates** (`findOneAndUpdate` with `$gte` guard) to prevent
  overdraft / race conditions; transfer compensates on partial failure.
- **PIN authorization** required for every debit (transfer/withdrawal).
- **Input validation** with Zod on all endpoints.
- **Helmet** security headers, **CORS**, and **rate limiting** (tight on auth).

---

## 🧱 Project structure
```
src/
  config/        env loading
  db/            mongoose connection
  models/        User, Wallet, Transaction (ERM schema)
  utils/         crypto (AES/SHA), password (bcrypt), jwt, account, present
  middleware/    auth, validate, requireKYC, errorHandler
  validation/    zod schemas
  services/      auth, kyc, wallet (business logic)
  controllers/   thin HTTP handlers
  routes/        REST routing
  scripts/       seed
  app.ts         express app factory
  server.ts      bootstrap (db connect + listen)
public/          bundled frontend (index.html, styles.css, app.js)
tests/           jest + supertest suites
```

---

## 📜 License
MIT — built for the Fintech Engineering Week 4 capstone.
