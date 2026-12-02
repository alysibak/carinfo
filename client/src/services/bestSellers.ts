import * as api from './api';
import type { BestSellers } from '../types/car.types';

/** One request a page load, shared by the board and the home page's featured car. */
let request: Promise<BestSellers> | null = null;

export function loadBestSellers(): Promise<BestSellers> {
  request ??= api.getBestSellers().catch((error: unknown) => {
    request = null;
    throw error;
  });
  return request;
}
