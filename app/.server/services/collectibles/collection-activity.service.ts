import mongoose from 'mongoose';

import CollectionModel from '~/.server/db/mongoose/models/collection';
import CollectionActivityModel from '~/.server/db/mongoose/models/collection-activity';
import { searchMongoose } from '~/.server/db/mongoose/search';
import { OrderBy } from '~/common/constants';

interface SearchCollectionActivitiesArgs {
  orderBy?: OrderBy;
  limit?: number;
  collection?: string;
  itemId?: string;
  withCollection?: boolean;
  cursor?: string | null;
}

export const searchCollectionActivities = async ({
  orderBy = OrderBy.DESC,
  limit,
  collection,
  itemId,
  withCollection,
  cursor,
}: SearchCollectionActivitiesArgs) => {
  const sort: { time?: -1 | 1; _id?: 1 } = {};
  switch (orderBy) {
    case OrderBy.ASC: {
      sort.time = 1;
      sort._id = 1;
      break;
    }
    case OrderBy.DESC:
    default: {
      sort.time = -1;
      sort._id = 1;
      break;
    }
  }

  const match: Record<string, any> = {};
  if (collection) {
    match.collection = new mongoose.Types.ObjectId(collection);
  }
  if (itemId) {
    match.itemId = itemId;
  }

  const result = await searchMongoose(CollectionActivityModel(), {
    match,
    sort,
    limit,
    cursor,
  });
  if (withCollection) {
    await CollectionActivityModel().populate(result.items, {
      path: 'collection',
      model: CollectionModel(),
      select: '_id name avatar links',
      options: { lean: true },
    });
  }
  return {
    items: result.items,
    cursor: result.cursor,
  };
};
