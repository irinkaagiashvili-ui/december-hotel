/* The Forgotten Spell · Moonhollow — content (en). Same shape as content-ka.js; only the words differ. */
window.MH_EN = {
  houses: {
    ignivar: {
      strength: 'The first step', magic: 'Spark', animal: 'Phoenix',
      behavior: 'Starting even when you feel unsure or afraid',
      bridge: 'The bridge has fallen and you can’t see the whole way. That’s fine: light the nearest tile and the next one will appear.',
      done: 'You couldn’t see the whole way, yet one step was enough to show you the next.',
      recap: 'Lit the first tile before you could see the whole way.'
    },
    caeloris: {
      strength: 'Thoughtful choice', magic: 'Stopping time', animal: 'Stag',
      behavior: 'Checking an assumption and taking a new fact into account',
      bridge: 'The bridge has fallen. Two reflections of the moon drift in the mist: stop them and compare them with the map. The right one will show you the way.',
      done: 'You checked one detail and found the way.',
      recap: 'Stopped and compared the reflection with the map.'
    },
    verdantis: {
      strength: 'Support', magic: 'Web of roots', animal: 'White wolf',
      behavior: 'Listening for what someone needs and helping in a way that suits them',
      bridge: 'The bridge has fallen. On the far side a little mouse is hiding: until it trusts you, the way won’t open.',
      done: 'You noticed what it needed, then shaped the way around it.',
      recap: 'Gave the creature space and followed its sign.'
    },
    nocteris: {
      strength: 'A mindful pause', magic: 'Circle of silence', animal: 'Raven',
      behavior: 'Stopping an automatic reaction and steering your attention on purpose',
      bridge: 'The bridge has fallen and paths of light flicker over the gorge, tangling together. First cast the circle of silence, then put out the extra lights.',
      done: 'You paused and noticed what got lost in all the movement.',
      recap: 'Put out the extra lights and found the steady trail.'
    },
    aurelia: {
      strength: 'Finding another way', magic: 'Bringing pictures to life', animal: 'Fox',
      behavior: 'Finding a new use for a familiar thing or idea',
      bridge: 'There is no bridge at all. But a crescent moon hangs in the sky… maybe you could use it for something else?',
      done: 'When the bridge was gone, you gave the moon a new purpose.',
      recap: 'Turned the moon into a boat.'
    }
  },
  scale: [
    { label: 'Never', value: 0 },
    { label: 'Rarely', value: 1 },
    { label: 'Sometimes', value: 2 },
    { label: 'Often', value: 3 },
    { label: 'Almost always', value: 4 }
  ],
  skipLabel: 'Never had the chance',
  questions: {
    Q01: 'When I wasn’t fully ready, I still took a small first step.',
    Q02: 'When I heard something surprising, I checked the source before drawing a conclusion.',
    Q03: 'Before giving advice, I asked the person what they needed from me.',
    Q04: 'When I wanted to answer right away, I took a short pause first.',
    Q05: 'When the usual way didn’t work, I tried a different approach.',
    Q09: 'When my view differed from the group’s, I still said what I thought.',
    Q08: 'When a fact didn’t match my view, I went back and rethought my first conclusion.',
    Q14: 'When I offered someone help, I adjusted what I did based on their answer.',
    Q10: 'When my attention drifted, I set one distraction aside.',
    Q07: 'I found a new use for a familiar object or material.'
  },
  demo: {
    guest: 'Nia', giver: 'Gogi', guestInitial: 'N', giverInitial: 'G',
    part1: 'At my first exhibition I was telling the guests about my paintings. I stopped in the middle of a sentence. You were sitting in the last row, on a blue chair.',
    part2: 'When I froze, you raised your hand and asked which painting was my very first. No one else had asked. I smiled and carried on as if nothing had happened.',
    notice: 'Some doors only open for those who keep looking for them.',
    ink: 'I still remember that blue chair. — G.',
    eyes: { quality: 'your honest curiosity', memory: 'Maybe you don’t notice it yourself, but I always remember how you asked that day what no one else dared to ask.' },
    dykm: [
      { q: 'Where would we go right now, if we could go anywhere?', o: ['To the sea', 'To the mountains, a little cabin', 'To a city we don’t know', 'Home, on the sofa, with a film'], a: 2, c: 'Where nobody knows us and every street is a riddle.' },
      { q: 'Which magical power would suit you?', o: ['Stopping time', 'Talking to animals', 'Flying', 'Reading minds'], a: 1, c: 'Every dog runs to you anyway.' },
      { q: 'Which object reminds me of you?', o: ['A blue chair', 'An old camera', 'A pencil', 'A cup of tea'], a: 0, c: 'Now you know why.' },
      { q: 'What would you do if you were invisible for a day?', o: ['Stay overnight in a museum', 'Play tricks on our friends', 'Simply rest', 'Travel without a ticket'], a: 0, c: 'And in the morning you’d tell me about every painting.' },
      { q: 'What is your funniest habit?', o: ['You dance while cooking', 'You talk to your plants', 'You make lists of everything', 'You cry at the end of films'], a: 1, c: 'And I’m sure they answer you.' }
    ],
    photos: ['That exhibition. The blue chair wasn’t empty after all.', 'Tea from a thermos and a sun that didn’t want to set.', 'You baked the cake; I forgot the candles.'],
    word: 'LIGHT',
    part3: 'After that day I put on a second exhibition. Every time, I place one blue chair in the last row, for you.',
    gift: 'A ticket to my next exhibition. Last row, blue chair. Only this time, you sit next to me.',
    spells: ['I don’t need to be fearless to be brave.', 'I am allowed to care for myself, too.', 'I can grow without being perfect.']
  }
};
