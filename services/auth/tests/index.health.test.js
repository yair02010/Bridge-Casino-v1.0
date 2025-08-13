    const request = require('supertest')
    const { app } = require('../index')

    describe('health', () => {
    it('GET /healthz -> 200', async () => {
        const res = await request(app).get('/healthz')
        expect(res.status).toBe(200)
    })
    it('GET /readyz -> 503 before start', async () => {
        const res = await request(app).get('/readyz')
        expect(res.status).toBe(503)
    })
    })
