    const mongoose = require('mongoose')

    const SuspiciousLogSchema = new mongoose.Schema(
    {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
        gameId: { type: String, default: null },
        ip: { type: String, required: true },
        reason: { type: String, required: true },
        userAgent: { type: String, default: null },
        geo: { type: Object, default: null },
        meta: { type: Object, default: {} },
        createdAt: { type: Date, default: Date.now }
    },
    { versionKey: false }
    )

    module.exports = mongoose.model('SuspiciousLog', SuspiciousLogSchema)
