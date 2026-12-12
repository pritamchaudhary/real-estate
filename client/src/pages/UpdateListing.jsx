import { useParams } from 'react-router-dom';
import ListingEditor from '../components/ListingEditor';

export default function UpdateListing() {
  const { listingId } = useParams();
  return <ListingEditor mode="edit" listingId={listingId} />;
}
