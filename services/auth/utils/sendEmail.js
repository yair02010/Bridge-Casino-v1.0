    module.exports = async function sendEmail(to, subject, body) {
    console.log(`📨 Email to: ${to}`)
    console.log(`📌 Subject: ${subject}`)
    console.log(body)
    return Promise.resolve()
    }
