    const tableIPs = new Set()

    const getIp = (req) =>
    (req.headers?.['x-forwarded-for']?.split(',')[0] ||
    req.ip ||
    req.connection?.remoteAddress ||
    req.socket?.remoteAddress ||
    null)

    const checkDuplicateIP = (req, res, next) => {
    const ip = getIp(req)
    const bodyList = Array.isArray(req.body?.tableIPs) ? req.body.tableIPs : []
    if (ip && (tableIPs.has(ip) || bodyList.includes(ip))) {
        return res.status(403).json({ message: 'Duplicate IP' })
    }
    next()
    }

    const addBlockedIp = (ip) => { if (ip) tableIPs.add(ip) }
    const removeBlockedIp = (ip) => { if (ip) tableIPs.delete(ip) }
    const listBlocked = () => Array.from(tableIPs.values())

    module.exports = { checkDuplicateIP, tableIPs, addBlockedIp, removeBlockedIp, listBlocked }
