import { Platform } from 'react-native';
import * as Location from 'expo-location';
import { api } from './api';
import { LocationResponseDTO } from '../types';

export interface OnDemandLocationResult {
  latitude: number;
  longitude: number;
  address: string;
}

export type LocationErrorCode =
  | 'PERMISSION_DENIED'
  | 'SERVICES_DISABLED'
  | 'TIMEOUT'
  | 'UNAVAILABLE';

export class LocationError extends Error {
  code: LocationErrorCode;

  constructor(code: LocationErrorCode, message: string) {
    super(message);
    this.name = 'LocationError';
    this.code = code;
  }
}

/**
 * Geocodificação reversa pontual para transformar latitude e longitude em endereço legível.
 */
export async function reverseGeocode(latitude: number, longitude: number): Promise<string> {
  // 1. Geocodificação reversa nativa do dispositivo (Google Play Services / Apple CoreLocation)
  if (Platform.OS !== 'web') {
    try {
      const locais = await Location.reverseGeocodeAsync({ latitude, longitude });
      if (Array.isArray(locais) && locais.length > 0) {
        const item = locais[0];
        const numero =
          item.streetNumber || (item.name && item.name !== item.street ? item.name : null);
        const ruaNumero = [item.street, numero].filter(Boolean).join(', ');
        const cidadeUf = [item.city || item.subregion, item.region].filter(Boolean).join(' - ');
        const cep = item.postalCode ? `CEP ${item.postalCode}` : null;

        const partes = [ruaNumero, item.district, cidadeUf, cep].filter(Boolean);
        if (partes.length > 0 && (ruaNumero || item.district)) {
          return partes.join(', ');
        }
      }
    } catch {
      // Continua para o fallback Nominatim
    }
  }

  // 2. Geocodificação reversa via OpenStreetMap Nominatim (compatível com Web e Mobile)
  try {
    const response = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&zoom=18&addressdetails=1`,
      {
        headers: {
          'Accept-Language': 'pt-BR',
          'User-Agent': 'AlocaNoteApp/1.0',
        },
      }
    );
    if (response.ok) {
      const data = await response.json();
      if (data?.address) {
        const addr = data.address;
        const rua = addr.road || addr.pedestrian || addr.suburb;
        const numero = addr.house_number;
        const ruaNumero = [rua, numero].filter(Boolean).join(', ');
        const bairro = addr.suburb || addr.neighbourhood || addr.quarter;
        const cidade = addr.city || addr.town || addr.municipality || addr.village;
        const estado = addr.state_code || addr.state;
        const cidadeUf = [cidade, estado].filter(Boolean).join(' - ');
        const cep = addr.postcode ? `CEP ${addr.postcode}` : null;

        const partes = [ruaNumero, bairro !== rua ? bairro : null, cidadeUf, cep].filter(Boolean);
        if (partes.length > 0) {
          return partes.join(', ');
        }
      }
      if (data?.display_name) {
        return data.display_name;
      }
    }
  } catch {
    // Fallback para coordenadas formatadas
  }

  return `Coordenadas GPS: ${latitude.toFixed(6)}, ${longitude.toFixed(6)}`;
}

/**
 * Obtém a localização atual do usuário estritamente sob demanda (on-demand).
 * - Sem rastreamento contínuo (watchers ou listeners).
 * - Sem localização em background.
 * - Utiliza apenas permissão em primeiro plano (requestForegroundPermissionsAsync).
 * - Utiliza precisão balanceada pontual.
 * - Suporta fallback direto para navigator.geolocation na Web.
 */
export async function getCurrentLocationOnDemand(): Promise<OnDemandLocationResult> {
  // 1. Tenta via expo-location (apenas permissão em primeiro plano)
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      throw new LocationError(
        'PERMISSION_DENIED',
        'Permissão de localização negada. O acesso à localização em primeiro plano é necessário para validar a retirada ou devolução do notebook.'
      );
    }

    if (Platform.OS !== 'web') {
      const servicoAtivo = await Location.hasServicesEnabledAsync();
      if (!servicoAtivo) {
        throw new LocationError(
          'SERVICES_DISABLED',
          'O GPS do seu dispositivo está desativado. Ative a localização nas configurações do aparelho para continuar.'
        );
      }
    }

    let position: Location.LocationObject | null = null;
    try {
      position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
    } catch {
      position = await Location.getLastKnownPositionAsync();
    }

    if (position?.coords) {
      const { latitude, longitude } = position.coords;
      const address = await reverseGeocode(latitude, longitude);
      return { latitude, longitude, address };
    }
  } catch (err: any) {
    if (err instanceof LocationError) {
      throw err;
    }
    // Caso ocorra erro interno de expo-location na web, tenta fallback nativo do navegador abaixo
  }

  // 2. Fallback para a API de geolocalização do navegador (Web)
  const geo =
    typeof window !== 'undefined' && window.navigator
      ? window.navigator.geolocation
      : (globalThis as any)?.navigator?.geolocation;

  if (geo && typeof geo.getCurrentPosition === 'function') {
    return new Promise<OnDemandLocationResult>((resolve, reject) => {
      geo.getCurrentPosition(
        async (pos: any) => {
          try {
            const latitude = pos.coords.latitude;
            const longitude = pos.coords.longitude;
            const address = await reverseGeocode(latitude, longitude);
            resolve({ latitude, longitude, address });
          } catch {
            resolve({
              latitude: pos.coords.latitude,
              longitude: pos.coords.longitude,
              address: `Coordenadas GPS: ${pos.coords.latitude.toFixed(6)}, ${pos.coords.longitude.toFixed(6)}`,
            });
          }
        },
        (err: any) => {
          if (err?.code === 1) {
            reject(
              new LocationError(
                'PERMISSION_DENIED',
                'Permissão de localização negada no navegador. Permita o acesso à localização para validar o local de retirada ou devolução.'
              )
            );
          } else if (err?.code === 3) {
            reject(
              new LocationError(
                'TIMEOUT',
                'Tempo limite ao tentar obter a localização no navegador. Tente novamente.'
              )
            );
          } else {
            reject(
              new LocationError(
                'UNAVAILABLE',
                'Não foi possível obter a localização do dispositivo no navegador.'
              )
            );
          }
        },
        { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 }
      );
    });
  }

  throw new LocationError(
    'UNAVAILABLE',
    'Geolocalização não disponível ou desativada neste dispositivo/navegador.'
  );
}

export const locationService = {
  async listLocations(): Promise<LocationResponseDTO[]> {
    const response = await api.get<LocationResponseDTO[]>('/locations');
    return response.data;
  },

  async getLocationByCep(cep: string): Promise<LocationResponseDTO> {
    const response = await api.get<LocationResponseDTO>(`/locations/cep/${cep}`);
    return response.data;
  },

  getCurrentLocationOnDemand,
  reverseGeocode,
};
