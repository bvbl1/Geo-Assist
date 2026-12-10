import { baseApi, type Envelope, type User } from "@/shared/api";

export interface LoginRequest {
  email: string;
  password: string;
}
export interface RegisterRequest extends LoginRequest {
  display_name: string;
  preferred_categories: User["preferred_categories"];
}
export type ProfilePatch = Partial<Pick<User, "display_name" | "preferred_categories">>;

export const authApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getMe: build.query<User, void>({
      query: () => "/me",
      transformResponse: (r: Envelope<User>) => r.data,
      providesTags: ["Session"],
    }),
    login: build.mutation<User, LoginRequest>({
      query: (body) => ({ path: "/auth/login", method: "POST", body }),
      transformResponse: (r: Envelope<User>) => r.data,
    }),
    register: build.mutation<User, RegisterRequest>({
      query: (body) => ({ path: "/auth/register", method: "POST", body }),
      transformResponse: (r: Envelope<User>) => r.data,
    }),
    logout: build.mutation<void, void>({
      query: () => ({ path: "/auth/logout", method: "POST" }),
    }),
    updateProfile: build.mutation<User, ProfilePatch>({
      query: (body) => ({ path: "/me", method: "PATCH", body }),
      transformResponse: (r: Envelope<User>) => r.data,
    }),
  }),
});

export const { useGetMeQuery, useLoginMutation, useRegisterMutation, useLogoutMutation, useUpdateProfileMutation } =
  authApi;
