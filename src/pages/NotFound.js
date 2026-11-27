import { Button, EmptyState } from '../components/common';
import { ROUTES } from '../constants/routes';

export default function NotFound() {
  return (
    <EmptyState icon="🧭" title="This page got lost" action={<Button to={ROUTES.HOME}>Take me home</Button>}>
      Unlike your things, we can't find it.
    </EmptyState>
  );
}
