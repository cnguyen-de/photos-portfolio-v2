/** Who runs the site, as on https://www.may-solutions.io/impressum. A change belongs in both places. */
export const OPERATOR = {
  name: 'May Solutions UG (haftungsbeschränkt)',
  director: 'Minh Chi Nguyen',
  register: 'Amtsgericht Frankfurt am Main, HRB\u00a0135446',
  vat: 'DE370068156',
}

// Written with `btoa`, so that programs that collect addresses find none in the files of the app.
const ADDRESS = 'RWxsYS1CZXJnbWFubi1NaWNoZWwtU3RyLiAzLCA2MDQzOCBGcmFua2Z1cnQgYW0gTWFpbg=='
const EMAIL = 'Y29udGFjdEBtYXktc29sdXRpb25zLmlv'
export const operatorAddress = () => atob(ADDRESS)
export const operatorEmail = () => atob(EMAIL)
