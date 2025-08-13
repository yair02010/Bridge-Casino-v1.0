    const express = require('express')
    const router = express.Router()
    const ctrl = require('../controllers/security.controller')
    const rateLimiter = require('../middlewares/rateLimiter')

    router.get('/health', ctrl.health)
    router.post('/run', rateLimiter, ctrl.triggerScan)
    router.get('/status', ctrl.scanStatus)

    module.exports = router
