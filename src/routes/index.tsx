import React, { useMemo } from 'react';
import { View, ActivityIndicator, StyleSheet, Platform } from 'react-native';
import {
  NavigationContainer,
  LinkingOptions,
  getStateFromPath as defaultGetStateFromPath,
} from '@react-navigation/native';
import * as Linking from 'expo-linking';

import { useAuth } from '../contexts/AuthContext';
import { AuthRoutes } from './auth.routes';
import { AppRoutes } from './app.routes';
import { RootStackParamList } from '../types/navigation';

function parseQueryParams(path: string): Record<string, string> {
  const queryIndex = path.indexOf('?');
  if (queryIndex === -1) {
    return {};
  }

  const queryString = path.slice(queryIndex + 1).split('#')[0];
  const params: Record<string, string> = {};

  for (const part of queryString.split('&')) {
    if (!part) continue;
    const eqIndex = part.indexOf('=');
    const rawKey = eqIndex === -1 ? part : part.slice(0, eqIndex);
    const rawValue = eqIndex === -1 ? '' : part.slice(eqIndex + 1);
    if (!rawKey) continue;
    try {
      params[decodeURIComponent(rawKey)] = decodeURIComponent(rawValue.replace(/\+/g, ' '));
    } catch {
      params[rawKey] = rawValue;
    }
  }

  return params;
}

export function Routes() {
  const { isAuthenticated, isLoadingAuth } = useAuth();

  const linking = useMemo<LinkingOptions<RootStackParamList>>(() => {
    const prefixes: string[] = [
      Linking.createURL('/'),
      'alocanote://',
      'https://alocanote.vercel.app',
    ];

    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location?.origin) {
      if (!prefixes.includes(window.location.origin)) {
        prefixes.push(window.location.origin);
      }
    }

    return {
      prefixes,
      config: {
        screens: {
          Login: 'login',
          Cadastro: 'cadastro',
          EsqueciSenha: 'redefinir-senha',
          VerificarEmail: 'verificar-email',

          Home: '',
          MainTabs: {
            path: 'MainTabs',
            screens: {
              Notebooks: 'Notebooks',
              MinhasReservas: 'MinhasReservas',
            },
          },
          Notebooks: 'Notebooks',
          MinhasReservas: 'MinhasReservas',
          Calendario: 'Calendario',
          NovaReserva: 'NovaReserva',
          Perfil: 'Perfil',
          Usuarios: 'Usuarios',
        },
      },
      getStateFromPath(path, options) {
        const queryParams = parseQueryParams(path);
        const cleanPathname = path.split('?')[0].split('#')[0].replace(/^\/+|\/+$/g, '').toLowerCase();

        if (!isAuthenticated) {
          // Qualquer link de ação do Firebase com oobCode (resetPassword ou verifyEmail)
          // abre a tela de validação/redefinição diretamente
          if (queryParams.oobCode) {
            return {
              routes: [
                {
                  name: 'EsqueciSenha',
                  params: {
                    oobCode: queryParams.oobCode,
                    mode: queryParams.mode,
                    email: queryParams.email,
                  },
                },
              ],
            };
          }

          if (
            cleanPathname === 'redefinir-senha' ||
            cleanPathname === 'esqueci-senha' ||
            cleanPathname === 'auth/action' ||
            cleanPathname === '__/auth/action'
          ) {
            return {
              routes: [
                {
                  name: 'EsqueciSenha',
                  params: queryParams.email ? { email: queryParams.email } : undefined,
                },
              ],
            };
          }

          if (cleanPathname === 'login' && queryParams.resetSuccess) {
            return {
              routes: [
                {
                  name: 'Login',
                  params: {
                    resetSuccess: queryParams.resetSuccess,
                    email: queryParams.email,
                  },
                },
              ],
            };
          }

          return defaultGetStateFromPath(path, options);
        }

        // Se autenticado:
        // Redirecionamento amigável para a Home raiz caso acesse /home, /Home ou vazio
        if (cleanPathname === '' || cleanPathname === 'home') {
          return {
            routes: [{ name: 'Home' }],
          };
        }

        // Acesso direto ou refresh para Notebooks
        if (cleanPathname === 'notebooks' || cleanPathname === 'maintabs/notebooks') {
          return {
            routes: [
              {
                name: 'MainTabs',
                state: {
                  routes: [{ name: 'Notebooks' }],
                },
              },
            ],
          };
        }

        // Acesso direto ou refresh para Minhas Reservas / Calendário
        if (
          cleanPathname === 'minhasreservas' ||
          cleanPathname === 'calendario' ||
          cleanPathname === 'reservas' ||
          cleanPathname === 'maintabs/minhasreservas'
        ) {
          return {
            routes: [
              {
                name: 'MainTabs',
                state: {
                  routes: [{ name: 'MinhasReservas' }],
                },
              },
            ],
          };
        }

        if (cleanPathname === 'perfil') {
          return {
            routes: [{ name: 'Perfil' }],
          };
        }

        if (cleanPathname === 'usuarios') {
          return {
            routes: [{ name: 'Usuarios' }],
          };
        }

        if (cleanPathname === 'novareserva' || cleanPathname === 'nova-reserva') {
          const notebookIdNum = queryParams.notebookId ? Number(queryParams.notebookId) : undefined;
          return {
            routes: [
              {
                name: 'NovaReserva',
                params: notebookIdNum ? { notebookId: notebookIdNum } : undefined,
              },
            ],
          };
        }

        return defaultGetStateFromPath(path, options);
      },
    };
  }, [isAuthenticated]);

  if (isLoadingAuth) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#4B0082" />
      </View>
    );
  }

  return (
    <NavigationContainer linking={linking}>
      {isAuthenticated ? <AppRoutes /> : <AuthRoutes />}
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
});