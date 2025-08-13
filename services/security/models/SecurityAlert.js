    const mongoose = require('mongoose')

    const SecurityAlertSchema = new mongoose.Schema({
    severity: { type: String, enum: ['low','medium','high','critical'], default: 'low' },
    type: { type: String, default: 'generic' },
    message: { type: String, required: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    gameId: { type: String, default: null },
    ip: { type: String, default: null },
    meta: { type: Object, default: {} },
    status: { type: String, enum: ['unread','read'], default: 'unread' },
    createdAt: { type: Date, default: Date.now }
    }, { versionKey: false })

    module.exports = mongoose.model('SecurityAlert', SecurityAlertSchema)
