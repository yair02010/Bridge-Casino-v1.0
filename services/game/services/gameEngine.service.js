    const Game = require('../models/Game')
    const Hand = require('../models/Hand')

    const gamePhases = ['deal', 'bidding', 'play', 'done']

    const validBid = (value) => {
    const levels = ['1', '2', '3', '4', '5', '6', '7']
    const suits = ['S', 'H', 'D', 'C', 'NT']
    if (value.toLowerCase() === 'pass') return true
    const level = value.slice(0, 1)
    const suit = value.slice(1).toUpperCase()
    return levels.includes(level) && suits.includes(suit)
    }

    const advancePhase = async (gameId) => {
    const game = await Game.findById(gameId)
    if (!game) throw new Error('Game not found')

    const currentIndex = gamePhases.indexOf(game.currentPhase)
    if (currentIndex === -1 || currentIndex === gamePhases.length - 1) return game

    game.currentPhase = gamePhases[currentIndex + 1]
    await game.save()
    return game
    }

    const startBidding = async (gameId) => {
    const game = await Game.findById(gameId)
    if (!game) throw new Error('Game not found')

    game.currentPhase = 'bidding'
    game.contract = {
        level: null,
        suit: null,
        declarer: null,
        doubled: false,
        redoubled: false
    }
    await game.save()
    return game
    }

    const makeBid = async (gameId, userId, bid) => {
    const game = await Game.findById(gameId)
    if (!game || !game.players.includes(userId)) throw new Error('Invalid player')

    if (!validBid(bid)) throw new Error('Invalid bid format')

    const hand = await Hand.findOne({ gameId }).sort({ sequenceNumber: -1 })
    if (!hand) throw new Error('Hand not found')

    hand.actions.push({
        userId,
        type: 'bid',
        value: bid,
        time: new Date()
    })

    await hand.save()

    const recent = hand.actions.slice(-3).map(a => a.value.toLowerCase())
    if (recent.length === 3 && recent.every(v => v === 'pass')) {
        game.currentPhase = 'play'
        game.contract = {
        level: '3',
        suit: 'NT',
        declarer: userId,
        doubled: false,
        redoubled: false
        }
        await game.save()
    }

    return hand
    }

    const startPlay = async (gameId, contract) => {
    const game = await Game.findById(gameId)
    if (!game) throw new Error('Game not found')
    game.currentPhase = 'play'
    game.contract = contract
    await game.save()
    return game
    }

    const playCard = async (gameId, userId, card) => {
    const game = await Game.findById(gameId)
    if (!game || game.currentPhase !== 'play') throw new Error('Game not active')

    const hand = await Hand.findOne({ gameId }).sort({ sequenceNumber: -1 })
    if (!hand) throw new Error('Hand not found')

    const playerHand = game.hands[userId]
    if (!playerHand?.includes(card)) throw new Error('Card not in hand')

    if (hand.actions.find(a => a.userId === userId && a.value === card)) {
        throw new Error('Duplicate play')
    }

    hand.actions.push({
        userId,
        type: 'play',
        value: card,
        time: new Date()
    })

    await hand.save()
    return hand
    }

    module.exports = {
    advancePhase,
    startBidding,
    makeBid,
    startPlay,
    playCard
    }
