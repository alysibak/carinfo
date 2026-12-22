import { Navigate, useParams } from 'react-router-dom';
import { COLLECTIONS } from '../config/collections';
import { searchQueryToParams } from '../utils/searchParams';

/**
 * A shortlist's old address: the search it was, with its filters and order,
 * one car per model. An unknown one opens the front page, where the needs are.
 */
export default function CollectionMoved() {
  const { collectionId = '' } = useParams();
  const collection = COLLECTIONS[collectionId];
  const to = collection
    ? `/search?${searchQueryToParams({ ...collection.query, collapseByModel: true }, 1).toString()}`
    : '/#start';
  return <Navigate to={to} replace />;
}
