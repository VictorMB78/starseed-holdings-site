// Runtime configuration. Edit this file after building — no rebuild needed. PLACEHOLDERS ONLY: no secrets here.
// googleClientId: the OAuth 2.0 "Web application" client ID from YOUR Google Cloud project
//   (see docs/GOOGLE_SETUP.md). Leave empty to run in preview-only mode. A client ID is public, not a secret.
// billingEnabled: false until the billing server (server/) is deployed on the SAME origin under /api.
// links: your published policy pages (drafts are in docs/legal/).
window.CV_CONFIG = {
  googleClientId: '',
  appName: 'Continuity Vault',
  earlyAccess: true, // Sample-only public release; never reads or writes customer vaults.
  billingEnabled: false,
  billingApiBase: '',
  links: { privacy: './privacy.html', terms: './terms.html', refunds: '', support: 'mailto:starseedtrustbuilder@gmail.com' }, // drafts pending attorney review
  // Public key from `npm run gen-entitlement-key` (server/). Lets paying users keep writing for up to 72h if the
  // billing server is down. Without it, an outage means read-only (read/load/export always work).
  entitlementPublicKey: null,
  // Work Continuity notebook: kept in the source, OFF for the first commercial release.
  features: { workNotebook: false, encryption: false },
};
