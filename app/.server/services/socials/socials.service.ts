import type { ObjectId } from 'mongoose';

import AssetModel from '~/.server/db/mongoose/models/asset';
import AssetStatModel from '~/.server/db/mongoose/models/asset-stat';
import SocialModel, { type Social } from '~/.server/db/mongoose/models/social';
import SocialProviderModel from '~/.server/db/mongoose/models/social-provider';
import { MeiliIndex, search } from '~/.server/lib/meilisearch';
import { OrderBy, SocialLang, type SocialType } from '~/common/constants';
import type { Lean } from '~/common/types';

interface SearchSocialArgs {
  types?: SocialType[];
  lang?: string;
  orderBy?: OrderBy;
  limit?: number;
  keyword?: string;
  symbols?: string[];
  categories?: string[];
  tags?: string[];
  visibility?: boolean;
  withTranslated?: boolean;
  status?: 'draft' | 'published' | 'archived';
  from?: Date;
  to?: Date;
  cursor?: string | null;
  select?: string[];
}

export const searchSocials = async ({
  types,
  lang,
  orderBy,
  limit,
  keyword,
  symbols,
  categories,
  tags,
  visibility = true,
  withTranslated = true,
  status = 'published',
  from,
  to,
  cursor,
  select,
}: SearchSocialArgs) => {
  const sort = (() => {
    switch (orderBy) {
      case OrderBy.DESC:
        return ['publishedAt:desc', 'id:asc'];
      case OrderBy.ASC:
        return ['publishedAt:asc', 'id:asc'];
      default:
        return ['id:asc'];
    }
  })();

  const filter = (() => {
    const filters: string[] = [];
    switch (orderBy) {
    }
    if (types && types.length > 0) {
      filters.push(`type IN [${types.map((t) => `"${t}"`).join(', ')}]`);
    }
    if (lang) {
      if (!withTranslated) {
        if (Object.values(SocialLang).includes(lang as SocialLang)) {
          filters.push(`lang = "${lang}"`);
        } else {
          filters.push(`lang = "${SocialLang.EN}"`); // 기본값 영어
        }
      } else {
        filters.push(`lang = "${lang}" OR (lang != "${lang}" AND isTranslated = true)`);
      }
    }
    if (symbols && symbols.length > 0) {
      filters.push(`symbols IN [${symbols.map((s) => `"${s}"`).join(', ')}]`);
    }
    if (categories && categories.length > 0) {
      filters.push(`categories IN [${categories.map((c) => `"${c}"`).join(', ')}]`);
    }
    if (tags && tags.length > 0) {
      filters.push(`tags IN [${tags.map((t) => `"${t}"`).join(', ')}]`);
    }
    if (visibility !== undefined) {
      filters.push(`visibility = ${visibility}`);
    }
    if (status) {
      filters.push(`status = "${status}"`);
    }
    if (from) {
      filters.push(`publishedAt >= ${from.getTime()}`);
    }
    if (to) {
      filters.push(`publishedAt <= ${to.getTime()}`);
    }
    return filters;
  })();

  const attributesToRetrieve = (() => {
    switch (orderBy) {
      case OrderBy.DESC:
      case OrderBy.ASC:
        return ['_id', 'id', 'type', 'lang', 'symbols', 'tags', 'publishedAt'];
      default:
        return ['_id', 'id', 'type', 'lang', 'symbols', 'categories', 'tags'];
    }
  })();

  const searchResult = await search(MeiliIndex.SOCIAL, {
    query: keyword,
    sort,
    filter,
    limit,
    cursor,
    attributesToRetrieve,
  });

  const mongoSort = (() => {
    switch (orderBy) {
      case OrderBy.DESC:
        return { publishedAt: -1, _id: 1 };
      case OrderBy.ASC:
        return { publishedAt: 1, _id: 1 };
      default:
        return { _id: 1 };
    }
  })();

  const result =
    select && select.length > 0
      ? await SocialModel()
          .find({
            _id: { $in: searchResult.items.map((item) => item._id) },
          })
          .select(select.join(' '))
          .sort(mongoSort as any)
          .lean<Lean<Social[]>>()
      : await SocialModel()
          .find({
            _id: { $in: searchResult.items.map((item) => item._id) },
          })
          .sort(mongoSort as any)
          .lean<Lean<Social[]>>();
  await AssetStatModel().populate(result, {
    path: 'ref.assetStats',
    model: AssetStatModel(),
    select: '_id asset',
    options: {
      lean: true,
      populate: {
        path: 'asset',
        model: AssetModel(),
        options: { lean: true },
      },
    },
  });
  await SocialProviderModel().populate(result, {
    path: 'provider',
    model: SocialProviderModel(),
    options: { lean: true },
  });

  return {
    items: result,
    cursor: searchResult.cursor,
  };
};

export const findSocialById = async (_id: string | ObjectId) => {
  const social = await SocialModel()
    .findOne({
      _id,
    })
    .populate({
      path: 'ref.assetStats',
      model: AssetStatModel(),
      select: '_id asset lastPrice lastPriceChange lastPriceChangePercent',
      options: {
        lean: true,
        populate: {
          path: 'asset',
          model: AssetModel(),
          options: { lean: true },
        },
      },
    })
    .populate({
      path: 'provider',
      model: SocialProviderModel(),
      options: { lean: true },
    })
    .lean<Lean<Social>>();
  return social;
};
