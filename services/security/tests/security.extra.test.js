    const request = require('supertest')
    const express = require('express')
    const mongoose = require('mongoose')
    require('dotenv').config()

    const ctrl = require('../controllers/security.controller')
    const rateLimiter = require('../middlewares/rateLimiter')
    const ScanResult = require('../models/ScanResult')
    const SecurityAlert = require('../models/SecurityAlert')
    const SuspiciousLog = require('../models/SuspiciousLog')

    const app = express()
    app.use(express.json())

    app.get('/scan/results', ctrl.listScanResults)
    app.get('/scan/results/:id', ctrl.getScanResultById)
    app.post('/alerts', ctrl.createAlert)
    app.get('/alerts', ctrl.listAlerts)
    app.patch('/alerts/:id/read', ctrl.markAlertRead)
    app.post('/ips/block', rateLimiter, ctrl.blockIp)
    app.get('/logs/:id', ctrl.getLogById)

    beforeAll(async () => {
    await mongoose.connect(process.env.MONGO_URI)
    await mongoose.connection.db.dropDatabase()

    await ScanResult.create({ scope: 'recent', payload: {}, status: 'done' })
    await SuspiciousLog.create({
        reason: 'test log',
        ip: '1.1.1.1',
        meta: {}
    })
    })

    afterAll(async () => {
    await mongoose.connection.db.dropDatabase()
    await mongoose.disconnect()
    })

    describe('📄 Scan Results API', () => {
    let scanId
    it('should list scan results', async () => {
        const res = await request(app).get('/scan/results')
        expect(res.statusCode).toBe(200)
        expect(Array.isArray(res.body.items)).toBe(true)
        if (res.body.items.length > 0) {
        scanId = res.body.items[0]._id || res.body.items[0].id
        }
    })

    it('should get scan result by id', async () => {
        if (!scanId) return
        const res = await request(app).get(`/scan/results/${scanId}`)
        expect(res.statusCode).toBe(200)
    })

    it('should return 404 for invalid scan id', async () => {
        const res = await request(app).get('/scan/results/65b123456789abcd12345678')
        expect(res.statusCode).toBe(404)
    })
    })

    describe('🚨 Alerts API', () => {
    let alertId

    it('should create a new alert', async () => {
        const res = await request(app).post('/alerts').send({
        severity: 'high',
        type: 'test',
        message: 'alert message',
        ip: '2.2.2.2'
        })
        expect(res.statusCode).toBe(201)
        alertId = res.body.id
    })

    it('should list alerts', async () => {
        const res = await request(app).get('/alerts')
        expect(res.statusCode).toBe(200)
        expect(Array.isArray(res.body.items)).toBe(true)
    })

    it('should mark alert as read', async () => {
        if (!alertId) return
        const res = await request(app).patch(`/alerts/${alertId}/read`)
        expect(res.statusCode).toBe(200)
        expect(res.body.status).toBe('read')
    })

    it('should return 404 when marking non-existing alert', async () => {
        const res = await request(app).patch('/alerts/65b123456789abcd12345678/read')
        expect(res.statusCode).toBe(404)
    })
    })

    describe('📝 Logs API', () => {
    it('should get log by id', async () => {
        const log = await SuspiciousLog.findOne({})
        const res = await request(app).get(`/logs/${log._id}`)
        expect(res.statusCode).toBe(200)
        expect(res.body._id).toBe(log._id.toString())
    })

    it('should return 404 for non-existing log id', async () => {
        const res = await request(app).get('/logs/65b123456789abcd12345678')
        expect(res.statusCode).toBe(404)
    })
    })

    describe('🌐 IP Blocking API', () => {
    it('should block an IP', async () => {
        const res = await request(app).post('/ips/block').send({ ip: '3.3.3.3' })
        expect(res.statusCode).toBe(201)
        expect(res.body.ip).toBe('3.3.3.3')
    })

    it('should return 400 when IP is missing', async () => {
        const res = await request(app).post('/ips/block').send({})
        expect(res.statusCode).toBe(400)
    })
    })
