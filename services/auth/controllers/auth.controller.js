    const User = require('../models/User')
    const bcrypt = require('bcrypt')
    const crypto = require('crypto')
    const jwt = require('jsonwebtoken')
    const sendEmail = require('../utils/sendEmail')
    const RefreshToken = require('../models/RefreshToken')
    const { JWT_SECRET, JWT_EXPIRES_IN } = require('../config/env')
    const { verifyEmailLink, resetPasswordLink } = require('../utils/linkBuilder')

    const generateAccessToken = (user) => {
    return jwt.sign({ id: user._id, role: user.role }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN })
    }

    const generateRefreshToken = (user, ip) => {
    const token = crypto.randomBytes(40).toString('hex')
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
    return new RefreshToken({ userId: user._id, token, expiresAt, createdByIp: ip })
    }

    const register = async (req, res) => {
    try {
        const { fullName, username, email, password, country, avatar } = req.body
        const existingEmail = await User.findOne({ email })
        if (existingEmail) return res.status(400).json({ message: 'Email already in use' })
        const existingUsername = await User.findOne({ username })
        if (existingUsername) return res.status(400).json({ message: 'Username already taken' })
        const hashedPassword = await bcrypt.hash(password, 10)
        const user = new User({ fullName, username, email, password: hashedPassword, country, avatar, coins: 1000, role: 'player' })
        const token = crypto.randomBytes(32).toString('hex')
        user.emailVerificationToken = token
        user.emailVerificationExpires = Date.now() + 1000 * 60 * 60
        await user.save()
        const link = verifyEmailLink(token)
        await sendEmail(email, 'Verify Your Email', `<a href="${link}">${link}</a>`)
        return res.status(201).json({ message: 'User registered. Verify your email.' })
    } catch (err) {
        if (err.name === 'ValidationError') {
        return res.status(400).json({ message: 'Validation failed', errors: Object.values(err.errors).map(e => e.message) })
        }
        return res.status(500).json({ message: 'Registration failed', error: err.message })
    }
    }

    const verifyEmail = async (req, res) => {
    try {
        const { token } = req.params
        const user = await User.findOne({ emailVerificationToken: token, emailVerificationExpires: { $gt: Date.now() } })
        if (!user) return res.status(400).json({ message: 'Invalid or expired token' })
        user.isVerified = true
        user.emailVerificationToken = undefined
        user.emailVerificationExpires = undefined
        await user.save()
        return res.json({ message: 'Email verified successfully' })
    } catch (err) {
        return res.status(500).json({ message: 'Verification failed', error: err.message })
    }
    }

    const resendVerification = async (req, res) => {
    try {
        const { email } = req.body
        const user = await User.findOne({ email })
        if (!user) return res.status(404).json({ message: 'User not found' })
        if (user.isVerified) return res.status(400).json({ message: 'Email already verified' })
        const token = crypto.randomBytes(32).toString('hex')
        user.emailVerificationToken = token
        user.emailVerificationExpires = Date.now() + 1000 * 60 * 60
        await user.save()
        const link = verifyEmailLink(token)
        await sendEmail(email, 'Verify Your Email', `<a href="${link}">${link}</a>`)
        return res.json({ message: 'Verification email resent' })
    } catch (err) {
        return res.status(500).json({ message: 'Resend failed', error: err.message })
    }
    }

    const login = async (req, res) => {
    try {
        const { email, password } = req.body
        const user = await User.findOne({ email })
        if (!user) return res.status(404).json({ message: 'User not found' })
        if (!user.isVerified) return res.status(403).json({ message: 'Email not verified' })
        const isMatch = await bcrypt.compare(password, user.password)
        if (!isMatch) return res.status(401).json({ message: 'Incorrect password' })
        const code = Math.floor(100000 + Math.random() * 900000).toString()
        user.twoFactorCode = code
        user.twoFactorExpires = Date.now() + 10 * 60 * 1000
        await user.save()
        await sendEmail(email, 'Your 2FA Code', `Code: ${code}`)
        return res.json({ message: '2FA code sent to email' })
    } catch (err) {
        return res.status(500).json({ message: 'Login failed', error: err.message })
    }
    }

    const verify2FA = async (req, res) => {
    try {
        const { email, code } = req.body
        const user = await User.findOne({ email })
        if (!user) return res.status(404).json({ message: 'User not found' })
        if (!user.twoFactorCode || user.twoFactorCode !== code || user.twoFactorExpires < Date.now()) {
        return res.status(400).json({ message: 'Invalid or expired 2FA code' })
        }
        user.twoFactorCode = undefined
        user.twoFactorExpires = undefined
        await user.save()
        const accessToken = generateAccessToken(user)
        const newRefresh = generateRefreshToken(user, req.ip)
        await newRefresh.save()
        return res.json({ message: 'Login successful', token: accessToken, refreshToken: newRefresh.token })
    } catch (err) {
        return res.status(500).json({ message: '2FA verification failed', error: err.message })
    }
    }

    const refreshToken = async (req, res) => {
    const { token } = req.body
    const ipAddress = req.ip
    const found = await RefreshToken.findOne({ token }).populate('userId')
    if (!found || found.revokedAt || found.expiresAt < new Date()) {
        return res.status(401).json({ error: { code: 'INVALID_REFRESH', message: 'Invalid or expired refresh token' } })
    }
    const newRefresh = generateRefreshToken(found.userId, ipAddress)
    found.revokedAt = new Date()
    found.revokedByIp = ipAddress
    found.replacedByToken = newRefresh.token
    await found.save()
    await newRefresh.save()
    const accessToken = generateAccessToken(found.userId)
    return res.json({ accessToken, refreshToken: newRefresh.token })
    }

    const logout = async (req, res) => {
    const { token } = req.body
    const found = await RefreshToken.findOne({ token })
    if (!found) return res.sendStatus(204)
    found.revokedAt = new Date()
    found.revokedByIp = req.ip
    await found.save()
    return res.json({ message: 'Logged out' })
    }

    const logoutAll = async (req, res) => {
    await RefreshToken.updateMany({ userId: req.user.id }, { revokedAt: new Date(), revokedByIp: req.ip })
    return res.json({ message: 'Logged out from all devices' })
    }

    const forgotPassword = async (req, res) => {
    const { email } = req.body
    const user = await User.findOne({ email })
    if (user) {
        const token = crypto.randomBytes(32).toString('hex')
        user.resetPasswordToken = token
        user.resetPasswordExpires = Date.now() + 60 * 60 * 1000
        await user.save()
        const link = resetPasswordLink(token)
        await sendEmail(email, 'Reset Your Password', `<a href="${link}">${link}</a>`)
    }
    return res.json({ message: 'If an account exists, a reset email has been sent' })
    }

    const resetPassword = async (req, res) => {
    const { token, newPassword } = req.body
    const user = await User.findOne({ resetPasswordToken: token, resetPasswordExpires: { $gt: Date.now() } })
    if (!user) return res.status(400).json({ message: 'Invalid or expired reset token' })
    const hashed = await bcrypt.hash(newPassword, 10)
    user.password = hashed
    user.resetPasswordToken = undefined
    user.resetPasswordExpires = undefined
    await user.save()
    await RefreshToken.updateMany({ userId: user._id, revokedAt: { $exists: false } }, { revokedAt: new Date(), revokedByIp: (req.ip || 'password-reset') })
    return res.json({ message: 'Password has been reset' })
    }

    const changePasswordRequest = async (req, res) => {
    const userId = req.user.id
    const user = await User.findById(userId)
    if (!user) return res.status(404).json({ message: 'User not found' })
    const code = Math.floor(100000 + Math.random() * 900000).toString()
    user.changePasswordCode = code
    user.changePasswordExpires = Date.now() + 10 * 60 * 1000
    await user.save()
    await sendEmail(user.email, 'Your Change Password Code', `Code: ${code}`)
    return res.json({ message: 'Change password code sent to email' })
    }

    const changePasswordConfirm = async (req, res) => {
    const userId = req.user.id
    const { oldPassword, newPassword, code } = req.body
    const user = await User.findById(userId)
    if (!user) return res.status(404).json({ message: 'User not found' })
    if (!user.changePasswordCode || user.changePasswordCode !== code || user.changePasswordExpires < Date.now()) {
        return res.status(400).json({ message: 'Invalid or expired code' })
    }
    const match = await bcrypt.compare(oldPassword, user.password)
    if (!match) return res.status(401).json({ message: 'Incorrect old password' })
    const hashed = await bcrypt.hash(newPassword, 10)
    user.password = hashed
    user.changePasswordCode = undefined
    user.changePasswordExpires = undefined
    await user.save()
    await RefreshToken.updateMany({ userId: user._id, revokedAt: { $exists: false } }, { revokedAt: new Date(), revokedByIp: req.ip })
    return res.json({ message: 'Password changed successfully' })
    }

    const whoAmI = async (req, res) => {
    const user = await User.findById(req.user.id).select('-password -twoFactorCode -twoFactorExpires -resetPasswordToken -resetPasswordExpires -changePasswordCode -changePasswordExpires')
    if (!user) return res.status(404).json({ message: 'User not found' })
    return res.json({ user })
    }

    const listUsersAdmin = async (_req, res) => {
    const users = await User.find().select('fullName username email country role status isVerified createdAt')
    return res.json({ users })
    }

    module.exports = {
    register,
    verifyEmail,
    resendVerification,
    login,
    verify2FA,
    refreshToken,
    logout,
    logoutAll,
    generateRefreshToken,
    forgotPassword,
    resetPassword,
    changePasswordRequest,
    changePasswordConfirm,
    whoAmI,
    listUsersAdmin
    }
