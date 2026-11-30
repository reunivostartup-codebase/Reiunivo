// Static lookups and demo users. Tags come from the API (see src/__mock__/tags.json).

export const users = [
  { id: 'u1', name: 'Priya Sharma', email: 'priya@demo.com', mobile: '9876543210', password: 'demo123', role: 'user' },
  { id: 'u2', name: 'Rahul Verma', email: 'rahul@demo.com', mobile: '9876500001', password: 'demo123', role: 'user' },
  { id: 'a1', name: 'Reunivo Team', email: 'admin@reunivo.app', mobile: '9876500002', password: 'admin123', role: 'admin' },
];

export const categories = {
  Keys: '🔑', Wallet: '👛', Bag: '🎒', Phone: '📱', Laptop: '💻', Luggage: '🧳', Pet: '🐶', Other: '📦',
};

export const tagSizes = {
  small: { label: 'Small tag', hint: 'Keys, phones, earbuds, wallets' },
  large: { label: 'Large tag', hint: 'Bags, luggage, laptops, equipment' },
};
