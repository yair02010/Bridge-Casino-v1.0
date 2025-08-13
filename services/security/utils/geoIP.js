    const geoip = require('geoip-lite')

    function getGeoLocation(ip) {
    if (!ip) return null
    const geo = geoip.lookup(ip)

    if (!geo) return null

    return {
        country: geo.country,
        region: geo.region,
        city: geo.city,
        timezone: geo.timezone
    }
    }

    module.exports = { getGeoLocation }
