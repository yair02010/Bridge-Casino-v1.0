    process.env.NODE_ENV = 'test'

    const request = require('supertest')
    const mongoose = require('mongoose')
    const bcrypt = require('bcrypt')
    const jwt = require('jsonwebtoken')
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

    const makeAuthHeader = (userId, role = 'player') => {
    const token = jwt.sign({ id: userId.toString(), role }, process.env.JWT_SECRET, { expiresIn: '15m' })
    return `Bearer ${token}`
    }

    it('requests code, confirms with correct code + oldPassword, revokes tokens and changes password', async () => {
    const email = `cp_${Date.now()}@example.com`
    const passwordHash = await bcrypt.hash('Aa123456!', 10)
    const user = await User.create({
        fullName: 'CP',
        username: `cp_${Date.now()}`,
        email,
        password: passwordHash,
        country: 'Israel',
        isVerified: true
    })

    await RefreshToken.create({ userId: user._id, token: 'r1', expiresAt: new Date(Date.now() + 7*864e5) })
    await RefreshToken.create({ userId: user._id, token: 'r2', expiresAt: new Date(Date.now() + 7*864e5) })

    const reqRes = await request(app)
        .post(`${baseUrl}/change-password/request`)
        .set('Authorization', makeAuthHeader(user._id))
        .send()
    expect(reqRes.statusCode).toBe(200)

    const withCode = await User.findById(user._id)
    expect(withCode.changePasswordCode).toBeDefined()

    const confirmRes = await request(app)
        .post(`${baseUrl}/change-password/confirm`)
        .set('Authorization', makeAuthHeader(user._id))
        .send({ oldPassword: 'Aa123456!', newPassword: 'NewPass1!', code: withCode.changePasswordCode })

    expect(confirmRes.statusCode).toBe(200)
    expect(confirmRes.body.message).toBe('Password changed successfully')

    const tokens = await RefreshToken.find({ userId: user._id })
    expect(tokens.every(t => t.revokedAt)).toBe(true)

    const fresh = await User.findById(user._id)
    const okOld = await bcrypt.compare('Aa123456!', fresh.password)
    const okNew = await bcrypt.compare('NewPass1!', fresh.password)
    expect(okOld).toBe(false)
    expect(okNew).toBe(true)
    })

    it('fails confirm with wrong code', async () => {
    const email = `cp2_${Date.now()}@example.com`
    const passwordHash = await bcrypt.hash('Aa123456!', 10)
    const user = await User.create({
        fullName: 'CP2',
        username: `cp2_${Date.now()}`,
        email,
        password: passwordHash,
        country: 'Israel',
        isVerified: true
    })

    await request(app).post(`${baseUrl}/change-password/request`).set('Authorization', makeAuthHeader(user._id)).send()
    const res = await request(app)
        .post(`${baseUrl}/change-password/confirm`)
        .set('Authorization', makeAuthHeader(user._id))
        .send({ oldPassword: 'Aa123456!', newPassword: 'NewPass1!', code: '000000' })

    expect(res.statusCode).toBe(400)
    expect(res.body.message).toBe('Invalid or expired code')
    })

    it('fails confirm with wrong old password', async () => {
    const email = `cp3_${Date.now()}@example.com`
    const passwordHash = await bcrypt.hash('Aa123456!', 10)
    const user = await User.create({
        fullName: 'CP3',
        username: `cp3_${Date.now()}`,
        email,
        password: passwordHash,
        country: 'Israel',
        isVerified: true
    })

    const reqRes = await request(app).post(`${baseUrl}/change-password/request`).set('Authorization', makeAuthHeader(user._id)).send()
    expect(reqRes.statusCode).toBe(200)
    const withCode = await User.findById(user._id)

    const res = await request(app)
        .post(`${baseUrl}/change-password/confirm`)
        .set('Authorization', makeAuthHeader(user._id))
        .send({ oldPassword: 'WrongPass1!', newPassword: 'NewPass1!', code: withCode.changePasswordCode })

    expect(res.statusCode).toBe(401)
    expect(res.body.message).toBe('Incorrect old password')
    })

    it('fails validation for weak new password', async () => {
    const email = `cp4_${Date.now()}@example.com`
    const passwordHash = await bcrypt.hash('Aa123456!', 10)
    const user = await User.create({
        fullName: 'CP4',
        username: `cp4_${Date.now()}`,
        email,
        password: passwordHash,
        country: 'Israel',
        isVerified: true
    })

    const reqRes = await request(app).post(`${baseUrl}/change-password/request`).set('Authorization', makeAuthHeader(user._id)).send()
    expect(reqRes.statusCode).toBe(200)
    const withCode = await User.findById(user._id)

    const res = await request(app)
        .post(`${baseUrl}/change-password/confirm`)
        .set('Authorization', makeAuthHeader(user._id))
        .send({ oldPassword: 'Aa123456!', newPassword: 'weakpass', code: withCode.changePasswordCode })

    expect(res.statusCode).toBe(400)
    expect(res.body.message).toBe('Validation failed')
    })

    it('requires auth for both request and confirm', async () => {
    const reqRes = await request(app).post(`${baseUrl}/change-password/request`).send()
    expect(reqRes.statusCode).toBe(401)

    const confRes = await request(app).post(`${baseUrl}/change-password/confirm`).send({ oldPassword: 'Aa123456!', newPassword: 'NewPass1!', code: '123456' })
    expect(confRes.statusCode).toBe(401)
    })
