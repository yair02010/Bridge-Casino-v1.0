    const SuspiciousLog = require('../models/SuspiciousLog')

    const getIp = (req) =>
    (req.headers?.['x-forwarded-for']?.split(',')[0] ||
    req.ip ||
    req.connection?.remoteAddress ||
    req.socket?.remoteAddress ||
    null)

    const resolveGeoFn = () => {
    try {
        const g1 = require('../utils/geoIP')
        if (typeof g1.geoLookup === 'function') return g1.geoLookup
        if (typeof g1.getGeoLocation === 'function') return g1.getGeoLocation
    } catch (_) {}
    try {
        const g2 = require('../utils/geo')
        if (typeof g2.geoLookup === 'function') return g2.geoLookup
        if (typeof g2.getGeoLocation === 'function') return g2.getGeoLocation
    } catch (_) {}
    return null
    }

    module.exports = async function logSuspicious(req, reason, extra = {}) {
    try {
        const ip = getIp(req)
        const userId = req.user?.id || req.user?._id || extra.userId || null
        const gameId = req.params?.gameId || req.body?.gameId || extra.gameId || null
        const userAgent = req.get?.('user-agent') || null
        const geoFn = resolveGeoFn()
        const geo = ip && geoFn ? await Promise.resolve(geoFn(ip)) : null
        const doc = await SuspiciousLog.create({
        userId,
        gameId,
        ip,
        reason,
        userAgent,
        geo,
        meta: typeof extra === 'object' ? extra : {}
        })
        return doc
    } catch (err) {
        console.error('❌ Failed to log suspicious activity:', err.message)
        return null
    }
    }
