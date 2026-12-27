export interface LaunchCodeTask { section:string; task:number; work:string }
/** Source implementation is not physical-device, production or owner acceptance. */
export const LAUNCH_CODE_TASKS:readonly LaunchCodeTask[]=[
 {section:'gallery',task:0,work:'Multi-image gallery input accepts supported photographs with size validation.'},
 {section:'gallery',task:1,work:'Pair review supports reordering, removal, swapping sides and retaining an odd final photograph.'},
 {section:'gallery',task:2,work:'A visible per-coin queue uses the shared photo and identification adapters.'},
 {section:'gallery',task:3,work:'Individual retries retain the same capture ID, including retrying an interrupted save.'},
 {section:'identify',task:3,work:'Unattributed coins can be saved with their originals for later evidence and review.'},
 {section:'identify',task:5,work:'Both faces, provisional confidence, catalogue evidence and collector corrections are shown.'},
 {section:'identify',task:6,work:'Valuation rejects unavailable evidence and recovers currency only from explicit recorded evidence.'},
 {section:'speed',task:1,work:'Private collector reads go directly to the existing SWISH items table without an eBay sync.'},
 {section:'speed',task:2,work:'Home and Identify do not wait for inventory; recent photos and true totals use independent queries.'},
 {section:'speed',task:3,work:'Collection pages use bounded metadata projections, lazy photographs and verified thumbnail preference.'},
 {section:'speed',task:4,work:'Inventory is cached in memory under authenticated user and tenant keys with stale background refresh.'},
 {section:'speed',task:5,work:'URL filters and account-scoped list/scroll position survive route changes within the cache lifetime.'},
 {section:'speed',task:6,work:'Verified save, edit and delete readbacks patch records, counts and value totals without a full collector reload.'},
 {section:'speed',task:7,work:'Auth changes clear the private query cache; offline and stale errors preserve previously loaded records.'},
 {section:'inventory',task:0,work:'Eligible private collector coin detail includes an explicit Delete coin action.'},
 {section:'inventory',task:1,work:'Deletion requires confirmation, scope verification and a tenant/status/revision-constrained database delete.'},
 {section:'inventory',task:2,work:'A confirmed deletion patches cached list rows, count and currency-grouped totals.'},
 {section:'inventory',task:4,work:'Private deletion does not call an eBay endpoint or silently end a listing.'},
];
