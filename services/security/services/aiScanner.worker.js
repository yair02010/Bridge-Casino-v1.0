    const ScanResult = require('../models/ScanResult')

    let q = 0
    const enqueue = async ({ scope, payload, scanId }) => {
    q++
    const score = Math.min(100, ((payload?.risk || 0) + (payload?.winRate||0)*100) | 0)
    await ScanResult.findByIdAndUpdate(scanId, { score })
    q--
    return true
    }

    const status = () => ({ queue: q })

    module.exports = { enqueue, status }
