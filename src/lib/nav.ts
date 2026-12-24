export type RouteId = 'dashboard' | 'store' | 'pos' | 'inventory' | 'invoices' | 'books' | 'reports' | 'tax' | 'filing' | 'share' | 'lender' | 'credit' | 'loans' | 'remit' | 'fund' | 'security' | 'bills' | 'banking' | 'accounts' | 'recurring' | 'profile' | 'budgets' | 'send';

export const go = (id: RouteId) => {
  window.location.hash = `#/${id}`;
};
