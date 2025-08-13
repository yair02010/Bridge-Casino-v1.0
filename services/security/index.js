const express = require('express')
const http = require('http')
const { Server } = require('socket.io')
const routes = require('./routes/security.routes')
const scannerRoutes = require('./routes/scanner.routes')
const { attach } = require('./sockets/security.socket')

const app = express()
app.use(express.json())
app.use('/api/security', routes)
app.use('/api/scanner', scannerRoutes)

const server = http.createServer(app)
const io = new Server(server, { cors: { origin: '*' } })
attach(io)

module.exports = { app, server }
