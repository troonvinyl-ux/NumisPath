# NumisPath — approved screen reference

Product owner supplied the approved eight-screen reference on 15 December 2026. This document preserves its visible design and workflow requirements. The original image in the conversation is the visual authority; this is its textual specification, not a replacement artwork.

## Visual system
- Mobile-first specialist application, with a dark navy background, slightly lighter blue/navy cards, subtle blue-grey borders, warm gold primary actions and active states, white primary text and muted blue-grey secondary text.
- Compact, legible sans-serif interface, restrained rounded rectangles, clear hierarchy and consistent spacing. Gold is used for primary actions, selected navigation and small accents rather than everywhere.
- Green confirmation/collection-only status; amber provisional attribution status.
- Top app bars have back navigation, clear screen titles and short explanatory subtitles. Persistent lower navigation on Home and Collection: Home, Record, Identify (prominent circular gold scanner action), Sell, More.
- Use the supplied reference's proportions, layout, density and camera treatment rather than redesigning into a generic website. On larger screens adapt responsively without losing the visual identity.
- Example coin images, names, 248 coins, £4,860, prices, storage locations and measurements in the reference are illustrative only. Production screens use actual authenticated records, actual photos and actual valuations.

## Priority screens and workflow

### 04 / Core — NumisPath home
Brand and Identify / Record / Sell strapline; compact collection hero ("Discover more. Keep every story.", Powered by SWISH AI); real coin count and estimated value; distinct Identify (SWISH ID Studio), Record (My collection), Sell (Listing Studio) rows; collection tools (storage, labels, QR) and supplies under Continue exploring.

### 05 / Identify — SWISH ID Studio
Private collection workflow. Large camera preview with central dashed square coin guide, flash, zoom, gallery, torch, round gold shutter. Obverse and reverse thumbnails; optional edge photo. SWISH guidance panel; Numista N#, weight / size, Ask SWISH controls. Primary Done · build item; secondary Specialist tools. Preserve actual captured photographs and existing shared photographic functions.

### 12 / Identify — Review your item
Obverse/reverse photos side by side, provisional attribution badge where warranted, editable item title, weight/diameter, condition notes, collection description and review attribution. Primary Add to collection; secondary Continue photographs. No listing created at this stage.

### 14 / Identify — Added to collection
Green confirmation, both faces, saved item details and Collection only badge. Original photos and attribution saved; no eBay listing created. Assign storage and Research value options; Identify another coin and Open saved item actions.

### 20 / Record — My collection
Actual collection count, private by default, search, All / Collection / For sale / Sold filters; Organise & print labels (storage and QR tools); compact rows with coin image, title, useful attribution/measurements/storage, and chevron to the permanent record. Identify a coin primary action; bottom navigation.

### 21 / Record — Coin record
Permanent existing item identity, both coin faces, current status, title, attribution/measurements/storage. Edit item details, Storage & QR label, Market value, Evidence & references; Sell this coin and Back to collection. Do not create a duplicate item when transitioning to selling.

### 34 / Sell — SWISH Listing Studio
Same camera and evidence experience as ID Studio: central dashed square, flash, zoom, gallery, torch, shutter, photo thumbnails, optional edge, SWISH guidance, Numista N#, weight / size and Ask SWISH. Primary Done · build listing; secondary Photo tools. Distinct selling intent.

### 36 / Sell — Review your listing
Both faces, editable eBay title, GBP price, description, item specifics, photos, delivery controls; Approve & list on eBay and Save draft for later. Actual publication uses existing SWISH eBay binding and services. Never claim publication until confirmed.

## Architecture and acceptance
- NumisPath is Coins-only; reuse SWISH main's existing OnSpace backend, identity, tenant, subscriber/owner checks, canonical inventory, AI, photo and eBay services. No new backend, duplicate account or duplicate collection.
- The visual reference governs presentation; the working SWISH application governs shared functionality. Do not replace the approved design with a generic multi-niche SWISH web layout merely to obtain backend parity.
- The reference is illustrative, not a claim that each feature has been implemented or tested.
- Future UI changes should be checked against all eight screens, with real authenticated account/session and collection testing as separate acceptance requirements.
