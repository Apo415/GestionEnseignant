/**
 * Date de création au format YYYY-MM-DD (calendrier local), pour filtrer avec <input type="date" />.
 */
export function dateCreationYYYYMMDD(value) {
  if (value == null || value === '') return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Indique si createdAt tombe dans [dateDe, dateA] (inclus). Chaînes vides = pas de borne.
 */
export function matchesCreationDateRange(createdAt, dateDe, dateA) {
  const cd = dateCreationYYYYMMDD(createdAt);
  if (!cd) return !(dateDe || dateA);
  if (dateDe && cd < dateDe) return false;
  if (dateA && cd > dateA) return false;
  return true;
}
