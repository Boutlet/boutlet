import { Schema } from 'mongoose';

import { ContentCategory, DataSource } from '~/common/constants';

export interface CollectibleContent {
  category: ContentCategory;
  contentType: string;
  content: string;
  image?: string;
  tinyImage?: string;
  smallImage?: string;
  mediumImage?: string;
  largeImage?: string;
  xLargeImage?: string;
  previewImage?: string;
  dataSource: DataSource;
}

const collectibleContentSchema = new Schema<CollectibleContent>(
  {
    category: { type: String, enum: Object.values(ContentCategory), required: true },
    contentType: { type: String, required: true },
    content: { type: String, required: true },
    image: { type: String },
    tinyImage: { type: String },
    smallImage: { type: String },
    mediumImage: { type: String },
    largeImage: { type: String },
    xLargeImage: { type: String },
    previewImage: { type: String },
    dataSource: {
      type: String,
      enum: Object.values(DataSource),
      default: DataSource.ORIGINAL,
    },
  },
  { _id: false },
);

export default collectibleContentSchema;
