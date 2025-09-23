import { useLocation } from 'react-router';

export default function useFeedParam() {
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  return params.get('feed');
}
