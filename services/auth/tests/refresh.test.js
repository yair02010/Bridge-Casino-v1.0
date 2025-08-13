    process.env.NODE_ENV = 'test'

    const request = require('supertest')
    const mongoose = require('mongoose')
    const bcrypt = require('bcrypt')
    const { app } = require('../index')
    const User = require('../models/User')
    const RefreshToken = require('../models/RefreshToken')

    const baseUrl = '/api/auth'

    const createUserAndLogin = async (email) => {
    const password = await bcrypt.hash('Aa123456!', 10)
    const user = new User({
        fullName: 'Test User',
        username: `user_${Date.now()}_${Math.floor(Math.random() * 1e9)}`,
        email,
        password,
        country: 'Israel',
        isVerified: true,
        twoFactorCode: '123456',
        twoFactorExpires: Date.now() + 600000
    })
    await user.save()
    const res = await request(app).post(`${baseUrl}/2fa`).send({ email: user.email, code: '123456' })
    return { user, accessToken: res.body.token, refreshToken: res.body.refreshToken }
    }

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

    describe('🔄 Refresh / Logout Flow', () => {
    it('should refresh token and rotate old one', async () => {
        const { refreshToken } = await createUserAndLogin(`r1_${Date.now()}_${Math.floor(Math.random()*1e9)}@example.com`)
        const res1 = await request(app).post(`${baseUrl}/refresh`).send({ token: refreshToken })
        expect(res1.statusCode).toBe(200)
        expect(res1.body.accessToken).toBeDefined()
        expect(res1.body.refreshToken).toBeDefined()
        expect(res1.body.refreshToken).not.toBe(refreshToken)
    })

    it('should reject old refresh token after rotation', async () => {
        const { refreshToken } = await createUserAndLogin(`r2_${Date.now()}_${Math.floor(Math.random()*1e9)}@example.com`)
        const first = await request(app).post(`${baseUrl}/refresh`).send({ token: refreshToken })
        expect(first.statusCode).toBe(200)
        const second = await request(app).post(`${baseUrl}/refresh`).send({ token: refreshToken })
        expect(second.statusCode).toBe(401)
    })

    it('should logout and revoke refresh token', async () => {
        const { accessToken, refreshToken } = await createUserAndLogin(`r3_${Date.now()}_${Math.floor(Math.random()*1e9)}@example.com`)
        const logoutRes = await request(app).post(`${baseUrl}/logout`).set('Authorization', `Bearer ${accessToken}`).send({ token: refreshToken })
        expect(logoutRes.statusCode).toBe(200)
        const refreshRes = await request(app).post(`${baseUrl}/refresh`).send({ token: refreshToken })
        expect(refreshRes.statusCode).toBe(401)
    })

    it('should logout from all devices (logout-all)', async () => {
        const email = `multi_${Date.now()}_${Math.floor(Math.random()*1e12)}@example.com`
        const password = await bcrypt.hash('Aa123456!', 10)
        const user = await User.create({
        fullName: 'Multi Session User',
        username: `u_${Date.now()}_${Math.floor(Math.random()*1e9)}`,
        email,
        password,
        country: 'Israel',
        isVerified: true,
        twoFactorCode: '222222',
        twoFactorExpires: Date.now() + 600000
        })
        const r1 = await request(app).post(`${baseUrl}/2fa`).send({ email, code: '222222' })
        const access1 = r1.body.token
        const refresh1 = r1.body.refreshToken
        user.twoFactorCode = '333333'
        user.twoFactorExpires = Date.now() + 600000
        await user.save()
        const r2 = await request(app).post(`${baseUrl}/2fa`).send({ email, code: '333333' })
        const refresh2 = r2.body.refreshToken
        const la = await request(app).post(`${baseUrl}/logout-all`).set('Authorization', `Bearer ${access1}`).send()
        expect(la.statusCode).toBe(200)
        expect(la.body.message).toBe('Logged out from all devices')
        const rr1 = await request(app).post(`${baseUrl}/refresh`).send({ token: refresh1 })
        const rr2 = await request(app).post(`${baseUrl}/refresh`).send({ token: refresh2 })
        expect(rr1.statusCode).toBe(401)
        expect(rr2.statusCode).toBe(401)
    })
    })
