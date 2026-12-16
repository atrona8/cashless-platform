/** Ajouts de l'audit du back-office, mission AU-5 : modification du catalogue et délégation (UX-013). */
export const ADDED_AU5 = [
  ['updateCatalogItem', 'PATCH', '/catalog-items/{item_id}'],
  ['updateCatalogCategory', 'PATCH', '/catalog-categories/{category_id}'],
  ['setCatalogPolicy', 'PUT', '/points-of-sale/{pos_id}/catalog-policy'],
] as const;
