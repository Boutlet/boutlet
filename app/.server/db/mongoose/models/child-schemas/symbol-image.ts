import { Schema } from 'mongoose';

export interface SymbolImage {
  contentType: string;
  tiny: string;
  small: string;
  medium: string;
  large: string;
}

const symbolImageSchema = new Schema<SymbolImage>(
  {
    contentType: { type: String, required: true },
    tiny: { type: String, required: true },
    small: { type: String, required: true },
    medium: { type: String, required: true },
    large: { type: String, required: true },
  },
  { _id: false },
);

export default symbolImageSchema;
