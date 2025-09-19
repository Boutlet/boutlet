import { Schema } from 'mongoose';

export interface CollectibleTrait {
  category?: string;
  traitType: string;
  value: string;
}

const collectibleTraitSchema = new Schema<CollectibleTrait>(
  {
    category: { type: String },
    traitType: { type: String, required: true },
    value: { type: String, required: true },
  },
  { _id: false },
);

export default collectibleTraitSchema;
