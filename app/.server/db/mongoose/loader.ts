import AssetModel from './models/asset';
import AssetReferenceModel from './models/asset-reference';
import AssetStatModel from './models/asset-stat';
import CollectibleModel from './models/collectible';
import CollectionModel from './models/collection';
import CollectionActivityModel from './models/collection-activity';
import CollectionBoardModel from './models/collection-board';
import ScrapIssueModel from './models/logs/scrap-issue';
import SocialModel from './models/social';
import SocialPaywallContentModel from './models/social-paywall-content';
import SocialProviderModel from './models/social-provider';
import ScrapHistoryModel from './models/stores/scrap-history';
import ScrapStoreModel from './models/stores/scrap-store';
import TgChannelModel from './models/tg-channel';
import TgMessageModel from './models/tg-message';
import TickerModel from './models/ticker';
import TopAssetModel from './models/top-asset';
import TopCollectionModel from './models/top-collection';

// TODO: Mongoose 모델 추가할 때마다 모델 초기화 코드 추가
export const loadMongoose = () => {
  TickerModel();
  TopAssetModel();
  AssetModel();
  AssetStatModel();
  AssetReferenceModel();
  TopCollectionModel();
  CollectionBoardModel();
  CollectionModel();
  CollectionActivityModel();
  CollectibleModel();
  TgChannelModel();
  TgMessageModel();
  ScrapIssueModel();
  ScrapStoreModel();
  ScrapHistoryModel();
  // social
  SocialModel();
  SocialProviderModel();
  SocialPaywallContentModel();
};
