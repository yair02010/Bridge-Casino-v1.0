    process.env.NODE_ENV = 'test'

    const request = require('supertest')
    const mongoose = require('mongoose')
    const bcrypt = require('bcrypt')
    const jwt = require('jsonwebtoken')
    const { app } = require('../index')
    const User = require('../models/User')

    const baseUrl = '/api/auth'

    const authHeader = (id, role='player') =>
    `Bearer ${jwt.sign({ id: id.toString(), role }, process.env.JWT_SECRET, { expiresIn: '15m' })}`

    beforeAll(async () => { await mongoose.connect(process.env.MONGO_URI) })
    afterAll(async () => { await mongoose.connection.close() })
    beforeEach(async () => { await User.deleteMany({}) })

    it('GET /me returns current user for authenticated user', async () => {
    const u = await User.create({
        fullName: 'Me User',
        username: `me_${Date.now()}`,
        email: `me_${Date.now()}@example.com`,
        password: await bcrypt.hash('Aa123456!', 10),
        country: 'Israel',
        isVerified: true
    })
    const res = await request(app).get(`${baseUrl}/me`).set('Authorization', authHeader(u._id))
    expect(res.statusCode).toBe(200)
    expect(res.body.user.email).toBe(u.email)
    expect(res.body.user.password).toBeUndefined()
    })

    it('GET /me requires auth', async () => {
    const res = await request(app).get(`${baseUrl}/me`)
    expect(res.statusCode).toBe(401)
    })

    it('GET /admin/users forbidden for player', async () => {
    const u = await User.create({
        fullName: 'Player',
        username: `pl_${Date.now()}`,
        email: `pl_${Date.now()}@example.com`,
        password: await bcrypt.hash('Aa123456!', 10),
        country: 'Israel',
        isVerified: true,
        role: 'player'
    })
    const res = await request(app).get(`${baseUrl}/admin/users`).set('Authorization', authHeader(u._id, 'player'))
    expect(res.statusCode).toBe(403)
    expect(res.body.message).toBe('Forbidden')
    })

    it('GET /admin/users allowed for admin', async () => {
    const admin = await User.create({
        fullName: 'Admin',
        username: `ad_${Date.now()}`,
        email: `ad_${Date.now()}@example.com`,
        password: await bcrypt.hash('Aa123456!', 10),
        country: 'Israel',
        isVerified: true,
        role: 'admin'
    })
    const res = await request(app).get(`${baseUrl}/admin/users`).set('Authorization', authHeader(admin._id, 'admin'))
    expect(res.statusCode).toBe(200)
    expect(Array.isArray(res.body.users)).toBe(true)
    })
