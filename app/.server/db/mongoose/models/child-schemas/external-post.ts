import { Schema } from 'mongoose';

export interface ExternalPost {
  source: string;
  baseUrl?: string;
  link: string;
}

const externalPostSchema = new Schema<ExternalPost>(
  {
    source: { type: String, required: true },
    baseUrl: { type: String },
    link: { type: String, required: true },
  },
  { _id: false },
);

export default externalPostSchema;
