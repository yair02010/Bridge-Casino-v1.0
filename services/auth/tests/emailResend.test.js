    process.env.NODE_ENV = 'test'

    const request = require('supertest')
    const mongoose = require('mongoose')
    const bcrypt = require('bcrypt')
    const { app } = require('../index')
    const User = require('../models/User')

    const baseUrl = '/api/auth'

    beforeAll(async () => {
    await mongoose.connect(process.env.MONGO_URI)
    })

    afterAll(async () => {
    await mongoose.connection.close()
    })

    beforeEach(async () => {
    await User.deleteMany({})
    })

    it('resends verification link for unverified user', async () => {
    const password = await bcrypt.hash('Aa123456!', 10)
    const email = `resend_${Date.now()}@example.com`
    await User.create({
        fullName: 'U',
        username: `u_${Date.now()}`,
        email,
        password,
        country: 'Israel',
        isVerified: false
    })
    const res = await request(app).post(`${baseUrl}/resend-verification`).send({ email })
    expect(res.statusCode).toBe(200)
    expect(res.body.message).toBe('Verification email resent')
    })

    it('fails when user already verified', async () => {
    const password = await bcrypt.hash('Aa123456!', 10)
    const email = `verified_${Date.now()}@example.com`
    await User.create({
        fullName: 'V',
        username: `v_${Date.now()}`,
        email,
        password,
        country: 'Israel',
        isVerified: true
    })
    const res = await request(app).post(`${baseUrl}/resend-verification`).send({ email })
    expect(res.statusCode).toBe(400)
    expect(res.body.message).toBe('Email already verified')
    })

    it('returns 404 for non-existing user', async () => {
    const res = await request(app).post(`${baseUrl}/resend-verification`).send({ email: `none_${Date.now()}@example.com` })
    expect(res.statusCode).toBe(404)
    expect(res.body.message).toBe('User not found')
    })

    it('rate limits repeated resend requests', async () => {
    const password = await bcrypt.hash('Aa123456!', 10)
    const email = `limit_${Date.now()}@example.com`
    await User.create({
        fullName: 'L',
        username: `l_${Date.now()}`,
        email,
        password,
        country: 'Israel',
        isVerified: false
    })
    await request(app).post(`${baseUrl}/resend-verification`).send({ email })
    await request(app).post(`${baseUrl}/resend-verification`).send({ email })
    const third = await request(app).post(`${baseUrl}/resend-verification`).send({ email })
    expect([200, 429]).toContain(third.statusCode)
    const fourth = await request(app).post(`${baseUrl}/resend-verification`).send({ email })
    expect(fourth.statusCode).toBe(429)
    })
