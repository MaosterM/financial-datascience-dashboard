import { loadConfig } from '../src/config.js';

const ATLAS_URI =
  'mongodb+srv://alice:s3cret-pass@cluster0.example.mongodb.net/market-analyzer';
const JWT_SECRET = 'a-secret-of-at-least-32-characters';
const TWO_FACTOR_KEY = 'c0ffee00'.repeat(8);

/** The settings without a default. */
const required = { MONGODB_URI: ATLAS_URI, JWT_SECRET, TWO_FACTOR_KEY };

describe('loadConfig', () => {
  it('reads valid settings and turns PORT into a number', () => {
    const config = loadConfig({
      NODE_ENV: 'production',
      PORT: '8080',
      MONGODB_URI: ATLAS_URI,
      JWT_SECRET,
      TWO_FACTOR_KEY,
      LOG_LEVEL: 'warn',
      CLIENT_ORIGIN: 'https://app.example.com',
    });

    expect(config).toEqual({
      nodeEnv: 'production',
      port: 8080,
      mongodbUri: ATLAS_URI,
      jwtSecret: JWT_SECRET,
      twoFactorKey: Buffer.from(TWO_FACTOR_KEY, 'hex'),
      logLevel: 'warn',
      clientOrigin: 'https://app.example.com',
    });
  });

  it('defaults NODE_ENV to development, PORT to 3000 and LOG_LEVEL to info', () => {
    const config = loadConfig(required);

    expect(config.nodeEnv).toBe('development');
    expect(config.port).toBe(3000);
    expect(config.logLevel).toBe('info');
  });

  it('rejects an unknown LOG_LEVEL', () => {
    expect(() => loadConfig({ ...required, LOG_LEVEL: 'loud' })).toThrow(
      /LOG_LEVEL/,
    );
  });

  it('rejects a missing MONGODB_URI', () => {
    expect(() => loadConfig({})).toThrow(/MONGODB_URI: is required/);
  });

  it('rejects a MONGODB_URI that is not a MongoDB address', () => {
    expect(() =>
      loadConfig({ ...required, MONGODB_URI: 'https://example.com' }),
    ).toThrow(/MONGODB_URI: must start with mongodb:\/\/ or mongodb\+srv:\/\//);
  });

  it("defaults CLIENT_ORIGIN to Angular's development server", () => {
    const config = loadConfig(required);

    expect(config.clientOrigin).toBe('http://localhost:4200');
  });

  it.each(['https://app.example.com/', 'app.example.com', '*'])(
    'rejects %s as CLIENT_ORIGIN, because no browser sends that',
    (origin) => {
      expect(() => loadConfig({ ...required, CLIENT_ORIGIN: origin })).toThrow(
        /CLIENT_ORIGIN: must be an origin/,
      );
    },
  );

  it('rejects a PORT outside 1 to 65535', () => {
    expect(() => loadConfig({ ...required, PORT: '70000' })).toThrow(/PORT/);
  });

  it.each([undefined, '', 'too-short'])(
    'rejects %p as JWT_SECRET, because logins could be forged',
    (secret) => {
      expect(() => loadConfig({ ...required, JWT_SECRET: secret })).toThrow(
        /JWT_SECRET: (is required|must be at least 32)/,
      );
    },
  );

  it.each([undefined, '', 'c0ffee', 'not hexadecimal '.repeat(4)])(
    'rejects %p as TWO_FACTOR_KEY',
    (key) => {
      expect(() => loadConfig({ ...required, TWO_FACTOR_KEY: key })).toThrow(
        /TWO_FACTOR_KEY: (is required|must be 64 hexadecimal)/,
      );
    },
  );

  it('never includes the value of a setting in its error message', () => {
    let message = '';
    try {
      loadConfig({
        PORT: 'not-a-port',
        MONGODB_URI: ATLAS_URI,
        JWT_SECRET: 'short-s3cret',
        TWO_FACTOR_KEY: 'short-k3y',
      });
    } catch (error) {
      message = error.message;
    }

    expect(message).toMatch(/PORT/);
    expect(message).toMatch(/JWT_SECRET/);
    expect(message).not.toContain('s3cret-pass');
    expect(message).not.toContain('not-a-port');
    expect(message).not.toContain('short-s3cret');
    expect(message).not.toContain('short-k3y');
  });
});
