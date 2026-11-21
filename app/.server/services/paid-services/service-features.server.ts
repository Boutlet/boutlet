export function serviceFeatures(environment = process.env) {
  return {
    catalog: environment.PAID_SERVICES_CATALOG_ENABLED === 'true',
    checkout: environment.PAID_SERVICES_CHECKOUT_ENABLED === 'true',
    trial: environment.PAID_SERVICES_TRIAL_ENABLED === 'true',
    editor: environment.PAID_SERVICES_EDITOR_ENABLED === 'true',
  };
}
