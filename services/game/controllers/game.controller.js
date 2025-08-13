    const Game = require('../models/Game')
    const Hand = require('../models/Hand')
    const dealGenerator = require('../services/dealGenerator.service')

    const createGame = async (req, res) => {
    try {
        const { tableId, players, dealer } = req.body

        if (!tableId || !players || players.length !== 4 || !dealer) {
        return res.status(400).json({ message: 'Invalid input' })
        }

        const exists = await Game.findOne({ tableId })
        if (exists) return res.status(400).json({ message: 'Table already exists' })

        const hands = dealGenerator.generateHands(players)

        const game = new Game({
        tableId,
        players,
        dealer,
        currentPhase: 'deal',
        hands
        })

        await game.save()

        await new Hand({
        gameId: game._id,
        sequenceNumber: 1,
        actions: []
        }).save()

        res.status(201).json({ message: 'Game created', game })
    } catch (err) {
        res.status(500).json({ message: 'Error creating game', error: err.message })
    }
    }

    const getGame = async (req, res) => {
    try {
        const game = await Game.findById(req.params.id)
        if (!game) return res.status(404).json({ message: 'Game not found' })
        res.json(game)
    } catch (err) {
        res.status(500).json({ message: 'Error getting game', error: err.message })
    }
    }

    module.exports = {
    createGame,
    getGame
    }
