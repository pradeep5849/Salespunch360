/**
 * Reviewer exceptions are opt-in and restricted to explicitly configured user
 * and company UUID pairs. Never infer reviewer status from email or role.
 */
export function isPlayReviewPrincipal(
  user: { id: string; companyId: string | null },
  allowlist = process.env.PLAY_REVIEW_PRINCIPALS,
): boolean {
  if (!user.companyId || !allowlist) return false;
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!uuid.test(user.id) || !uuid.test(user.companyId)) return false;
  return allowlist.split(",").some(entry =>
    entry.trim() === user.companyId + ":" + user.id);
}
