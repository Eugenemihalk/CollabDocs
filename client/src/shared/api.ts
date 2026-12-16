import type { Role, ApiSuccess } from '@collabdocs/shared';
import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import type {
  BaseQueryFn,
  FetchArgs,
  FetchBaseQueryError,
} from '@reduxjs/toolkit/query';
export interface User {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string;
}
export interface Doc {
  id: string;
  title: string;
  ownerId: string;
  folderId: string | null;
  updatedAt: string;
  preview?: string;
  role: Role;
  generation: number;
  favorite: boolean;
  deletedAt?: string;
}
export interface Folder {
  id: string;
  name: string;
  color: string;
  parentId?: string;
}
export let accessToken = '';
const raw = fetchBaseQuery({
  baseUrl: '/api/v1',
  credentials: 'include',
  prepareHeaders: (h) => {
    if (accessToken) h.set('authorization', `Bearer ${accessToken}`);
    return h;
  },
});
let refreshPromise: Promise<boolean> | null = null;
export async function refreshSession(): Promise<boolean> {
  refreshPromise ??= (async () => {
    try {
      const response = await fetch('/api/v1/auth/refresh', {
        method: 'POST',
        credentials: 'include',
      });
      const result = (await response.json()) as {
        data?: { accessToken?: string };
      };
      if (response.ok && result.data?.accessToken) {
        accessToken = result.data.accessToken;
        return true;
      }
      return false;
    } catch {
      return false;
    }
  })().finally(() => {
    refreshPromise = null;
  });
  return refreshPromise;
}
export async function getRealtimeToken(): Promise<string> {
  let expires = 0;
  try {
    expires =
      (
        JSON.parse(
          atob(accessToken.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')),
        ) as { exp: number }
      ).exp * 1000;
  } catch {
    /* An absent or invalid token needs a new session. */
  }
  if (expires < Date.now() + 30000) await refreshSession();
  return accessToken;
}
const baseQuery: BaseQueryFn<
  string | FetchArgs,
  unknown,
  FetchBaseQueryError
> = async (args, api, extra) => {
  let result = await raw(args, api, extra);
  if (
    result.error?.status === 401 &&
    !String(typeof args === 'string' ? args : args.url).includes('/auth/')
  ) {
    if (await refreshSession()) result = await raw(args, api, extra);
  }
  return result;
};
export const api = createApi({
  reducerPath: 'api',
  baseQuery,
  tagTypes: ['Data'],
  endpoints: (b) => ({
    get: b.query<unknown, string>({
      query: (url) => url,
      transformResponse: (r: ApiSuccess<unknown>) => r.data,
      providesTags: ['Data'],
    }),
    mutate: b.mutation<
      unknown,
      { url: string; method?: string; body?: unknown }
    >({
      query: ({ url, method = 'POST', body }) => ({ url, method, body }),
      transformResponse: (r: ApiSuccess<unknown>) => r.data,
      invalidatesTags: ['Data'],
    }),
  }),
});
export const { useGetQuery, useMutateMutation } = api;
export function setToken(token: string) {
  accessToken = token;
}
