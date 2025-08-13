    const http = require('http')
    const mongoose = require('mongoose')
    const { Server } = require('socket.io')
    const app = require('./app')
    const gameSocket = require('./sockets/gameSocket')

    const server = http.createServer(app)
    const io = new Server(server, {
    cors: { origin: '*' }
    })

    io.on('connection', (socket) => {
    console.log('🎮 New socket connected:', socket.id)
    gameSocket(socket, io)
    })

    mongoose.connect(process.env.MONGO_URI)
    .then(() => {
        console.log('✅ MongoDB connected')
        const PORT = process.env.PORT || 5002
        server.listen(PORT, () => {
        console.log(`🚀 Game service running on port ${PORT}`)
        })
    })
    .catch(err => {
        console.error('❌ DB connection error:', err)
    })
