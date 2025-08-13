    require('dotenv').config()
    const csv = v => (v || '').split(',').map(s => s.trim()).filter(Boolean)

    module.exports = {
    PORT: process.env.PORT || 5000,
    MONGO_URI: process.env.MONGO_URI,
    BASE_URL: process.env.BASE_URL,
    CORS_ALLOWED_ORIGINS: csv(process.env.CORS_ALLOWED_ORIGINS),
    JWT_SECRET: process.env.JWT_SECRET,
    JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '15m',
    LOG_LEVEL: process.env.LOG_LEVEL || 'info',
    NODE_ENV: process.env.NODE_ENV || 'development'
    }
