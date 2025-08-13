    const SuspiciousLog = require('../models/SuspiciousLog')
    const ScanResult = require('../models/ScanResult')
    const SecurityAlert = require('../models/SecurityAlert')

    const getIp = (req) =>
    (req.headers?.['x-forwarded-for']?.split(',')[0] ||
    req.ip ||
    req.connection?.remoteAddress ||
    req.socket?.remoteAddress ||
    null)

    const callOptional = async (path, fn, ...args) => {
    try {
        const mod = require(path)
        if (mod && typeof mod[fn] === 'function') {
        return await mod[fn](...args)
        }
        return null
    } catch {
        return null
    }
    }

    exports.health = async (req, res) => {
    res.json({ ok: true, service: 'security', ts: Date.now() })
    }

    exports.createLog = async (req, res, next) => {
    try {
        const ip = getIp(req)
        const userId = req.user?.id || req.user?._id || req.body?.userId || null
        const gameId = req.params?.gameId || req.body?.gameId || null
        const reason = req.body?.reason || 'unspecified'
        const userAgent = req.get?.('user-agent') || null
        const geo = await callOptional('../utils/geoIP', 'getGeoLocation', ip)
        || await callOptional('../utils/geo', 'geoLookup', ip)
        const meta = req.body?.meta || {}

        const doc = await SuspiciousLog.create({
        userId,
        gameId,
        ip,
        reason,
        userAgent,
        geo,
        meta
        })

        res.status(201).json({ id: doc._id.toString() })
    } catch (e) {
        next(e)
    }
    }

    exports.getLogs = async (req, res, next) => {
    try {
        const page = Math.max(parseInt(req.query.page || '1', 10), 1)
        const limit = Math.min(Math.max(parseInt(req.query.limit || '20', 10), 1), 200)
        const q = {}
        if (req.query.userId) q.userId = req.query.userId
        if (req.query.gameId) q.gameId = req.query.gameId
        if (req.query.ip) q.ip = req.query.ip
        if (req.query.reason) q.reason = new RegExp(req.query.reason, 'i')

        const [items, total] = await Promise.all([
        SuspiciousLog.find(q).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
        SuspiciousLog.countDocuments(q)
        ])

        res.json({ page, limit, total, items })
    } catch (e) {
        next(e)
    }
    }

    exports.getLogById = async (req, res, next) => {
    try {
        const doc = await SuspiciousLog.findById(req.params.id)
        if (!doc) return res.status(404).json({ message: 'not_found' })
        res.json(doc)
    } catch (e) {
        next(e)
    }
    }

    exports.stats = async (req, res, next) => {
    try {
        const since = new Date(Date.now() - 24 * 60 * 60 * 1000)
        const [total, last24h, byReason, topIps] = await Promise.all([
        SuspiciousLog.estimatedDocumentCount(),
        SuspiciousLog.countDocuments({ createdAt: { $gte: since } }),
        SuspiciousLog.aggregate([{ $group: { _id: '$reason', count: { $sum: 1 } } }, { $sort: { count: -1 } }]),
        SuspiciousLog.aggregate([{ $group: { _id: '$ip', count: { $sum: 1 } } }, { $sort: { count: -1 } }, { $limit: 10 }])
        ])
        res.json({ total, last24h, byReason, topIps })
    } catch (e) {
        next(e)
    }
    }

    exports.triggerScan = async (req, res, next) => {
    try {
        const scope = req.body?.scope || 'recent'
        const payload = req.body || {}
        const scan = await ScanResult.create({ scope, payload, status: 'queued' })

        await callOptional('../services/cheatScanner.service', 'queueScan', { scope, payload, scanId: scan._id })
        await callOptional('../services/fraudDetection.service', 'runDetection', { scope, payload, scanId: scan._id })
        await callOptional('../services/aiScanner.worker', 'enqueue', { scope, payload, scanId: scan._id })

        res.status(202).json({ accepted: true, scope, id: scan._id.toString() })
    } catch (e) {
        next(e)
    }
    }

    exports.scanStatus = async (req, res, next) => {
    try {
        const s1 = await callOptional('../services/cheatScanner.service', 'status')
        const s2 = await callOptional('../services/fraudDetection.service', 'status')
        const s3 = await callOptional('../services/aiScanner.worker', 'status')
        res.json({ cheatScanner: s1 || {}, fraudDetection: s2 || {}, aiWorker: s3 || {} })
    } catch (e) {
        next(e)
    }
    }

    exports.listScanResults = async (req, res, next) => {
    try {
        const items = await ScanResult.find({}).sort({ createdAt: -1 }).limit(200)
        res.json({ items })
    } catch (e) {
        next(e)
    }
    }

    exports.getScanResultById = async (req, res, next) => {
    try {
        const doc = await ScanResult.findById(req.params.id)
        if (!doc) return res.status(404).json({ message: 'not_found' })
        res.json(doc)
    } catch (e) {
        next(e)
    }
    }

    exports.blockIp = async (req, res, next) => {
    try {
        const ip = req.body?.ip
        if (!ip) return res.status(400).json({ message: 'ip_required' })
        const mod = require('../middlewares/ipChecker')
        if (mod?.addBlockedIp) mod.addBlockedIp(ip)
        else if (mod?.tableIPs?.add) mod.tableIPs.add(ip)
        res.status(201).json({ ip })
    } catch (e) {
        next(e)
    }
    }

    exports.unblockIp = async (req, res, next) => {
    try {
        const ip = req.params.ip
        const mod = require('../middlewares/ipChecker')
        if (mod?.removeBlockedIp) mod.removeBlockedIp(ip)
        else if (mod?.tableIPs?.delete) mod.tableIPs.delete(ip)
        res.json({ ip })
    } catch (e) {
        next(e)
    }
    }

    exports.listBlockedIps = async (req, res, next) => {
    try {
        const mod = require('../middlewares/ipChecker')
        if (mod?.listBlocked) return res.json({ items: mod.listBlocked() })
        if (mod?.tableIPs && typeof mod.tableIPs.values === 'function') {
        return res.json({ items: Array.from(mod.tableIPs.values()) })
        }
        res.json({ items: [] })
    } catch (e) {
        next(e)
    }
    }

    exports.createAlert = async (req, res, next) => {
    try {
        const doc = await SecurityAlert.create({
        severity: req.body?.severity || 'low',
        type: req.body?.type || 'generic',
        message: req.body?.message || '',
        userId: req.body?.userId || null,
        gameId: req.body?.gameId || null,
        ip: req.body?.ip || null,
        meta: req.body?.meta || {}
        })
        res.status(201).json({ id: doc._id.toString() })
    } catch (e) {
        next(e)
    }
    }

    exports.listAlerts = async (req, res, next) => {
    try {
        const items = await SecurityAlert.find({}).sort({ createdAt: -1 }).limit(200)
        res.json({ items })
    } catch (e) {
        next(e)
    }
    }

    exports.markAlertRead = async (req, res, next) => {
    try {
        const doc = await SecurityAlert.findByIdAndUpdate(
        req.params.id,
        { status: 'read' },
        { new: true }
        )
        if (!doc) return res.status(404).json({ message: 'not_found' })
        res.json({ id: doc._id.toString(), status: doc.status })
    } catch (e) {
        next(e)
    }
    }
