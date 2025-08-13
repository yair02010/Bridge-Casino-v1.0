    require('dotenv').config()
    const express = require('express')
    const mongoose = require('mongoose')
    const rateLimit = require('express-rate-limit')
    const helmet = require('helmet')
    const cors = require('cors')
    const xss = require('xss-clean')
    const hpp = require('hpp')
    const mongoSanitize = require('express-mongo-sanitize')
    const http = require('http')
    const pino = require('pino')
    const pinoHttp = require('pino-http')
    const { PORT, MONGO_URI, CORS_ALLOWED_ORIGINS, LOG_LEVEL } = require('./config/env')

    const authRoutes = require('./routes/auth.routes')
    const errorHandler = require('./middlewares/errorHandler')

    const app = express()
    const server = http.createServer(app)

    // compute at runtime (not from cached config/env export)
    const isTest = (process.env.NODE_ENV || '').toLowerCase() === 'test'

    // minimal core first
    app.use(express.json())

    // health endpoints should never fail
    let ready = false
    app.get('/healthz', (_req, res) => res.status(200).json({ status: 'ok' }))
    app.get('/readyz', (_req, res) => (ready ? res.status(200).json({ status: 'ready' }) : res.status(503).json({ status: 'not-ready' })))

    // logging (quiet in tests)
    if (!isTest) {
    const logger = pino({
        level: LOG_LEVEL || 'info',
        redact: {
        paths: [
            'req.headers.authorization',
            'req.headers.cookie',
            'req.body.password',
            'password',
            'email',
            'ip',
            'token',
            'res.headers["set-cookie"]'
        ],
        censor: '[REDACTED]'
        }
    })
    app.use(pinoHttp({ logger }))
    }

    // security middleware (skip in tests to avoid brittle behavior with Express 5 + supertest)
    if (!isTest) {
    app.use(helmet({
        crossOriginEmbedderPolicy: false,
        contentSecurityPolicy: {
        useDefaults: true,
        directives: {
            defaultSrc: ["'self'"],
            imgSrc: ["'self'", 'data:'],
            scriptSrc: ["'self'"],
            styleSrc: ["'self'", "'unsafe-inline'"],
            connectSrc: ["'self'", ...(Array.isArray(CORS_ALLOWED_ORIGINS) ? CORS_ALLOWED_ORIGINS : [])]
        }
        }
    }))
    app.use(xss())
    app.use(mongoSanitize())
    app.use(hpp())
    }

    // rate limit (disabled in tests)
    const passThrough = (_req, _res, next) => next()
    const limiter = isTest
    ? passThrough
    : rateLimit({
        windowMs: 15 * 60 * 1000,
        max: 100,
        message: 'Too many requests from this IP, please try again later'
        })
    app.use(limiter)

    // CORS (allow all in tests; restrict otherwise)
    app.use(cors({
    origin: function (origin, cb) {
        if (isTest) return cb(null, true)
        if (!origin) return cb(null, true)
        const allowed = Array.isArray(CORS_ALLOWED_ORIGINS) ? CORS_ALLOWED_ORIGINS : []
        if (allowed.includes(origin)) return cb(null, true)
        return cb(new Error('Not allowed by CORS'), false)
    },
    credentials: true
    }))

    // routes
    app.use('/api/auth', authRoutes)

    // 404 passthrough can be added here if you want
    // app.use((req, res) => res.status(404).json({ message: 'Not Found' }))

    // error handler last
    app.use(errorHandler)

    let httpServer = null

    async function start(port = PORT, uri = MONGO_URI) {
    await mongoose.connect(uri)
    httpServer = server.listen(port, () => {
        console.log(`🚀 Auth service running on port ${port}`)
    })
    ready = true
    return httpServer
    }

    async function stop() {
    ready = false
    if (httpServer) {
        await new Promise(r => httpServer.close(r))
        httpServer = null
    }
    if (mongoose.connection.readyState !== 0) {
        await mongoose.connection.close()
    }
    }

    if (require.main === module) {
    start().catch(err => console.error('❌ Server start error:', err))
    }

    module.exports = { app, start, stop }
