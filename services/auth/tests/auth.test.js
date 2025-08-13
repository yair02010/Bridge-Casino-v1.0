    const request = require('supertest')
    const mongoose = require('mongoose')
    const { app } = require('../index')
    const User = require('../models/User')
    const bcrypt = require('bcrypt')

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

    describe('Auth API', () => {
    describe('POST /register', () => {
        it('should register a user with valid data', async () => {
        const res = await request(app).post(`${baseUrl}/register`).send({
            fullName: 'Test User',
            username: 'testuser1',
            email: 'test1@example.com',
            password: 'Aa123456!',
            country: 'Israel',
            avatar: 'https://example.com/avatar.png'
        })
        expect(res.statusCode).toBe(201)
        expect(res.body.message).toBe('User registered. Verify your email.')
        })

        it('should reject duplicate email', async () => {
        await User.create({
            fullName: 'Someone',
            username: 'someone1',
            email: 'dupe@example.com',
            password: await bcrypt.hash('Aa123456!', 10),
            country: 'Israel'
        })

        const res = await request(app).post(`${baseUrl}/register`).send({
            fullName: 'Test User',
            username: 'testuser2',
            email: 'dupe@example.com',
            password: 'Aa123456!',
            country: 'Israel'
        })

        expect(res.statusCode).toBe(400)
        expect(res.body.message).toBe('Email already in use')
        })

        it('should reject duplicate username', async () => {
        await User.create({
            fullName: 'Someone',
            username: 'duplicateuser',
            email: 'unique@example.com',
            password: await bcrypt.hash('Aa123456!', 10),
            country: 'Israel'
        })

        const res = await request(app).post(`${baseUrl}/register`).send({
            fullName: 'Test User',
            username: 'duplicateuser',
            email: 'unique2@example.com',
            password: 'Aa123456!',
            country: 'Israel'
        })

        expect(res.statusCode).toBe(400)
        expect(res.body.message).toBe('Username already taken')
        })

        it('should reject invalid email format', async () => {
        const res = await request(app).post(`${baseUrl}/register`).send({
            fullName: 'Test User',
            username: 'validusername',
            email: 'notanemail',
            password: 'Aa123456!',
            country: 'Israel'
        })

        expect(res.statusCode).toBe(400)
        expect(res.body.errors).toContain('"email" must be a valid email')
        })

        it('should reject weak password', async () => {
        const res = await request(app).post(`${baseUrl}/register`).send({
            fullName: 'Test User',
            username: 'validusername2',
            email: 'test2@example.com',
            password: 'weakpass',
            country: 'Israel'
        })

        expect(res.statusCode).toBe(400)
        expect(res.body.errors).toContain('Password must include lowercase, uppercase, number, and special character')
        })
    })

    describe('GET /verify-email/:token', () => {
        it('should verify email with valid token', async () => {
        const user = new User({
            fullName: 'Verify User',
            username: 'verifyuser',
            email: 'verify@example.com',
            password: await bcrypt.hash('Aa123456!', 10),
            country: 'Israel',
            emailVerificationToken: 'validtoken',
            emailVerificationExpires: Date.now() + 10000,
            isVerified: false
        })
        await user.save()

        const res = await request(app).get(`${baseUrl}/verify-email/validtoken`)

        expect(res.statusCode).toBe(200)
        expect(res.body.message).toBe('Email verified successfully')

        const updatedUser = await User.findOne({ email: 'verify@example.com' })
        expect(updatedUser.isVerified).toBe(true)
        expect(updatedUser.emailVerificationToken).toBeUndefined()
        })

        it('should reject invalid or expired token', async () => {
        const res = await request(app).get(`${baseUrl}/verify-email/invalidtoken`)

        expect(res.statusCode).toBe(400)
        expect(res.body.message).toBe('Invalid or expired token')
        })
    })

    describe('POST /login', () => {
        beforeEach(async () => {
        const user = new User({
            fullName: 'Login User',
            username: 'loginuser',
            email: 'login@example.com',
            password: await bcrypt.hash('Aa123456!', 10),
            country: 'Israel',
            isVerified: true
        })
        await user.save()
        })

        it('should login with correct credentials and send 2FA code', async () => {
        const res = await request(app).post(`${baseUrl}/login`).send({
            email: 'login@example.com',
            password: 'Aa123456!'
        })

        expect(res.statusCode).toBe(200)
        expect(res.body.message).toBe('2FA code sent to email')
        })

        it('should reject unverified email', async () => {
        const user = new User({
            fullName: 'Unverified User',
            username: 'unverified',
            email: 'unverified@example.com',
            password: await bcrypt.hash('Aa123456!', 10),
            country: 'Israel',
            isVerified: false
        })
        await user.save()

        const res = await request(app).post(`${baseUrl}/login`).send({
            email: 'unverified@example.com',
            password: 'Aa123456!'
        })

        expect(res.statusCode).toBe(403)
        expect(res.body.message).toBe('Email not verified')
        })

        it('should reject wrong password', async () => {
        const res = await request(app).post(`${baseUrl}/login`).send({
            email: 'login@example.com',
            password: 'WrongPass1!'
        })

        expect(res.statusCode).toBe(401)
        expect(res.body.message).toBe('Incorrect password')
        })

        it('should reject non-existent email', async () => {
        const res = await request(app).post(`${baseUrl}/login`).send({
            email: 'doesnotexist@example.com',
            password: 'Aa123456!'
        })

        expect(res.statusCode).toBe(404)
        expect(res.body.message).toBe('User not found')
        })
    })

    describe('POST /2fa', () => {
        let testUser

        beforeEach(async () => {
        testUser = new User({
            fullName: '2FA User',
            username: '2fauser',
            email: '2fa@example.com',
            password: await bcrypt.hash('Aa123456!', 10),
            country: 'Israel',
            isVerified: true,
            twoFactorCode: '123456',
            twoFactorExpires: Date.now() + 10000
        })
        await testUser.save()
        })

        it('should verify 2FA code and return JWT', async () => {
        const res = await request(app).post(`${baseUrl}/2fa`).send({
            email: '2fa@example.com',
            code: '123456'
        })

        expect(res.statusCode).toBe(200)
        expect(res.body.message).toBe('Login successful')
        expect(res.body.token).toBeDefined()
        })

        it('should reject invalid 2FA code', async () => {
        const res = await request(app).post(`${baseUrl}/2fa`).send({
            email: '2fa@example.com',
            code: '000000'
        })

        expect(res.statusCode).toBe(400)
        expect(res.body.message).toBe('Invalid or expired 2FA code')
        })

        it('should reject expired 2FA code', async () => {
        testUser.twoFactorExpires = Date.now() - 1000
        await testUser.save()

        const res = await request(app).post(`${baseUrl}/2fa`).send({
            email: '2fa@example.com',
            code: '123456'
        })

        expect(res.statusCode).toBe(400)
        expect(res.body.message).toBe('Invalid or expired 2FA code')
        })

        it('should reject non-existent email', async () => {
        const res = await request(app).post(`${baseUrl}/2fa`).send({
            email: 'noone@example.com',
            code: '123456'
        })

        expect(res.statusCode).toBe(404)
        expect(res.body.message).toBe('User not found')
        })
    })
    })
