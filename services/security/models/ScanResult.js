    const mongoose = require('mongoose')

    const ScanResultSchema = new mongoose.Schema({
    type: { type: String, enum: ['cheat','fraud','ai','mixed'], default: 'mixed' },
    scope: { type: String, default: 'recent' },
    payload: { type: Object, default: {} },
    findings: { type: Array, default: [] },
    score: { type: Number, default: 0 },
    status: { type: String, enum: ['queued','running','done','failed'], default: 'queued' },
    relatedLogIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'SuspiciousLog' }],
    startedAt: { type: Date, default: null },
    finishedAt: { type: Date, default: null },
    createdAt: { type: Date, default: Date.now }
    }, { versionKey: false })

    module.exports = mongoose.model('ScanResult', ScanResultSchema)
