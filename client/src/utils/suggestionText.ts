import { t, tp } from '../i18n';
import type { SearchSuggestion } from '../services/api';
import { KIND_COPY, modelName, yearSpan } from './vehicleKinds';

/** A row of the search box's list: "Honda Civic", "Hybrid SUVs"; a make past the cars reads "Britax car seats". */
export function suggestionLabel(s: SearchSuggestion): string {
  if (!s.vehicle) return t(s.label, s.vars);
  return s.vehicle.type === 'make'
    ? t(KIND_COPY[s.vehicle.kind].ofMake, { make: s.label })
    : modelName(s.label);
}

/** Under it: what it is, or the kind, the years and the recalls of a make or model past the cars. */
export function suggestionSublabel(s: SearchSuggestion): string | undefined {
  const v = s.vehicle;
  if (!v) return s.sublabel && t(s.sublabel, s.vars);
  return [
    v.type === 'model' ? t(KIND_COPY[v.kind].title) : null,
    v.first != null && v.last != null ? yearSpan(v.first, v.last) : null,
    v.type === 'make'
      ? tp(v.count, '{count} model', '{count} models')
      : tp(v.count, '{count} recall', '{count} recalls'),
  ]
    .filter(Boolean)
    .join(' · ');
}
