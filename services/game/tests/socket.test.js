    const { Server } = require('socket.io')
    const Client = require('socket.io-client')
    const http = require('http')
    const mongoose = require('mongoose')
    const Game = require('../models/Game')
    const { setupGameSocket } = require('../sockets/gameSocket')

    let io, serverSocket, clientSocket, httpServer
    let gameId = null

    beforeAll((done) => {
    httpServer = http.createServer()
    io = new Server(httpServer)
    setupGameSocket(io)

    httpServer.listen(() => {
        const port = httpServer.address().port
        clientSocket = new Client(`http://localhost:${port}`)
        io.on('connection', (socket) => {
        serverSocket = socket
        })

        clientSocket.on('connect', done)
    })
    })

    afterAll(async () => {
    clientSocket.close()
    io.close()
    await mongoose.connection.close()
    httpServer.close()
    })

    describe('🎯 Socket.IO Game Events', () => {
    test('1. Join table', (done) => {
        clientSocket.emit('table:join', { tableId: 'table1', userId: 'p1' })
        clientSocket.once('game:update', (data) => {
        expect(data.tableId).toBe('table1')
        done()
        })
    })

    test('2. Create game and prepare bidding', (done) => {
        clientSocket.emit('game:create', {
        tableId: 'table1',
        players: ['p1', 'p2', 'p3', 'p4']
        })

        clientSocket.once('game:update', (data) => {
        expect(data.game).toBeDefined()
        expect(data.game.currentPhase).toBe('deal')
        gameId = data.game._id
        done()
        })
    })

    test('3. Emit player:make-bid', (done) => {
        clientSocket.once('game:update', (data) => {
        expect(data.game).toBeDefined()
        expect(data.game.contract).toBeNull()
        done()
        })

        clientSocket.emit('player:make-bid', {
        gameId,
        userId: 'p1',
        bid: '1S'
        })
    })

    test('4. Emit player:play-card', (done) => {
        Game.findByIdAndUpdate(gameId, { currentPhase: 'play' }).then(() => {
        Game.findById(gameId).then((game) => {
            const card = game.hands['p1'][0]

            clientSocket.once('game:update', (data) => {
            expect(data.game.currentPhase).toBe('play')
            expect(data.game.plays || []).toBeDefined()
            done()
            })

            clientSocket.emit('player:play-card', {
            gameId,
            userId: 'p1',
            card
            })
        })
        })
    })

    test('5. Emit game:next-phase', (done) => {
        clientSocket.once('game:update', (data) => {
        expect(['bidding', 'play', 'done']).toContain(data.game.currentPhase)
        done()
        })

        clientSocket.emit('game:next-phase', { gameId })
    })
    })
