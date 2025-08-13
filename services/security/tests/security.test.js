    const request = require('supertest')
    const express = require('express')
    const mongoose = require('mongoose')
    require('dotenv').config()

    const { authLimiter } = require('../middlewares/rateLimiter')
    const { checkDuplicateIP, tableIPs } = require('../middlewares/ipChecker')
    const logSuspicious = require('../middlewares/logSuspicious')
    const SuspiciousLog = require('../models/SuspiciousLog')
    const { getGeoLocation } = require('../utils/geoIP')
    const fraud = require('../services/fraudDetection.service')
    const ctrl = require('../controllers/security.controller')

    // Mock services for scan
    jest.mock('../services/cheatScanner.service', () => ({
    queueScan: jest.fn(() => true),
    status: jest.fn(() => ({ progress: 100 }))
    }))
    jest.mock('../services/fraudDetection.service', () => ({
    ...jest.requireActual('../services/fraudDetection.service'),
    runDetection: jest.fn(() => true),
    status: jest.fn(() => ({ running: false }))
    }))
    jest.mock('../services/aiScanner.worker', () => ({
    enqueue: jest.fn(() => true),
    status: jest.fn(() => ({ queue: 0 }))
    }))

    const app = express()
    app.use(express.json())

    // Routes for middleware tests
    app.post('/login', authLimiter, (req, res) => res.status(200).json({ message: 'ok' }))
    app.post('/check-ip', checkDuplicateIP, (req, res) => res.status(200).json({ message: 'ip ok' }))

    // Routes for controller tests
    app.get('/health', ctrl.health)
    app.post('/log', ctrl.createLog)
    app.get('/logs', ctrl.getLogs)
    app.get('/logs/:id', ctrl.getLogById)
    app.get('/stats', ctrl.stats)
    app.post('/scan', ctrl.triggerScan)
    app.get('/scan/status', ctrl.scanStatus)
    app.post('/ips/block', ctrl.blockIp)
    app.delete('/ips/:ip', ctrl.unblockIp)
    app.get('/ips', ctrl.listBlockedIps)

    beforeAll(async () => {
    await mongoose.connect(process.env.MONGO_URI)
    })

    afterAll(async () => {
    await mongoose.connection.db.dropDatabase()
    await mongoose.disconnect()
    })

    // 🛡️ Rate Limiter
    describe('🛡️ Rate Limiter', () => {
    it('should allow 5 requests', async () => {
        for (let i = 0; i < 5; i++) {
        const res = await request(app).post('/login')
        expect(res.statusCode).toBe(200)
        }
    })
    it('should block the 6th request', async () => {
        const res = await request(app).post('/login')
        expect(res.statusCode).toBe(429)
    })
    })

    // 🌐 Duplicate IP Checker
    describe('🌐 Duplicate IP Checker', () => {
    it('should block if IP is in tableIPs', async () => {
        tableIPs.add('::ffff:127.0.0.1')
        const res = await request(app).post('/check-ip')
        expect(res.statusCode).toBe(403)
    })
    it('should allow unique IPs', async () => {
        tableIPs.clear()
        const res = await request(app).post('/check-ip')
        expect(res.statusCode).toBe(200)
    })
    })

    // 📝 Suspicious Logger
    describe('📝 Suspicious Logger', () => {
    it('should log a suspicious action to DB', async () => {
        const fakeReq = { headers: {}, socket: { remoteAddress: '1.2.3.4' } }
        await logSuspicious(fakeReq, 'test log')
        const logs = await SuspiciousLog.find({ reason: 'test log' })
        expect(logs.length).toBeGreaterThan(0)
    })
    it('should handle missing userId', async () => {
        const fakeReq = { headers: {}, socket: { remoteAddress: '5.6.7.8' } }
        await logSuspicious(fakeReq, 'log without user')
        const log = await SuspiciousLog.findOne({ ip: '5.6.7.8' })
        expect(log.userId).toBeFalsy()
    })
    })

    // 🌍 GeoIP Utility
    describe('🌍 GeoIP Utility', () => {
    it('should return geo info for valid IP', () => {
        const result = getGeoLocation('8.8.8.8')
        expect(result).toHaveProperty('country')
    })
    it('should return null for invalid IP', () => {
        const result = getGeoLocation('999.999.999.999')
        expect(result).toBeNull()
    })
    })

    // 🧠 Fraud Detection Algorithms
    describe('🧠 Fraud Detection Algorithms', () => {
    it('detects frequent partner', async () => {
        const history = [
        { players: ['u1', 'p1'] },
        { players: ['u1', 'p1'] },
        { players: ['u1', 'p2'] },
        { players: ['u1', 'p1'] },
        { players: ['u1', 'p1'] }
        ]
        const result = await fraud.isPartnerRepeatedTooOften('u1', 'p1', history)
        expect(result).toBe(true)
    })
    it('detects suspicious win rate', async () => {
        const stats = { wins: 18, losses: 1 }
        const result = await fraud.isWinRateSuspicious(stats)
        expect(result).toBe(true)
    })
    it('detects repeated bids', async () => {
        const logs = [{ bid: '1H' }, { bid: '1H' }, { bid: '1H' }]
        const result = await fraud.isActionPatternUnusual(logs)
        expect(result).toBe(true)
    })
    it('detects too-consistent bid timing', async () => {
        const result = await fraud.isBidTimingTooConsistent([1000, 1050, 990, 1010])
        expect(result).toBe(true)
    })
    it('detects suspicious geolocation spread', async () => {
        const result = await fraud.isGeoLocationSuspicious([
        { country: 'IL' }, { country: 'IL' }, { country: 'DE' }, { country: 'IN' }
        ])
        expect(result).toBe(true)
    })
    it('detects rare partner change', async () => {
        const result = await fraud.isPartnerChangeRare(['a', 'a', 'a', 'a'])
        expect(result).toBe(true)
    })
    it('detects streaky win/loss history', async () => {
        const result = await fraud.isRoundWinLossTooStreaky(['W', 'W', 'W', 'W', 'W', 'W'])
        expect(result).toBe(true)
    })
    })

    // 🔍 API Controller Tests
    describe('🔍 API Controller', () => {
    it('should return health status', async () => {
        const res = await request(app).get('/health')
        expect(res.statusCode).toBe(200)
        expect(res.body).toHaveProperty('ok', true)
    })
    it('should create and retrieve logs', async () => {
        const res1 = await request(app).post('/log').send({ reason: 'api log test', ip: '9.9.9.9' })
        expect(res1.statusCode).toBe(201)
        const res2 = await request(app).get('/logs')
        expect(res2.statusCode).toBe(200)
        expect(res2.body.items.length).toBeGreaterThan(0)
    })
    it('should return stats', async () => {
        const res = await request(app).get('/stats')
        expect(res.statusCode).toBe(200)
        expect(res.body).toHaveProperty('total')
    })
    it('should trigger scan', async () => {
        const res = await request(app).post('/scan').send({ scope: 'recent' })
        expect(res.statusCode).toBe(202)
    })
    it('should return scan status', async () => {
        const res = await request(app).get('/scan/status')
        expect(res.statusCode).toBe(200)
        expect(res.body).toHaveProperty('cheatScanner')
    })
    it('should block and unblock IP', async () => {
        const res1 = await request(app).post('/ips/block').send({ ip: '123.45.67.89' })
        expect(res1.statusCode).toBe(201)
        const res2 = await request(app).delete('/ips/123.45.67.89')
        expect(res2.statusCode).toBe(200)
    })
    it('should list blocked IPs', async () => {
        const res = await request(app).get('/ips')
        expect(res.statusCode).toBe(200)
        expect(res.body).toHaveProperty('items')
    })
    })
