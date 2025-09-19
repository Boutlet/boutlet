import { Schema } from 'mongoose';

import { NetworkExplorer } from '~/common/network-explorer';

export interface ExplorerLink {
  name: NetworkExplorer;
  link: string;
}

const explorerLinkSchema = new Schema<ExplorerLink>(
  {
    name: { type: String, enum: Object.values(NetworkExplorer), required: true },
    link: { type: String, required: true },
  },
  { _id: false },
);

export default explorerLinkSchema;
