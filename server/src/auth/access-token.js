import { errors, jwtVerify, SignJWT } from 'jose';

export const ACCESS_TOKEN_SECONDS = 15 * 60;

/**
 * Create a signed token (JWT) that says who the user is. Anyone holding it
 * can read it, so it carries nothing secret, but only this server can sign it.
 */
export function signAccessToken({ id, role }, { jwtSecret }) {
  return new SignJWT({ role })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(id)
    .setExpirationTime(`${ACCESS_TOKEN_SECONDS}s`)
    .sign(Buffer.from(jwtSecret));
}

/** Return the user in a token, or null if it is missing, altered or expired. */
export async function readAccessToken(token, { jwtSecret }) {
  try {
    const { payload } = await jwtVerify(token, Buffer.from(jwtSecret), {
      algorithms: ['HS256'], // only the one used above (RFC 8725, 3.1)
    });
    return { id: payload.sub, role: payload.role };
  } catch (error) {
    if (error instanceof errors.JOSEError) return null;
    throw error;
  }
}
