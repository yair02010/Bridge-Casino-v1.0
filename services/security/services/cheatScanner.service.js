    const ScanResult = require('../models/ScanResult')

    let last = { progress: 0 }
    const queue = []

    const queueScan = async ({ scope, payload, scanId }) => {
    last.progress = 0
    queue.push({ scope, payload, scanId })
    const doc = await ScanResult.findByIdAndUpdate(scanId, { status: 'running', startedAt: new Date() }, { new: true })
    const findings = []
    if (payload?.history?.length > 0) findings.push('Repeated Partner Detected')
    if (payload?.winRate && payload.winRate > 0.85) findings.push('Suspicious Win Rate')
    last.progress = 100
    await ScanResult.findByIdAndUpdate(scanId, { findings, status: 'done', finishedAt: new Date() }, { new: true })
    return true
    }

    const status = () => ({ progress: last.progress, queue: queue.length })

    module.exports = { queueScan, status }
