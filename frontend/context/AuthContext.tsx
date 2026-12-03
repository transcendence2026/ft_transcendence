import React, { createContext, useState, useEffect, type ReactNode } from 'react';
import axios from 'axios';

// Use the environment variable if it exists; otherwise, use :3000 in local development and relative paths in production.
const API_BASE_URL = import.meta.env.VITE_API_URL !== undefined
    ? import.meta.env.VITE_API_URL
    : (import.meta.env.DEV ? 'http://localhost:3000' : '');

if (API_BASE_URL) {
    axios.defaults.baseURL = API_BASE_URL;
}
// Send HttpOnly cookies with every request.
axios.defaults.withCredentials = true;

export interface LoginResponse {
    message?: string;
    requiresTwoFactor?: boolean;
    userId?: string;
    user?: User;
}

export interface User {
    id?: string;
    username: string;
    email: string;
    role?: string;
    isTwoFactorEnabled?: boolean;
    avatarUrl?: string | null;
}

interface AuthResponse {
	token: string;
  	accessToken?: string;
  	user: User;
}

interface AuthContextType {
    user: User | null;
    token: string | null; // Kept to avoid errors in components that still reference it.
    isAuthenticated: boolean;
    loading: boolean;
    login: (email: string, password: string) => Promise<LoginResponse>;
    register: (username: string, email: string, password: string) => Promise<void>;
    oauth42: () => void;
    completeOAuth: () => Promise<void>;
    logout: () => Promise<void>;
    refreshUser: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
    const [user, setUser] = useState<User | null>(null);
    const [loading, setLoading] = useState<boolean>(true);

    // 2. Axios interceptor: transparent renewal using cookies (silent refresh).
    useEffect(() => {
        const interceptor = axios.interceptors.response.use(
            (response) => response,
            async (error) => {
                const originalRequest = error.config;

                // If the response is 401 and this isn't an ongoing refresh, login, or logout request.
                if (
                    error.response?.status === 401 &&
                    !originalRequest?._retry &&
                    !originalRequest?.url?.includes('/api/auth/refresh') &&
                    !originalRequest?.url?.includes('/api/auth/login') &&
                    !originalRequest?.url?.includes('/api/auth/logout')
                ) {
                    originalRequest._retry = true;

                    try {
                        // The browser automatically sends the refreshToken cookie to /api/auth/refresh.
                        await axios.post('/api/auth/refresh');
                        // Retry the original request with the newly renewed accessToken cookie.
                        return axios(originalRequest);
                    } catch (refreshErr) {
                        // If the refreshToken has also expired (after 7 days), the session has ended.
                        setUser(null);
                        return Promise.reject(refreshErr);
                    }
                }

                return Promise.reject(error);
            }
        );

        return () => {
            axios.interceptors.response.eject(interceptor);
        };
    }, []);

    // 3. Check the session on startup or page reload (F5).
    const refreshUser = async () => {
        try {
            const response = await axios.get<User | { user: User }>('/api/auth/me');
            const data = response.data as any;
            const currentUser: User = data.user ? data.user : data;
            setUser(currentUser);

            /* Redirect authenticated users who access /login (except during the 2FA flow).
            const params = new URLSearchParams(window.location.search);
            const isPending2Fa = params.has('userId');
            if (!isPending2Fa && (window.location.pathname === '/login' || window.location.pathname === '/login/')) {
                window.location.href = '/';
            }*/
        } catch {
            setUser(null);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        void refreshUser();
    }, []);

    // 4. Log in.
    const login = async (email: string, password: string): Promise<LoginResponse> => {
        const res = await axios.post<LoginResponse>('/api/auth/login', { email, password });

        if (res.data?.requiresTwoFactor) {
            return res.data;
        }

        // If login succeeded, the backend has already set the HttpOnly cookies.
        await refreshUser();
        //window.location.href = '/';
        return res.data;
    };

    // 5. Register.
    const register = async (username: string, email: string, password: string) => {
        await axios.post('/api/auth/register', { username, email, password });
        await refreshUser();
        //window.location.href = '/';
    };

    // 6. 42 OAuth: redirect to the backend endpoint.
    const oauth42 = () => {
        window.location.href = '/api/auth/oauth/42';
    };

    const completeOAuth = async () => {
        await refreshUser();
        //window.location.href = '/';
    };

    // 7. Log out.
    const logout = async () => {
        try {
            await axios.post('/api/auth/logout');
        } catch (err) {
            console.error('Error during logout:', err);
        } finally {
            if ('caches' in window) {
                await caches.delete('api-offline-cache');
            }
            setUser(null);
            // Replace the location to prevent going back.
            //window.location.replace('/login');
        }
    };

    return (
        <AuthContext.Provider
            value={{
                user,
                token: user ? 'cookie-session' : null,
                isAuthenticated: Boolean(user),
                loading,
                login,
                register,
                oauth42,
                completeOAuth,
                logout,
                refreshUser,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => {
    const context = React.useContext(AuthContext);
    if (!context) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
};