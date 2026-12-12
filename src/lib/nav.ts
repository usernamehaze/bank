export type RouteId = 'dashboard' | 'books' | 'credit' | 'loans' | 'remit' | 'fund' | 'security';

export const go = (id: RouteId) => {
  window.location.hash = `#/${id}`;
};
