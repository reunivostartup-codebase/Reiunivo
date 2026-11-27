// All mock data for the prototype. No API yet: edit these objects to change what the site shows.

export const users = [
  { id: 'u1', name: 'Priya Sharma', email: 'priya@demo.com', password: 'demo123', role: 'user' },
  { id: 'u2', name: 'Rahul Verma', email: 'rahul@demo.com', password: 'demo123', role: 'user' },
  { id: 'a1', name: 'Reunivo Team', email: 'admin@reunivo.app', password: 'admin123', role: 'admin' },
];

export const categories = {
  Keys: '🔑', Wallet: '👛', Bag: '🎒', Phone: '📱', Laptop: '💻', Luggage: '🧳', Pet: '🐶', Other: '📦',
};

export const tagSizes = {
  small: { label: 'Small tag', hint: 'Keys, phones, earbuds, wallets' },
  large: { label: 'Large tag', hint: 'Bags, luggage, laptops, equipment' },
};

export const qrCodes = [
  {
    code: 'RV-7K2M9Q', size: 'small', status: 'active', ownerId: 'u1', batch: 'B-2026-01', activatedAt: '2026-11-02',
    item: { name: 'House keys', category: 'Keys', note: 'Reward for their return. Thank you!' },
    events: [
      { type: 'message', at: '2026-11-18T19:48:00', place: 'Connaught Place, New Delhi', finder: 'Ankit', text: 'Found these near Gate 3 of the metro. Left them at the help desk.' },
      { type: 'scan', at: '2026-11-18T19:42:00', place: 'Connaught Place, New Delhi' },
    ],
  },
  {
    code: 'RV-4HT8WE', size: 'large', status: 'active', ownerId: 'u1', batch: 'B-2026-01', activatedAt: '2026-11-05',
    item: { name: 'Black travel backpack', category: 'Bag', note: 'Has my work laptop inside. Please message me.' },
    events: [],
  },
  {
    code: 'RV-P3LX6D', size: 'small', status: 'active', ownerId: 'u1', batch: 'B-2026-01', activatedAt: '2026-11-11',
    item: { name: 'Bruno (beagle)', category: 'Pet', note: 'Friendly! He is microchipped.' },
    events: [{ type: 'scan', at: '2026-11-21T08:15:00', place: 'Lodhi Garden, New Delhi' }],
  },
  {
    code: 'RV-9QZ2NB', size: 'large', status: 'active', ownerId: 'u2', batch: 'B-2026-01', activatedAt: '2026-11-08',
    item: { name: 'Grey suitcase', category: 'Luggage', note: '' },
    events: [],
  },
  { code: 'RV-DEMO01', size: 'small', status: 'unassigned', ownerId: null, batch: 'B-2026-02', activatedAt: null, item: null, events: [] },
  { code: 'RV-DEMO02', size: 'small', status: 'unassigned', ownerId: null, batch: 'B-2026-02', activatedAt: null, item: null, events: [] },
  { code: 'RV-DEMO03', size: 'large', status: 'unassigned', ownerId: null, batch: 'B-2026-02', activatedAt: null, item: null, events: [] },
];
