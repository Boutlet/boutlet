import { Link as RRLink, useLocation } from 'react-router';

interface Props extends React.ComponentProps<typeof RRLink> {}

export function Link({ to, ...props }: Props) {
  const location = useLocation();
  const samePath = location.pathname === (typeof to === 'string' ? to : to.pathname);

  return <RRLink to={to} {...(samePath && { reloadDocument: true })} {...props} />;
}
