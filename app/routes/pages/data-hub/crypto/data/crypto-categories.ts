import { AssetCategory } from '~/common/constants';

export const CRYPTO_CATEGORY_OPTIONS: { label: string; value: string }[] = [
  {
    label: AssetCategory.STABLECOIN,
    value: AssetCategory.STABLECOIN,
  },
  {
    label: AssetCategory.AI,
    value: AssetCategory.AI,
  },
  {
    label: 'defi-dex',
    value: 'defi-dex',
  },
  {
    label: AssetCategory.GAMING,
    value: AssetCategory.GAMING,
  },
  {
    label: 'creative',
    value: 'creative',
  },
  // {
  //   label: AssetCategory.MEME,
  //   value: AssetCategory.MEME,
  // },
];
