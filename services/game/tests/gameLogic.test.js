    const request = require('supertest')
    const mongoose = require('mongoose')
    const app = require('../app')
    const Game = require('../models/Game')
    const Hand = require('../models/Hand')
    const gameEngine = require('../services/gameEngine.service')

    beforeAll(async () => {
    await mongoose.connect(process.env.MONGO_URI)
    await Game.deleteMany({})
    await Hand.deleteMany({})
    })

    afterAll(async () => {
    await mongoose.disconnect()
    })

    describe('🧠 Game Logic Full Suite (30 tests)', () => {
    let gameId
    const players = ['user1', 'user2', 'user3', 'user4']
    const payload = {
        tableId: 'table123',
        players,
        dealer: 'user1'
    }

    test('1. Create game with 4 players', async () => {
        const res = await request(app).post('/api/game').send(payload)
        expect(res.status).toBe(201)
        expect(res.body.game).toBeDefined()
        gameId = res.body.game._id
    })

    test('2. Fail to create game with less than 4 players', async () => {
        const res = await request(app).post('/api/game').send({
        tableId: 'table456',
        players: ['user1', 'user2'],
        dealer: 'user1'
        })
        expect(res.status).toBe(400)
    })

    test('3. Fail to create game without tableId', async () => {
        const res = await request(app).post('/api/game').send({
        players,
        dealer: 'user1'
        })
        expect(res.status).toBe(400)
    })

    test('4. Each player receives 13 cards', async () => {
        const game = await Game.findById(gameId)
        for (const p of players) {
        expect(game.hands[p]).toHaveLength(13)
        }
    })

    test('5. Game starts in deal phase', async () => {
        const game = await Game.findById(gameId)
        expect(game.currentPhase).toBe('deal')
    })

    test('6. Advance to bidding phase', async () => {
        const game = await gameEngine.advancePhase(gameId)
        expect(game.currentPhase).toBe('bidding')
    })

    test('7. Bidding phase resets contract', async () => {
        const game = await gameEngine.startBidding(gameId)
        expect(game.contract.level).toBeNull()
        expect(game.contract.suit).toBeNull()
        expect(game.contract.declarer).toBeNull()
    })

    test('8. Valid bid is accepted', async () => {
        const hand = await gameEngine.makeBid(gameId, 'user1', '1H')
        expect(hand.actions[hand.actions.length - 1].value).toBe('1H')
    })

    test('9. Reject bid from non-player', async () => {
        await expect(gameEngine.makeBid(gameId, 'fakeUser', '1S')).rejects.toThrow()
    })

    test('10. Reject invalid bid format', async () => {
        await expect(gameEngine.makeBid(gameId, 'user2', 'ZZZ')).rejects.toThrow('Invalid bid format')
    })

    test('11. Accept multiple valid bids', async () => {
        await gameEngine.makeBid(gameId, 'user2', '2H')
        await gameEngine.makeBid(gameId, 'user3', 'pass')
        await gameEngine.makeBid(gameId, 'user4', '3H')
    })

    test('12. 3 passes in a row ends bidding', async () => {
        await gameEngine.makeBid(gameId, 'user1', 'pass')
        await gameEngine.makeBid(gameId, 'user2', 'pass')
        await gameEngine.makeBid(gameId, 'user3', 'pass')
        const game = await Game.findById(gameId)
        expect(game.currentPhase).toBe('play')
    })

    test('13. Contract is set after bidding', async () => {
        const game = await Game.findById(gameId)
        expect(game.contract).toBeDefined()
    })

    test('14. Contract contains declarer and level', async () => {
        const game = await Game.findById(gameId)
        expect(game.contract.level).toBeDefined()
        expect(game.contract.declarer).toBeDefined()
    })

    test('15. Start play phase explicitly', async () => {
        const game = await gameEngine.startPlay(gameId, {
        level: '4',
        suit: 'S',
        declarer: 'user3'
        })
        expect(game.currentPhase).toBe('play')
    })

    test('16. Player can play card during play phase', async () => {
        const game = await Game.findById(gameId)
        const card = game.hands['user3'][0]
        const hand = await gameEngine.playCard(gameId, 'user3', card)
        expect(hand.actions[hand.actions.length - 1].value).toBe(card)
    })

    test('17. Reject play from wrong user', async () => {
        await expect(gameEngine.playCard(gameId, 'intruder', 'KH')).rejects.toThrow()
    })

    test('18. Reject illegal card not in hand', async () => {
        await expect(gameEngine.playCard(gameId, 'user3', 'ZZ')).rejects.toThrow('Card not in hand')
    })

    test('19. Play continues with multiple cards', async () => {
        const game = await Game.findById(gameId)
        const c1 = game.hands['user4'][0]
        const c2 = game.hands['user1'][0]
        const c3 = game.hands['user2'][0]
        await gameEngine.playCard(gameId, 'user4', c1)
        await gameEngine.playCard(gameId, 'user1', c2)
        await gameEngine.playCard(gameId, 'user2', c3)
        const hand = await Hand.findOne({ gameId }).sort({ sequenceNumber: -1 })
        expect(hand.actions.length).toBeGreaterThanOrEqual(4)
    })

    test('20. Reject play after game ends', async () => {
        const game = await Game.findById(gameId)
        game.currentPhase = 'done'
        await game.save()
        await expect(gameEngine.playCard(gameId, 'user1', '4H')).rejects.toThrow('Game not active')
    })

    test('21. Set game result manually', async () => {
        const game = await Game.findById(gameId)
        game.result = { tricksTaken: 10, score: 620 }
        game.endedAt = new Date()
        await game.save()
        const updated = await Game.findById(gameId)
        expect(updated.result.score).toBe(620)
    })

    test('22. Tricks taken is numeric', async () => {
        const game = await Game.findById(gameId)
        expect(typeof game.result.tricksTaken).toBe('number')
    })

    test('23. Score is numeric', async () => {
        const game = await Game.findById(gameId)
        expect(typeof game.result.score).toBe('number')
    })

    test('24. EndedAt is date', async () => {
        const game = await Game.findById(gameId)
        expect(game.endedAt).toBeInstanceOf(Date)
    })

    test('25. Double contract possible', async () => {
        const game = await Game.findById(gameId)
        game.contract.doubled = true
        await game.save()
        const updated = await Game.findById(gameId)
        expect(updated.contract.doubled).toBe(true)
    })

    test('26. Redouble contract possible', async () => {
        const game = await Game.findById(gameId)
        game.contract.redoubled = true
        await game.save()
        const updated = await Game.findById(gameId)
        expect(updated.contract.redoubled).toBe(true)
    })

    test('27. Prevent duplicate game for same tableId', async () => {
        const res = await request(app).post('/api/game').send(payload)
        expect(res.status).not.toBe(201)
    })

    test('28. Reject duplicate card play in same hand', async () => {
    const game = await Game.findById(gameId)
    game.currentPhase = 'play'
    await game.save()
    const card = game.hands['user3'][0]
    await expect(gameEngine.playCard(gameId, 'user3', card)).rejects.toThrow('Duplicate play')
})


    test('29. Missing game returns 404', async () => {
        const res = await request(app).get('/api/game/64fffffffffffffffffffff0')
        expect(res.status).toBe(404)
    })

    test('30. Create and track 2nd full game (independent)', async () => {
        const res = await request(app).post('/api/game').send({
        tableId: 'table789',
        players,
        dealer: 'user2'
        })
        expect(res.status).toBe(201)
        const game = res.body.game
        expect(game.tableId).toBe('table789')
    })
    })
