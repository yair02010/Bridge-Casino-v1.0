    const suits = ['S', 'H', 'D', 'C']
    const ranks = ['A', 'K', 'Q', 'J', '10', '9', '8', '7', '6', '5', '4', '3', '2']

    const generateDeck = () => {
    const deck = []
    for (const suit of suits) {
        for (const rank of ranks) {
        deck.push(`${rank}${suit}`)
        }
    }
    return deck
    }

    const shuffle = (array) => {
    for (let i = array.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1))
        ;[array[i], array[j]] = [array[j], array[i]]
    }
    return array
    }

    const generateHands = (players) => {
    if (!players || players.length !== 4) throw new Error('Exactly 4 players required')

    const deck = shuffle(generateDeck())
    const hands = {}

    for (let i = 0; i < 4; i++) {
        const playerId = players[i]
        hands[playerId] = deck.slice(i * 13, (i + 1) * 13)
    }

    return hands
    }

    module.exports = {
    generateHands
    }
