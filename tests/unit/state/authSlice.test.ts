import authReducer, {
  clearError,
  logout,
  setCredentials,
  setError,
  setLoading,
  setUser,
  updateTokens,
} from '../../../src/store/slices/authSlice';
import { mockUser } from '../../fixtures';

describe('authSlice', () => {
  const initialState = authReducer(undefined, { type: '@@INIT' });

  it('sets credentials using access_token / refresh_token and increments sessionVersion', () => {
    const next = authReducer(
      initialState,
      setCredentials({
        user: mockUser,
        access_token: 'access-1',
        refresh_token: 'refresh-1',
      }),
    );

    expect(next.isAuthenticated).toBe(true);
    expect(next.user).toEqual(mockUser);
    expect(next.token).toBe('access-1');
    expect(next.refreshToken).toBe('refresh-1');
    expect(next.sessionVersion).toBe(1);
    expect(next.error).toBeNull();
  });

  it('supports token / refreshToken field aliases', () => {
    const next = authReducer(
      initialState,
      setCredentials({
        user: mockUser,
        token: 'access-alias',
        refreshToken: 'refresh-alias',
      }),
    );

    expect(next.token).toBe('access-alias');
    expect(next.refreshToken).toBe('refresh-alias');
  });

  it('updates user profile without resetting tokens', () => {
    const signedIn = authReducer(
      initialState,
      setCredentials({ user: mockUser, access_token: 'tok' }),
    );
    const updatedUser = { ...mockUser, company: 'Updated Co' };
    const next = authReducer(signedIn, setUser(updatedUser));

    expect(next.user?.company).toBe('Updated Co');
    expect(next.token).toBe('tok');
  });

  it('updates rotated tokens partially or completely', () => {
    const signedIn = authReducer(
      initialState,
      setCredentials({ user: mockUser, access_token: 'old', refresh_token: 'old-r' }),
    );
    const rotated = authReducer(signedIn, updateTokens({ access_token: 'new-access' }));

    expect(rotated.token).toBe('new-access');
    expect(rotated.refreshToken).toBe('old-r');
  });

  it('handles loading, error, clearError, and logout cleanly', () => {
    let state = authReducer(initialState, setLoading(true));
    expect(state.isLoading).toBe(true);

    state = authReducer(state, setError('Invalid credentials'));
    expect(state.error).toBe('Invalid credentials');

    state = authReducer(state, clearError());
    expect(state.error).toBeNull();

    state = authReducer(state, setCredentials({ user: mockUser, access_token: 'tok' }));
    const loggedOut = authReducer(state, logout());

    expect(loggedOut.isAuthenticated).toBe(false);
    expect(loggedOut.user).toBeNull();
    expect(loggedOut.token).toBeNull();
    expect(loggedOut.refreshToken).toBeNull();
    expect(loggedOut.sessionVersion).toBe(state.sessionVersion + 1);
  });
});
