import { Schema } from 'mongoose';

import { ContractCustom, ContractExtension, ContractStandard } from '~/common/constants';
import { Network } from '~/common/network';

export interface Contract {
  label?: string;
  network: Network;
  address: string;
  contract?: ContractStandard | ContractCustom;
  extensions?: ContractExtension[];
  decimals?: number;
}

const contractSchema = new Schema<Contract>(
  {
    label: { type: String },
    network: { type: String, enum: Object.values(Network), required: true },
    address: { type: String, required: true },
    contract: {
      type: String,
      enum: [...Object.values(ContractStandard), ...Object.values(ContractCustom)],
    },
    extensions: { type: [String], enum: Object.values(ContractExtension) },
    decimals: { type: Number },
  },
  { _id: false },
);

export default contractSchema;
