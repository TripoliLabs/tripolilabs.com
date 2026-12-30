const en = {
  lang: 'en',
  dir: 'ltr',
  title: 'TripoliLabs: open source, made in Tripoli, Lebanon',
  description:
    'TripoliLabs is a volunteer community in Tripoli, Lebanon. We build the technology our city is missing, and publish all of it.',
  skip: 'Skip to content',
  other: { label: 'عربي', lang: 'ar', name: 'التبديل إلى العربية' },
  nav: { label: 'Main', projects: 'Projects', about: 'About', join: 'Join' },
  motion: { off: 'Stop motion', on: 'Play motion' },
  hero: {
    title: 'Open source, made in Tripoli.',
    body: 'TripoliLabs is a volunteer community in Tripoli, Lebanon. We build the technology our city is missing, and publish all of it.',
    action: 'See what we’re building',
  },
  city: {
    title: 'This is our city.',
    body: 'One dot for every building in and around Tripoli, 29,603 of them. The orange one marks the old city. It’s where our map starts.',
  },
  blind: {
    title: 'It has always made things.',
    body: 'Soap, copper, furniture: Tripoli lived by what its hands could make. Now, when something here stops working, we wait for someone else to fix it.',
  },
  grid: {
    title: 'So let’s make again.',
    body: 'Every TripoliLabs project takes on one thing the city needs. The first gives it senses: small solar-powered sensors, open to everyone.',
    note: 'Sensor positions here are an illustration.',
  },
  atrigrid: {
    title: 'Atrigrid',
    mission: 'Its mission: give Tripoli the numbers it has been running without.',
    why: 'Almost no public station measures the air we breathe, and no one keeps a public record of when the power cuts or the water comes. Atrigrid is an open data grid that will. Its boxes need no electricity and no internet, so they keep working when the power cuts.',
    facts: [
      ['What it measures', 'Air comes first: fine dust, temperature and humidity.'],
      ['What comes next', 'Electricity, then water, both within Atrigrid. Not only when they come and go, but what state they are in, such as the voltage or how clean the water is. We are still working out how far this can go.'],
      ['Where it stands', 'The gateway is ready and the first three sensors are being built.'],
      ['What’s open', 'The hardware designs, the firmware, the server and the data, under AGPL‑3.0.'],
    ],
    visit: 'atrigrid.com',
    code: 'Read the code',
    alt: 'The Atrigrid sensor box taken apart: a wide solar panel, the lid that holds it, a teal rain skirt, the circuit board, the housing, and the dust sensor with its small door',
  },
  eye: {
    title: 'Eye in orbit',
    mission: 'Its mission: watch over Tripoli from above, and tell everyone what it sees.',
    why: 'Satellites pass over the city every day, and anyone is free to use their pictures. But a picture alone says little. Eye in orbit reads the new ones every day and says in plain words what changed: brown water off the coast, fires, lights that went out, green that is gone.',
    facts: [
      ['What it has seen', 'Between 2018 and 2022 the city lost 63% of its night light, and most of it is back. About 32 hectares of green have been lost since 2018.'],
      ['How it helps Atrigrid', 'It shows where the next air sensors would tell us the most.'],
      ['Where it stands', 'Online and updated every day, with records that go back to 2012.'],
      ['What’s open', 'The code, under AGPL‑3.0, and every number, free to download.'],
    ],
    visit: 'eye.tripolilabs.com',
    code: 'Read the code',
    alt: 'Tripoli and El Mina from space, with the harbour and the sea, on 25 December 2026',
  },
  sea: {
    title: 'The next project could be yours.',
    body: 'Atrigrid and Eye in orbit are the first two. More will follow, each with a mission of its own, and none of them has to be about data. If you know what Tripoli needs, start it with us.',
    action: 'Propose a project',
  },
  about: {
    mission: 'Our mission is a Tripoli that builds its own future, with its own hands.',
    who: 'No single project can do that. Each one solves one problem and leaves behind people who know how to solve the next. We are volunteers from Tripoli, and there is room for anyone who wants to help.',
    rules: [
      ['Everything is published', 'Code, designs and data come out under open licences, so anyone can check our work or build on it.'],
      ['Built for how Tripoli works', 'We plan for power cuts and slow connections, and we write in Arabic and English.'],
      ['Done in public', 'Plans, bugs and decisions are on GitHub, where you can read them and disagree with them.'],
    ],
  },
  join: {
    title: 'Come build it with us.',
    body: 'You don’t have to write code. We also need people with ideas and the initiative to start something, and people who can solder, design, or lend us a spot on their roof or balcony.',
    github: 'TripoliLabs on GitHub',
    linkedin: 'TripoliLabs on LinkedIn',
    mail: 'Or write to',
  },
  footer: {
    place: 'Tripoli, Lebanon',
    source: 'This site is open source too',
    credit: 'Map data',
    creditRest: 'contributors (ODbL), GlobalBuildingAtlas (CC BY‑NC), and UN OCHA for the city’s outline. The picture from space contains modified Copernicus Sentinel data 2026.',
  },
  places: { mina: 'El Mina', maarad: 'Maarad', tabbaneh: 'Bab al‑Tabbaneh', qobbeh: 'Qobbeh', samra: 'Abou Samra', beddaoui: 'Beddaoui', old: 'Old city' },
  isles: { palm: 'Palm Island', sanani: 'Sanani', ramkine: 'Ramkine', bellane: 'Bellane' },
};
export type Copy = typeof en;
export default en;
