import { Schema } from 'mongoose';

import { LinkName } from '~/common/constants';

export interface ExternalLink {
  name: LinkName;
  link: string;
}

const externalLinkSchema = new Schema<ExternalLink>(
  {
    name: { type: String, enum: Object.values(LinkName), required: true },
    link: { type: String, required: true },
  },
  { _id: false },
);

export default externalLinkSchema;
