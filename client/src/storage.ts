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
};
