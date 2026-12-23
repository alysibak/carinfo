import type { Wording } from '@carinfo/shared/wording';
import { t } from './index';
import { fmtDecimal } from './format';

/** The words shared with the server (server/src/shared), said in the reader's language. */
export const wording: Wording = {
  t,
  number: (value, decimals = 0) => fmtDecimal(value, decimals),
};
