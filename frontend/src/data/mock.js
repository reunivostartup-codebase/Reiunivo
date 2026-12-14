// Demo users. Tags come from the API (see src/__mock__/tags.json).
// isAdmin and superAdmin are what the backend sends with the user: isAdmin turns on the Admin view (Print Studio),
// superAdmin adds the Team page. The demo admin has both switched on.

export const users = [
  { id: 'u1', name: 'Priya Sharma', email: 'priya@demo.com', mobile: '9876543210', password: 'demo123', role: 'user', isAdmin: false, superAdmin: false },
  { id: 'u2', name: 'Rahul Verma', email: 'rahul@demo.com', mobile: '9876500001', password: 'demo123', role: 'user', isAdmin: false, superAdmin: false },
  { id: 'a1', name: 'Reunivo Team', email: 'admin@reunivo.app', mobile: '9876500002', password: 'admin123', role: 'admin', isAdmin: true, superAdmin: true },
];
