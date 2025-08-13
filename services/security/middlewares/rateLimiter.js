    // middlewares/rateLimit.js
    let rateLimit = require('express-rate-limit')
    rateLimit = rateLimit.rateLimit || rateLimit

    const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: 'Too many login attempts, try again later.' }
    })

    module.exports = { authLimiter }
