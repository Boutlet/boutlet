import { useNavigate } from 'react-router';

import { Button } from '~/components/ui/primitives/button';
import { useUiTranslation } from '~/lib/i18n';

// The verified identity is retained by Server for the future registration form.
export default function RegisterPage() {
  const ui = useUiTranslation();
  const navigate = useNavigate();
  return (
    <section className="mx-auto flex min-h-[60dvh] max-w-md flex-col items-center justify-center gap-4 text-center">
      <h1 className="text-2xl font-bold">{ui('shared.signUpIsGettingReady_79066')}</h1>
      <p className="text-sm leading-6 text-muted-foreground">
        {ui('shared.weReGettingSignUpReadyPleaseCheckBackShortly_c419a')}
      </p>
      <Button appearance="outline" tone="neutral" onClick={() => void navigate(-1)}>
        {ui('shared.back_7badb')}
      </Button>
    </section>
  );
}
