export const LAUNCH_CHECKLIST_SECTIONS = [
  [
    "entry",
    "Public entry pages",
    [
      "Approve home page design, branding, wording and mobile layout.",
      "Confirm the exact destination encoded in the printed QR label.",
      "Approve the QR landing page design, copy and free registration call to action.",
      "Test the printed QR code on a phone not already signed in.",
      "Test all navigation, registration, login and back buttons on mobile and desktop."
    ]
  ],
  [
    "register",
    "Free registration and accounts",
    [
      "Register a brand-new free collector without an eBay account, using existing SWISH authentication.",
      "Verify email confirmation where required, sign out, sign in again and reset password.",
      "Verify logged-in navigation and account status persist across refresh.",
      "Save a coin, log out and back in; verify the coin, images and details remain.",
      "Test two collectors and verify neither can access or delete the other's coins."
    ]
  ],
  [
    "scanner",
    "Shared full-screen scanner",
    [
      "Identify opens the genuine shared SWISHFlip niche Studio directly.",
      "Capture full-quality obverse and reverse photos in the correct order.",
      "Verify autofocus, zoom and torch where supported.",
      "Retake either side; no black frames, screenshot-quality capture or broken orientation.",
      "Test permissions and recovery after phone sleep on iPhone and Android."
    ]
  ],
  [
    "gallery",
    "Batch gallery upload",
    [
      "Select multiple images for multiple coins in a single gallery action.",
      "Pair obverse and reverse; allow quick correction, reordering and removal.",
      "Process and identify coins in a visible queue using the same pipeline as camera capture.",
      "Individual failures can be retried without restarting the batch.",
      "Test mixed resolutions, orientations and odd numbers of photos."
    ]
  ],
  [
    "hoover",
    "Pixel Hoover / NumisEdge",
    [
      "Use the existing shared processing pipeline and preserve successful rim-refinement work.",
      "Reliably find the coin in clear photos and construct a closed fence at the actual metal rim.",
      "Remove exterior pixels only; protect all interior coin details.",
      "Remove shadows, tan halos, paper texture, stray scratches and hairs without clipping metal.",
      "Pass suitable round milled coin photos.",
      "Pass suitable square milled coin photos.",
      "Pass suitable polygonal coins including seven-sided 50p.",
      "Pass suitable scalloped and other regular shapes.",
      "Test irregular hammered and ancient coins.",
      "Automatically crop closely, centre and export true transparent PNG on a black display canvas.",
      "Generate compact processed PNG thumbnails; preserve detail in larger processed images.",
      "Handle poor, damaged or clipped photographs and uncertain fences with a clear retry or retake; never silently save a black image.",
      "Repeat both-side tests across resolutions, backgrounds and previous 50p/shadow failures."
    ]
  ],
  [
    "identify",
    "Coin identification and results",
    [
      "Use the identical shared SWISH Coins identification engine; investigate any discrepancies.",
      "Correctly identify clear modern/milled test coins by country, year, denomination and monarch where applicable.",
      "Provide defensible geographic area/empire and historical period for difficult coins; include metal/type when supported.",
      "For impossible attribution, show an honest unidentified result, invite more evidence and allow saving for later review.",
      "Never invent dates, rulers or catalogue references.",
      "Show both processed images, uncertainty and catalogue match where supported; allow correction and saving.",
      "Show valuation only where evidence supports it."
    ]
  ],
  [
    "speed",
    "Collection performance — launch blocker",
    [
      "Audit actual request sources, payloads, image sizes, counts and load timings; check for eBay calls.",
      "Read collection from existing SWISH OnSpace database; separate optional eBay sync from browsing.",
      "Home and Identify open independently of inventory; Home uses true totals, count and one or two recent coins.",
      "Fetch metadata and compact processed PNG thumbnails in pages; lazy-load off-screen images and request larger images only on demand.",
      "Cache inventory and thumbnails per authenticated user; show cache immediately and refresh changes in background.",
      "Back navigation, switching tabs, sleep/wake and reopening preserve list data and position without full reload.",
      "Adding, editing or deleting updates cached records and totals without refetching the whole collection.",
      "Prevent cross-account cache leaks; handle expiry, offline and stale states gracefully.",
      "Test real mobile connection with 250 and 1,000+ coins; target first usable page within 2s, cached return within 0.5s and scanner opening within 1s."
    ]
  ],
  [
    "inventory",
    "Inventory management",
    [
      "Provide an obvious Delete action on the collection or coin detail.",
      "Confirm before deletion and restrict it to the authenticated owner.",
      "Update item count and total value immediately after deleting.",
      "Deleted records stay deleted after refresh, logout/login and subsequent sync.",
      "Deleting a collection record must not silently end an eBay listing.",
      "Verify add, view, edit and delete persist in the existing database."
    ]
  ],
  [
    "pricing",
    "Subscriber pricing decisions",
    [
      "Agree free plan and collection limit (previous proposal 0–249 coins, scan, identify, process and catalogue).",
      "Agree paid collection tiers (previous proposal £6.99/month for 250–499).",
      "Agree premium features, pricing, costs, quotas and limits (previous proposal £6.99/month add-on).",
      "Agree a prompt paid-tier implementation timetable and upgrade journey; paid tier need not block initial free launch if agreed."
    ]
  ],
  [
    "release",
    "Final production acceptance",
    [
      "Complete printed QR → free registration → scan both sides → remove background → identify → save → logout/login → collection → delete.",
      "Repeat end-to-end with bulk upload and an unidentified coin; no lost images, duplicates or fatal errors.",
      "Verify production HTTPS, live links, privacy/terms and support contact.",
      "Confirm no existing SWISH niche regresses and no duplicate backend is created.",
      "Demonstrate ordinary-coin workflow around 20 seconds on a reasonable connection; record actual timings.",
      "All sections signed off on production; no unresolved launch blockers. Approve printing labels and welcoming collectors."
    ]
  ]
] as const;

// Context is not a sign-off; all checklist tasks start unapproved.
export const LAUNCH_CHECKLIST_EVIDENCE: Readonly<Record<string, string>> = {
  "entry": "The QR destination and public entry routes were checked during an earlier release; repeat the physical printed-label and new-visitor checks on this release.",
  "register": "Verify new free collector registration, login, persistence and two-account isolation on production.",
  "scanner": "The shared camera adapter is present in source. Test capture quality, permissions, zoom and torch on real phones.",
  "gallery": "Batch pairing, processing and retry exist in source; production device acceptance remains.",
  "hoover": "NumisEdge 2.0.2 isolated both sides of the supplied bronze and silver coins in local tests with source RGB preservation. Confirm production deployment, real-device tests and the remaining shape/background cases.",
  "identify": "The existing shared identification engine remains in use. Verify attribution and uncertainty with real modern and difficult coins.",
  "speed": "Check actual authenticated page, cache and scanner timings on a mobile connection; targets are not measured acceptance.",
  "inventory": "Verify scoped collection persistence, edits and deletion with a real collector account.",
  "pricing": "Agree the proposed limits, pricing and premium features before enabling payments.",
  "release": "Manual approval only: verify deployed revision, end-to-end collector acceptance, support and legal review."
};
