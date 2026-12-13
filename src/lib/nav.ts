export type RouteId = 'dashboard' | 'pos' | 'inventory' | 'invoices' | 'books' | 'reports' | 'tax' | 'filing' | 'share' | 'lender' | 'credit' | 'loans' | 'remit' | 'fund' | 'security';

export const go = (id: RouteId) => {
  window.location.hash = `#/${id}`;
};
