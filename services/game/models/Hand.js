    const mongoose = require('mongoose')

    const actionSchema = new mongoose.Schema({
    userId: String,
    type: { type: String, enum: ['bid', 'play'] },
    value: String,
    time: Date
    }, { _id: false })

    const HandSchema = new mongoose.Schema({
    gameId: { type: mongoose.Schema.Types.ObjectId, ref: 'Game', required: true },
    sequenceNumber: { type: Number, required: true },
    actions: [actionSchema],
    tricks: { type: Number, default: 0 },
    score: { type: Number, default: 0 }
    })

    module.exports = mongoose.model('Hand', HandSchema)
