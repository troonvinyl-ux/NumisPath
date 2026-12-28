/** Release switches are deliberately closed until shared-backend acceptance.
 * These are presentation controls, never authorization or membership grants. */
export const LAUNCH = Object.freeze({
 product: 'numispath', tagline: 'Identify. Record. Collect.',
 commerceEnabled: false, opportunitiesEnabled: false,
 freeCapacity: 250, proposedPremiumGBP: 6.99,
 freeRegistrationVerified: false, importCommitVerified: false,
 premiumPaymentsVerified: false, privateStorageVerified: false,
 supportEmail: 'troonvinyl@gmail.com', legalReviewed: false,
});
