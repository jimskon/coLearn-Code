import React from 'react';
import * as authApi from '../api/auth';

const UserContext = React.createContext(null);

export function UserProvider({ children }) {
  const [user, setUser] = React.useState(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    authApi.me()
      .then((data) => setUser(data.user))
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  const value = React.useMemo(() => ({
    user,
    loading,
    async login(email, password) {
      const data = await authApi.login(email, password);
      setUser(data.user);
      return data.user;
    },
    async logout() {
      await authApi.logout().catch(() => {});
      setUser(null);
    },
  }), [user, loading]);

  return <UserContext.Provider value={value}>{children}</UserContext.Provider>;
}

export function useUser() {
  return React.useContext(UserContext);
}
