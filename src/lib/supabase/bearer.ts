/** Plockar ut token ur en `Authorization: Bearer <token>`-header, annars null. */
export function bearer(header: string | null | undefined) {
  const m = header?.trim().match(/^Bearer\s+(\S+)$/i);
  return m ? m[1] : null;
}
