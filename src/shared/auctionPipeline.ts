// One server-owned runtime contract for all SWISH/NumisPath clients.
// This module contains no credentials, React, provider requests or database operations.
export {AUCTION_RUNTIME_REVISION,AUCTION_JOB_RESPONSE_LIMIT_MS,reportedAuctionJob,auctionDeadline} from '../supabase/functions/_shared/swishAuctionRuntime';
export const auctionEndpoint='swish-opportunities';
export const auctionHandlerRevision='auction-engine-20261223-v3';
export const auctionResearchRevision='auction-native-research-20261224-v2';
