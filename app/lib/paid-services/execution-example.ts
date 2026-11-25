export const boutletExecutionExample = String.raw`// verify-boutlet-execution.mjs · Node.js 22+ · npm install jose
import { createHash, createPublicKey } from 'node:crypto';
import { jwtVerify } from 'jose';

const kid = process.env.BOUTLET_EXECUTION_KID?.trim();
const configuredKey = process.env.BOUTLET_EXECUTION_PUBLIC_KEY?.trim();
if (!kid || !configuredKey) throw new Error('Missing Boutlet key configuration');

const keyText = configuredKey
  .replace(/^(['"])([\s\S]*)\1$/, '$2')
  .replace(/\\+[rn]/g, '\n')
  .trim();
const pem = /^-----BEGIN PUBLIC KEY-----([\s\S]+)-----END PUBLIC KEY-----$/.exec(keyText);
const base64 = (pem?.[1] ?? keyText).replace(/\s/g, '');
const publicKey = createPublicKey({
  key: Buffer.from(base64, 'base64'),
  format: 'der',
  type: 'spki',
});
if (publicKey.asymmetricKeyType !== 'ed25519' ||
    publicKey.export({ format: 'der', type: 'spki' }).toString('base64') !== base64) {
  throw new Error('Expected an Ed25519 SPKI public key');
}

// This checks inbound execution and status requests from Boutlet.
// The server uses a saved binding with origin, audience, serviceId,
// serviceVersionId and bindingId to match those requests.
// For Node handlers use req.method, req.url, req.headers.authorization and
// req.headers['idempotency-key']. Pass the body Buffer captured before parsing.
// GET uses an empty Buffer and routeRunId from the matched route.
export async function verifyBoutletExecution(request, binding) {
  const { method, target, authorization, idempotencyKey, rawBody, routeRunId } = request;
  const { origin, audience, serviceId, serviceVersionId, bindingId } = binding;
  const registered = new URL(origin);
  if (registered.protocol !== 'https:' || registered.href !== registered.origin + '/' ||
      ![audience, serviceId, serviceVersionId, bindingId].every(
        (value) => typeof value === 'string' && value.length > 0,
      )) {
    throw new Error('Invalid seller binding configuration');
  }

  const operation = method === 'POST' ? 'execute' : method === 'GET' ? 'status' : null;
  const token = typeof authorization === 'string'
    ? /^Bearer[ \t]+(\S+)$/i.exec(authorization)?.[1]
    : undefined;
  if (!token || !operation || !Buffer.isBuffer(rawBody) ||
      (method === 'GET' && rawBody.length !== 0) ||
      typeof target !== 'string' || !target.startsWith('/') ||
      target.startsWith('//') || target.includes('#')) {
    throw new Error('Invalid Boutlet request');
  }

  const { protectedHeader, payload } = await jwtVerify(token, publicKey, {
    algorithms: ['EdDSA'],
    issuer: 'boutlet',
    audience,
    typ: 'JWT',
    requiredClaims: ['iat', 'nbf', 'exp', 'jti', 'sub'],
    maxTokenAge: 60,
  });
  const bodyHash = 'sha256:' + createHash('sha256').update(rawBody).digest('hex');
  if (protectedHeader.kid !== kid || protectedHeader.typ !== 'JWT' ||
      ![payload.iat, payload.nbf, payload.exp].every(Number.isSafeInteger) ||
      typeof payload.jti !== 'string' || !payload.jti ||
      payload.serviceId !== serviceId || payload.serviceVersionId !== serviceVersionId ||
      payload.bindingId !== bindingId || payload.operation !== operation ||
      payload.htm !== method || payload.htu !== registered.origin + target ||
      payload.bodyHash !== bodyHash) {
    throw new Error('Boutlet token does not match this request');
  }

  const body = method === 'POST' ? JSON.parse(rawBody.toString('utf8')) : null;
  const runId = method === 'POST' ? body?.runId : routeRunId;
  const isReviewTest = payload.source === 'REVIEW_TEST';
  if (typeof runId !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9_-]{0,95}$/.test(runId) ||
      payload.sub !== runId || payload.runId !== runId || idempotencyKey !== runId ||
      (payload.source !== undefined && !isReviewTest)) {
    throw new Error('Invalid Boutlet run identity');
  }
  if (body && (body.serviceId !== serviceId || body.serviceVersionId !== serviceVersionId ||
      !['PAID', 'TRIAL', 'REVIEW_TEST'].includes(body.source) ||
      (body.source === 'REVIEW_TEST') !== isReviewTest ||
      (isReviewTest && body.entitlementId !== null))) {
    throw new Error('Boutlet body does not match this binding');
  }

  // Use runId to deduplicate POST and validate the request body in the handler.
  // Workspace execution uses schemaVersion "2.0". REVIEW_TEST uses "1.0".
  // For GET, match the stored service/version, binding and review-test flag.
  // Workspace callbacks use the separate X-Boutlet-Workspace-Token as Bearer.
  return { runId, body, isReviewTest };
}
`;
