    const express = require('express');
    const rateLimit = require('express-rate-limit');

    const router = express.Router();

    const ctrl = require('../controllers/auth.controller');
    const validate = require('../middlewares/validate');
    const authMiddleware = require('../middlewares/authMiddleware');
    const requireRole = require('../middlewares/requireRole');

    const {
    registerSchema,
    loginSchema,
    twoFASchema,
    resendSchema,
    forgotSchema,
    resetSchema,
    changePasswordConfirmSchema,
    } = require('../validations/auth.validation');

    // Limits for public endpoints
    const resendLimiter = rateLimit({
    windowMs: 10 * 60 * 1000,
    max: 3,
    standardHeaders: true,
    legacyHeaders: false,
    message: 'Too many verification emails. Try again later',
    });

    const forgotLimiter = rateLimit({
    windowMs: 10 * 60 * 1000,
    max: 5,
    standardHeaders: true,
    legacyHeaders: false,
    message: 'Too many reset attempts. Try again later',
    });

    // Limit for authenticated change-password flow (per user id only)
    const changeLimiter = rateLimit({
    windowMs: 10 * 60 * 1000,
    max: 5,
    standardHeaders: true,
    legacyHeaders: false,
    message: 'Too many change attempts. Try again later',
    keyGenerator: (req) => String(req.user && (req.user.id || req.user._id || '')),
    });

    // Routes
    router.post('/register', validate(registerSchema), ctrl.register);
    router.get('/verify-email/:token', ctrl.verifyEmail);
    router.post('/resend-verification', validate(resendSchema), resendLimiter, ctrl.resendVerification);

    router.post('/login', validate(loginSchema), ctrl.login);
    router.post('/2fa', validate(twoFASchema), ctrl.verify2FA);

    router.post('/refresh', ctrl.refreshToken);
    router.post('/logout', authMiddleware, ctrl.logout);
    router.post('/logout-all', authMiddleware, ctrl.logoutAll);

    router.post('/forgot-password', validate(forgotSchema), forgotLimiter, ctrl.forgotPassword);
    router.post('/reset-password', validate(resetSchema), ctrl.resetPassword);

    router.post('/change-password/request', authMiddleware, changeLimiter, ctrl.changePasswordRequest);
    router.post(
    '/change-password/confirm',
    authMiddleware,
    validate(changePasswordConfirmSchema),
    changeLimiter,
    ctrl.changePasswordConfirm
    );

    router.get('/me', authMiddleware, ctrl.me);
    router.get('/admin/users', authMiddleware, requireRole('admin'), ctrl.listUsers);

    module.exports = router;
