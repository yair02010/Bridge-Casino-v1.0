    const Game = require('../models/Game')
    const Hand = require('../models/Hand')
    const gameEngine = require('../services/gameEngine.service')

    const activeTables = {}

    function setupGameSocket(io) {
    io.on('connection', (socket) => {
        socket.on('player:join-table', async ({ tableId, userId }) => {
        socket.join(tableId)
        if (!activeTables[tableId]) activeTables[tableId] = []
        if (!activeTables[tableId].includes(userId)) {
            activeTables[tableId].push(userId)
        }

        io.to(tableId).emit('game:update', {
            message: `${userId} joined table ${tableId}`,
            tableId,
            players: activeTables[tableId]
        })
        })

        socket.on('player:make-bid', async ({ gameId, userId, bid }) => {
        try {
            await gameEngine.makeBid(gameId, userId, bid)
            const game = await Game.findById(gameId)
            io.to(game.tableId).emit('game:update', { game })
        } catch (err) {
            socket.emit('game:error', { message: err.message })
        }
        })

        socket.on('player:play-card', async ({ gameId, userId, card }) => {
        try {
            await gameEngine.playCard(gameId, userId, card)
            const game = await Game.findById(gameId)
            io.to(game.tableId).emit('game:update', { game })
        } catch (err) {
            socket.emit('game:error', { message: err.message })
        }
        })

        socket.on('game:next-phase', async ({ gameId }) => {
        try {
            const game = await gameEngine.advancePhase(gameId)
            io.to(game.tableId).emit('game:update', { game })
        } catch (err) {
            socket.emit('game:error', { message: err.message })
        }
        })

        socket.on('disconnect', () => {
        console.log(`❌ Socket disconnected: ${socket.id}`)
        })
    })
    }

    module.exports = { setupGameSocket }
