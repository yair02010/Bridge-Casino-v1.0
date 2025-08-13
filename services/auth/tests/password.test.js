    process.env.NODE_ENV = 'test'

    const request = require('supertest')
    const mongoose = require('mongoose')
    const bcrypt = require('bcrypt')
    const { app } = require('../index')
    const User = require('../models/User')
    const RefreshToken = require('../models/RefreshToken')

    const baseUrl = '/api/auth'

    beforeAll(async () => {
    await mongoose.connect(process.env.MONGO_URI)
    })

    afterAll(async () => {
    await mongoose.connection.close()
    })

    beforeEach(async () => {
    await User.deleteMany({})
    await RefreshToken.deleteMany({})
    })

    it('forgot-password returns 200 and sets reset token when user exists', async () => {
    const password = await bcrypt.hash('Aa123456!', 10)
    const email = `fp_${Date.now()}@example.com`
    await User.create({
        fullName: 'FP',
        username: `fp_${Date.now()}`,
        email, password, country: 'Israel', isVerified: true
    })
    const res = await request(app).post(`${baseUrl}/forgot-password`).send({ email })
    expect(res.statusCode).toBe(200)
    const u = await User.findOne({ email })
    expect(u.resetPasswordToken).toBeDefined()
    expect(u.resetPasswordExpires).toBeDefined()
    })

    it('forgot-password returns 200 even if email not found', async () => {
    const res = await request(app).post(`${baseUrl}/forgot-password`).send({ email: `none_${Date.now()}@example.com` })
    expect(res.statusCode).toBe(200)
    })

    it('reset-password succeeds with valid token and revokes refresh tokens', async () => {
    const password = await bcrypt.hash('Aa123456!', 10)
    const email = `rp_${Date.now()}@example.com`
    const user = await User.create({
        fullName: 'RP',
        username: `rp_${Date.now()}`,
        email, password, country: 'Israel', isVerified: true
    })
    user.resetPasswordToken = 'validtoken'
    user.resetPasswordExpires = Date.now() + 60 * 60 * 1000
    await user.save()
    await RefreshToken.create({ userId: user._id, token: 't1', expiresAt: new Date(Date.now() + 7*864e5) })
    await RefreshToken.create({ userId: user._id, token: 't2', expiresAt: new Date(Date.now() + 7*864e5) })

    const res = await request(app).post(`${baseUrl}/reset-password`).send({
        token: 'validtoken',
        newPassword: 'NewPass1!'
    })
    expect(res.statusCode).toBe(200)
    expect(res.body.message).toBe('Password has been reset')

    const updated = await User.findById(user._id)
    expect(updated.resetPasswordToken).toBeUndefined()

    const tokens = await RefreshToken.find({ userId: user._id })
    expect(tokens.every(t => t.revokedAt)).toBe(true)
    })

    it('reset-password fails with invalid/expired token', async () => {
    const password = await bcrypt.hash('Aa123456!', 10)
    const email = `rp2_${Date.now()}@example.com`
    const user = await User.create({
        fullName: 'RP2',
        username: `rp2_${Date.now()}`,
        email, password, country: 'Israel', isVerified: true
    })
    user.resetPasswordToken = 'expired'
    user.resetPasswordExpires = Date.now() - 1000
    await user.save()

    const res = await request(app).post(`${baseUrl}/reset-password`).send({
        token: 'expired',
        newPassword: 'NewPass1!'
    })
    expect(res.statusCode).toBe(400)
    expect(res.body.message).toBe('Invalid or expired reset token')
    })
