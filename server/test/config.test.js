import { loadConfig } from '../src/config.js';

const ATLAS_URI =
  'mongodb+srv://alice:s3cret-pass@cluster0.example.mongodb.net/market-analyzer';

describe('loadConfig', () => {
  it('reads valid settings and turns PORT into a number', () => {
    const config = loadConfig({
      NODE_ENV: 'production',
      PORT: '8080',
      MONGODB_URI: ATLAS_URI,
      LOG_LEVEL: 'warn',
      CLIENT_ORIGIN: 'https://app.example.com',
    });

    expect(config).toEqual({
      nodeEnv: 'production',
      port: 8080,
      mongodbUri: ATLAS_URI,
      logLevel: 'warn',
      clientOrigin: 'https://app.example.com',
    });
  });

  it('defaults NODE_ENV to development, PORT to 3000 and LOG_LEVEL to info', () => {
    const config = loadConfig({ MONGODB_URI: 'mongodb://localhost:27017/x' });

    expect(config.nodeEnv).toBe('development');
    expect(config.port).toBe(3000);
    expect(config.logLevel).toBe('info');
  });

  it('rejects an unknown LOG_LEVEL', () => {
    expect(() =>
      loadConfig({ LOG_LEVEL: 'loud', MONGODB_URI: ATLAS_URI }),
    ).toThrow(/LOG_LEVEL/);
  });

  it('rejects a missing MONGODB_URI', () => {
    expect(() => loadConfig({})).toThrow(/MONGODB_URI: is required/);
  });

  it('rejects a MONGODB_URI that is not a MongoDB address', () => {
    expect(() => loadConfig({ MONGODB_URI: 'https://example.com' })).toThrow(
      /MONGODB_URI: must start with mongodb:\/\/ or mongodb\+srv:\/\//,
    );
  });

  it("defaults CLIENT_ORIGIN to Angular's development server", () => {
    const config = loadConfig({ MONGODB_URI: ATLAS_URI });

    expect(config.clientOrigin).toBe('http://localhost:4200');
  });

  it.each(['https://app.example.com/', 'app.example.com', '*'])(
    'rejects %s as CLIENT_ORIGIN, because no browser sends that',
    (origin) => {
      expect(() =>
        loadConfig({ CLIENT_ORIGIN: origin, MONGODB_URI: ATLAS_URI }),
      ).toThrow(/CLIENT_ORIGIN: must be an origin/);
    },
  );

  it('rejects a PORT outside 1 to 65535', () => {
    expect(() => loadConfig({ PORT: '70000', MONGODB_URI: ATLAS_URI })).toThrow(
      /PORT/,
    );
  });

  it('never includes the value of a setting in its error message', () => {
    let message = '';
    try {
      loadConfig({ PORT: 'not-a-port', MONGODB_URI: ATLAS_URI });
    } catch (error) {
      message = error.message;
    }

    expect(message).toMatch(/PORT/);
    expect(message).not.toContain('s3cret-pass');
    expect(message).not.toContain('not-a-port');
  });
});
