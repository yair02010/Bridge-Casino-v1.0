    const logSuspicious = require('../middlewares/logSuspicious')
    const { createAlert } = require('../utils/alerts')
    const fraud = require('../services/fraudDetection.service')

    const attach = (io) => {
    const nsp = io.of('/game')
    nsp.on('connection', (socket) => {
        socket.on('player:make-bid', async (payload) => {
        const req = { headers: {}, socket: { remoteAddress: socket.handshake.address }, user: { id: payload.userId } }
        const unusual = await fraud.isActionPatternUnusual(payload.recentBids||[])
        if (unusual) {
            await logSuspicious(req, 'Unusual Action Pattern', { gameId: payload.gameId })
            await createAlert({ severity: 'medium', type: 'bid_pattern', message: 'Unusual bid pattern', userId: payload.userId, gameId: payload.gameId, ip: req.socket.remoteAddress })
        }
        })
        socket.on('player:play-card', async (payload) => {
        const req = { headers: {}, socket: { remoteAddress: socket.handshake.address }, user: { id: payload.userId } }
        if (payload?.latencyMs && payload.latencyMs<50) {
            await logSuspicious(req, 'Suspicious Low Latency', { gameId: payload.gameId })
            await createAlert({ severity: 'low', type: 'latency', message: 'Very low latency action', userId: payload.userId, gameId: payload.gameId, ip: req.socket.remoteAddress })
        }
        })
        socket.on('game:result', async (payload) => {
        const req = { headers: {}, socket: { remoteAddress: socket.handshake.address }, user: { id: payload.userId } }
        const sus = await fraud.isWinRateSuspicious({ wins: payload.wins, losses: payload.losses })
        if (sus) {
            await logSuspicious(req, 'Suspicious Win Rate', { gameId: payload.gameId })
            await createAlert({ severity: 'high', type: 'winrate', message: 'Suspiciously high win rate', userId: payload.userId, gameId: payload.gameId, ip: req.socket.remoteAddress })
        }
        })
    })
    }

    module.exports = { attach }
