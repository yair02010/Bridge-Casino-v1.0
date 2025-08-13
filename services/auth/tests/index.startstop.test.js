    const request = require('supertest')
    const { app, start, stop } = require('../index')
    const mongoose = require('mongoose')

    describe('start/stop', () => {
    beforeAll(async () => {
        process.env.MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/auth_test'
        await start(0, process.env.MONGO_URI)
    })
    afterAll(async () => {
        await stop()
        if (mongoose.connection.readyState !== 0) await mongoose.connection.close()
    })
    it('GET /readyz -> 200 after start', async () => {
        const res = await request(app).get('/readyz')
        expect(res.status).toBe(200)
    })
    })
