    const mongoose = require('mongoose')

    const GameSchema = new mongoose.Schema({
    tableId: { type: String, required: true, unique: true },
    players: { type: [String], required: true },
    dealer: { type: String, required: true },
    currentPhase: {
        type: String,
        enum: ['deal', 'bidding', 'play', 'done'],
        default: 'deal'
    },
    hands: {
        type: Object,
        default: {}
    },
    contract: {
        level: String,
        suit: String,
        declarer: String,
        doubled: Boolean,
        redoubled: Boolean
    },
    result: {
        tricksTaken: Number,
        score: Number
    },
    createdAt: { type: Date, default: Date.now },
    endedAt: { type: Date }
    })

    module.exports = mongoose.model('Game', GameSchema)
