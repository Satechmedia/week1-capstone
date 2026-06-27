import { Request, Response, NextFunction } from 'express';
import { ApiError } from '../utils/ApiError';

/**
 * Guard that blocks wallet operations until the customer has passed KYC.
 * Must run after `authenticate`.
 */
export function requireKYC(req: Request, _res: Response, next: NextFunction): void {
  if (!req.user) {
    next(ApiError.unauthorized());
    return;
  }
  if (!req.user.isKYCValidated) {
    next(
      ApiError.forbidden(
        'KYC verification required. Please complete KYC before performing wallet operations.'
      )
    );
    return;
  }
  next();
}
