// localStorage can throw (private mode, blocked storage); the app works without it.
function get(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function set(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* ignore */
  }
}

export const storage = {
  getName: (outingId: string) => get(`name:${outingId}`) ?? '',
  setName: (outingId: string, name: string) => {
    set(`name:${outingId}`, name);
    set('lastName', name);
  },
  getLastName: () => get('lastName') ?? '',
  getHostToken: (outingId: string) => get(`host:${outingId}`),
  setHostToken: (outingId: string, token: string) => set(`host:${outingId}`, token),
  // Proves this browser is the one that first claimed `name` in this outing, so
  // nobody else can save votes under it. See NOTES.md on identity.
  getSecret: (outingId: string, name: string) => get(`secret:${outingId}:${name}`),
  setSecret: (outingId: string, name: string, secret: string) => set(`secret:${outingId}:${name}`, secret),
};
