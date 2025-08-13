    const ScanResult = require('../models/ScanResult')

    const runDetection = async ({ scope, payload, scanId }) => {
    const f = []
    if (Array.isArray(payload?.bids) && payload.bids.every(b => b === payload.bids[0])) {
        f.push('Unusual Action Pattern')
    }
    if (Array.isArray(payload?.bidTimes)) {
        const avg = payload.bidTimes.reduce((a, b) => a + b, 0) / payload.bidTimes.length
        const variance = payload.bidTimes.reduce((a, b) => a + (b - avg) ** 2, 0) / payload.bidTimes.length
        if (variance < 2000) {
        f.push('Consistent Bid Timing')
        }
    }
    await ScanResult.findByIdAndUpdate(scanId, { $push: { findings: { $each: f } } })
    return true
    }

    const status = () => ({ running: false })

    const isPartnerRepeatedTooOften = async (u, p, h) =>
    h.filter(x => x.players.includes(u) && x.players.includes(p)).length >= 4

    const isWinRateSuspicious = async s =>
    (s.wins + s.losses) >= 10 && (s.wins / (s.wins + s.losses)) > 0.85

    const isActionPatternUnusual = async logs =>
    logs.length >= 3 && logs.every(x => x.bid === logs[0].bid)

    const isBidTimingTooConsistent = async arr => {
    if (!arr.length) return false
    const avg = arr.reduce((a, b) => a + b, 0) / arr.length
    const variance = arr.reduce((a, b) => a + (b - avg) ** 2, 0) / arr.length
    return variance < 2000 
    }

    const isGeoLocationSuspicious = async arr =>
    new Set(arr.map(x => x.country)).size >= 3

    const isPartnerChangeRare = async seq =>
    new Set(seq).size === 1

    const isRoundWinLossTooStreaky = async seq =>
    /WWWWW|LLLLL/.test(seq.join(''))

    module.exports = {
    runDetection,
    status,
    isPartnerRepeatedTooOften,
    isWinRateSuspicious,
    isActionPatternUnusual,
    isBidTimingTooConsistent,
    isGeoLocationSuspicious,
    isPartnerChangeRare,
    isRoundWinLossTooStreaky
    }
