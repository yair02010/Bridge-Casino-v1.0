    const router = require('express').Router()
    const ctrl = require('../controllers/security.controller')
    const rateLimiter = require('../middlewares/rateLimiter')

    router.get('/health', ctrl.health)

    router.post('/log', ctrl.createLog)
    router.get('/logs', ctrl.getLogs)
    router.get('/logs/:id', ctrl.getLogById)
    router.get('/stats', ctrl.stats)

    router.post('/scan', ctrl.triggerScan)
    router.get('/scan/status', ctrl.scanStatus)
    router.get('/scan/results', ctrl.listScanResults)
    router.get('/scan/results/:id', ctrl.getScanResultById)

    router.post('/ips/block', rateLimiter, ctrl.blockIp)
    router.delete('/ips/:ip', rateLimiter, ctrl.unblockIp)
    router.get('/ips', ctrl.listBlockedIps)

    router.post('/alerts', ctrl.createAlert)
    router.get('/alerts', ctrl.listAlerts)
    router.patch('/alerts/:id/read', ctrl.markAlertRead)

    module.exports = router
