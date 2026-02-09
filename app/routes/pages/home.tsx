import { redirect } from 'react-router';

export const loader = async () => {
  return redirect('/agents/discover?orderBy=lifetime-avg-score');
};
