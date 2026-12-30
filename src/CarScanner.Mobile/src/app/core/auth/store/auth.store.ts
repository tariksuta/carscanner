import { computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import { signalStore, withComputed, withMethods, withState, patchState } from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { catchError, EMPTY, pipe, switchMap, tap } from 'rxjs';
import { tapResponse } from '@ngrx/operators';
import { AuthUser, LoginRequest } from '../models/auth.models';
import { AuthService } from '../services/auth.service';
import { TokenService } from '../services/token.service';
import { ProfileService } from '../../../features/profile/services/profile.service';

type AuthState = {
  user: AuthUser | null;
  isLoading: boolean;
  error: string | null;
};

const initialState: AuthState = {
  user: null,
  isLoading: false,
  error: null,
};

export const AuthStore = signalStore(
  { providedIn: 'root' },
  withState(initialState),
  withComputed((store) => ({
    isAuthenticated: computed(() => store.user() !== null),
  })),
  withMethods(
    (
      store,
      authService = inject(AuthService),
      tokenService = inject(TokenService),
      profileService = inject(ProfileService),
      router = inject(Router),
    ) => {
      const refreshEmployeeId = () =>
        profileService.getProfile().pipe(
          tap((profile) => {
            const current = store.user();
            if (!current) return;
            patchState(store, { user: { ...current, employeeId: profile.employeeId } });
          }),
          catchError(() => EMPTY),
        );

      return {
        login: rxMethod<LoginRequest>(
          pipe(
            tap(() => patchState(store, { isLoading: true, error: null })),
            switchMap((request) =>
              authService.login(request).pipe(
                switchMap((response) => {
                  const payload = JSON.parse(atob(response.accessToken.split('.')[1]));
                  const user: AuthUser = {
                    userId: payload.sub,
                    email: payload.email ?? payload.sub,
                    role: payload.role,
                    firstName: payload.first_name ?? payload.given_name,
                    lastName: payload.last_name ?? payload.family_name,
                  };
                  patchState(store, { user, isLoading: false, error: null });
                  return refreshEmployeeId().pipe(
                    tap(() => router.navigate(['/tabs/dashboard'])),
                  );
                }),
                tapResponse({
                  next: () => undefined,
                  error: (error: unknown) => {
                    const message = error instanceof Error ? error.message : 'Login failed';
                    patchState(store, { isLoading: false, error: message });
                  },
                }),
              ),
            ),
          ),
        ),
        logout(): void {
          authService.logout();
          patchState(store, { user: null, error: null });
          router.navigate(['/login']);
        },
        checkAuth(): void {
          if (authService.isAuthenticated()) {
            const token = tokenService.getAccessToken();
            if (token) {
              try {
                const payload = JSON.parse(atob(token.split('.')[1]));
                patchState(store, {
                  user: {
                    userId: payload.sub,
                    email: payload.email ?? payload.sub,
                    role: payload.role,
                    firstName: payload.first_name ?? payload.given_name,
                    lastName: payload.last_name ?? payload.family_name,
                  },
                });
                refreshEmployeeId().subscribe();
              } catch {
                patchState(store, { user: null });
              }
            }
          }
        },
      };
    },
  ),
);
