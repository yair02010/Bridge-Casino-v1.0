    const mongoose = require('mongoose')

    const refreshTokenSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    token: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true },
    createdAt: { type: Date, default: Date.now },
    createdByIp: { type: String },
    revokedAt: { type: Date },
    revokedByIp: { type: String },
    replacedByToken: { type: String }
    })

    refreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 })

    module.exports = mongoose.model('RefreshToken', refreshTokenSchema)
