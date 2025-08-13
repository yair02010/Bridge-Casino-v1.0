const express = require('express')
const cors = require('cors')
const http = require('http')
const mongoose = require('mongoose')
const dotenv = require('dotenv')
const { Server } = require('socket.io')

dotenv.config({ path: '../../config/env/.env.dev' })

const app = express()
const server = http.createServer(app)
const io = new Server(server, {
  cors: {
    origin: process.env.CLIENT_URL,
    methods: ['GET', 'POST']
  }
})

app.use(cors())
app.use(express.json())

app.get('/', (req, res) => {
  res.send('Bridge Casino API is live')
})

io.on('connection', (socket) => {
  console.log('🟢 New client connected:', socket.id)
})

mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log('✅ MongoDB connected'))
  .catch(err => console.error('❌ MongoDB error:', err))

const PORT = process.env.PORT || 5000
server.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`)
})
