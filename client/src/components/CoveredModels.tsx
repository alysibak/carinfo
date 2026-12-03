import { Link } from 'react-router-dom';
import type { CoveredModel } from '@carinfo/types/records.types';
import { tp } from '../i18n';

/** [[2003, 2008], [2016, 2016]] → "2003–2008, 2016". */
const yearsText = (years: CoveredModel['years']) =>
  years.map(([from, to]) => (from === to ? `${from}` : `${from}–${to}`)).join(', ');

/** The models a recall or an investigation covers, each to its page; the rest counted. */
export default function CoveredModels({ models, more }: { models: CoveredModel[]; more: number }) {
  if (!models.length) return null;
  return (
    <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
      {models.map((model) => {
        const label = `${yearsText(model.years)} ${model.make} ${model.name}`;
        return (
          <li key={label} className="min-w-0">
            {model.path ? (
              <Link
                to={model.path}
                className="text-zinc-200 hover:text-white underline underline-offset-4 decoration-zinc-700 hover:decoration-zinc-400"
              >
                {label}
              </Link>
            ) : (
              <span className="text-zinc-300">{label}</span>
            )}
          </li>
        );
      })}
      {more > 0 && (
        <li className="text-zinc-500">
          {tp(more, 'and {count} more model', 'and {count} more models', { count: more })}
        </li>
      )}
    </ul>
  );
}
