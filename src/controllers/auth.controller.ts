import { Request, Response } from 'express';
import { asyncHandler } from '../utils/asyncHandler';
import { registerUser, loginUser, refreshTokens } from '../services/auth.service';
import { presentUser } from '../utils/present';

export const register = asyncHandler(async (req: Request, res: Response) => {
  const { user, accessToken, refreshToken } = await registerUser(req.body);
  res.status(201).json({
    success: true,
    message: 'Registration successful. Complete KYC to activate wallet operations.',
    data: {
      user: presentUser(user),
      tokens: { accessToken, refreshToken },
    },
  });
});

export const login = asyncHandler(async (req: Request, res: Response) => {
  const { email, password } = req.body;
  const { user, accessToken, refreshToken } = await loginUser(email, password);
  res.json({
    success: true,
    message: 'Login successful',
    data: {
      user: presentUser(user),
      tokens: { accessToken, refreshToken },
    },
  });
});

export const refresh = asyncHandler(async (req: Request, res: Response) => {
  const { refreshToken } = req.body;
  const tokens = await refreshTokens(refreshToken);
  res.json({ success: true, message: 'Token refreshed', data: { tokens } });
});
