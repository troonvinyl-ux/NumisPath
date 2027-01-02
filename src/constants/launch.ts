/** Read-only discovery is visible independently from unverified transactions.
 * These are presentation controls, never authorization or membership grants. */
export const LAUNCH = Object.freeze({
 product: 'numispath', tagline: 'Identify. Record. Collect.',
 shopBrowseEnabled: true, commerceEnabled: false,
 opportunitiesEnabled: true, opportunityResearchEnabled: false,
 freeCapacity: 250, proposedPremiumGBP: 6.99,
 freeRegistrationVerified: false, importCommitVerified: false,
 premiumPaymentsVerified: false, privateStorageVerified: false,
 supportEmail: 'troonvinyl@gmail.com', legalReviewed: false,
});
